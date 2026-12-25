import React, { useMemo, useState } from 'react';
import { RefreshCw, Send } from 'lucide-react';
import { useStockSense } from '../context/StockSenseContext';
import { saveAIReport } from '../services/firestoreService';
import { buildAISnapshotPayload } from '../utils/intelligence';
import { formatDateTime } from '../utils/format';
import { inputClass, primaryBtnClass } from '../components/ui';

interface ChatMessage {
  role: 'user' | 'assistant';
  text: string;
}

const SUGGESTED_QUESTIONS = [
  'Which items are at highest risk of running out before their supplier can deliver?',
  'How much cash is tied up in slow-moving stock, and what should we review first?',
  'Summarize recent damage, return, or adjustment patterns across locations.',
  'Which open purchase orders need follow-up this week?',
];

export function AIAdvisorView() {
  const { workspace, firebaseUser, profile, insights, locations, suppliers, purchaseOrders, movements, aiReports, showToast } =
    useStockSense();

  const [generating, setGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [question, setQuestion] = useState('');
  const [chatting, setChatting] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  const snapshot = useMemo(
    () => buildAISnapshotPayload(workspace, insights, locations, suppliers, purchaseOrders, movements),
    [workspace, insights, locations, suppliers, purchaseOrders, movements]
  );

  const latestReport = aiReports[0] || null;

  const handleGenerateSummary = async () => {
    if (!workspace || !firebaseUser || !profile) return;
    setGenerating(true);
    setErrorMsg(null);
    try {
      const resp = await fetch('/api/ai/insights', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(snapshot),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'Could not generate AI insights.');
      }
      await saveAIReport(workspace.id, data, {
        uid: firebaseUser.uid,
        displayName: profile.displayName,
      });
      showToast('Executive inventory briefing generated and saved.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to generate insights.';
      setErrorMsg(msg);
      showToast(msg, 'error');
    } finally {
      setGenerating(false);
    }
  };

  const sendQuestion = async (rawQ: string) => {
    const trimmed = rawQ.trim();
    if (!trimmed || chatting) return;
    setQuestion('');
    setErrorMsg(null);
    const nextHistory: ChatMessage[] = [...messages, { role: 'user', text: trimmed }];
    setMessages(nextHistory);
    setChatting(true);

    try {
      const resp = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: trimmed,
          context: snapshot,
          history: messages.slice(-8),
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'Could not reach AI advisor.');
      }
      setMessages([...nextHistory, { role: 'assistant', text: data.answer }]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to get an answer.';
      setErrorMsg(msg);
      setMessages([...nextHistory, { role: 'assistant', text: `Unable to complete request: ${msg}` }]);
    } finally {
      setChatting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white border border-[#E2E6EC] rounded-xl p-5">
        <div className="max-w-2xl">
          <h2 className="text-base font-semibold text-[#111827]">Inventory Advisory Briefing</h2>
          <p className="text-xs text-[#4B5563] mt-1 leading-relaxed">
            Analyzes your live product levels, sales velocity, slow-moving stock, open purchase orders, and recent anomalies to produce actionable recommendations. All purchasing decisions remain human-approved.
          </p>
        </div>
        <button onClick={handleGenerateSummary} disabled={generating || insights.length === 0} className={primaryBtnClass}>
          <RefreshCw className={`w-4 h-4 ${generating ? 'animate-spin' : ''}`} />
          {generating ? 'Analyzing...' : latestReport ? 'Refresh Briefing' : 'Generate Briefing'}
        </button>
      </div>

      {errorMsg && (
        <div className="p-4 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-sm text-[#B91C1C]">
          {errorMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Saved Briefing */}
        <div className="lg:col-span-7 space-y-4">
          {!latestReport ? (
            <div className="bg-white border border-[#E2E6EC] rounded-xl p-8 text-center">
              <h3 className="text-sm font-semibold text-[#111827] mb-1">No briefing generated yet</h3>
              <p className="text-xs text-[#64748B] max-w-md mx-auto">
                Click "Generate Briefing" above to summarize your current stock risks, slow-moving capital, and supplier follow-ups. Briefings are saved in your workspace.
              </p>
            </div>
          ) : (
            <div className="bg-white border border-[#E2E6EC] rounded-xl p-6 space-y-5">
              <div className="flex items-baseline justify-between gap-4 border-b border-[#E2E6EC] pb-3">
                <h3 className="text-base font-semibold text-[#111827]">Latest Executive Summary</h3>
                <span className="text-[11px] font-mono text-[#64748B]">
                  {formatDateTime(latestReport.createdAt)} · {latestReport.generatedByName}
                </span>
              </div>

              <p className="text-sm text-[#374151] leading-relaxed">{latestReport.executiveSummary}</p>

              {latestReport.highlights.length > 0 && (
                <div>
                  <h4 className="text-xs font-semibold text-[#111827] mb-2.5">Key Observations</h4>
                  <div className="divide-y divide-[#E2E6EC] border-t border-[#E2E6EC]">
                    {latestReport.highlights.map((h, idx) => (
                      <div key={idx} className="py-3">
                        <div className="flex items-center gap-2 text-xs">
                          <span
                            className={`font-medium capitalize ${
                              h.severity === 'critical'
                                ? 'text-[#B91C1C]'
                                : h.severity === 'warning'
                                ? 'text-[#B45309]'
                                : 'text-[#0F4C5C]'
                            }`}
                          >
                            {h.severity}
                          </span>
                          <span className="text-[#CBD5E1]">·</span>
                          <span className="font-semibold text-[#111827]">{h.title}</span>
                        </div>
                        <p className="text-xs text-[#4B5563] mt-1 leading-relaxed">{h.detail}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {latestReport.recommendations.length > 0 && (
                <div>
                  <h4 className="text-xs font-semibold text-[#111827] mb-2.5">Recommended Actions</h4>
                  <div className="divide-y divide-[#E2E6EC] border-t border-[#E2E6EC]">
                    {latestReport.recommendations.map((rec, idx) => (
                      <div key={idx} className="py-3 flex items-start justify-between gap-4">
                        <div className="space-y-0.5">
                          <div className="text-xs font-semibold text-[#111827]">
                            <span className="font-mono text-[#0F4C5C] mr-2">{rec.sku}</span>
                            {rec.action}
                          </div>
                          <p className="text-xs text-[#4B5563] leading-relaxed">{rec.reason}</p>
                        </div>
                        <span
                          className={`text-[11px] font-medium capitalize shrink-0 ${
                            rec.priority === 'high'
                              ? 'text-[#B91C1C]'
                              : rec.priority === 'medium'
                              ? 'text-[#B45309]'
                              : 'text-[#64748B]'
                          }`}
                        >
                          {rec.priority} priority
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {latestReport.caveats && (
                <p className="text-[11px] text-[#64748B] pt-3 border-t border-[#E2E6EC] leading-relaxed">
                  {latestReport.caveats}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Interactive Q&A */}
        <div className="lg:col-span-5 bg-white border border-[#E2E6EC] rounded-xl flex flex-col h-[540px]">
          <div className="px-5 py-4 border-b border-[#E2E6EC]">
            <h3 className="text-sm font-semibold text-[#111827]">Ask About Your Inventory</h3>
            <p className="text-xs text-[#64748B] mt-0.5">Grounded in your current workspace snapshot</p>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {messages.length === 0 ? (
              <div className="space-y-2">
                <div className="text-xs text-[#64748B] mb-2">Suggested questions:</div>
                {SUGGESTED_QUESTIONS.map((q) => (
                  <button
                    key={q}
                    onClick={() => sendQuestion(q)}
                    className="w-full text-left text-xs text-[#374151] bg-[#F7F8FA] hover:bg-[#E6F0F2] border border-[#E2E6EC] rounded-lg px-3.5 py-2.5 transition-colors cursor-pointer"
                  >
                    {q}
                  </button>
                ))}
              </div>
            ) : (
              messages.map((m, idx) => (
                <div
                  key={idx}
                  className={`text-xs leading-relaxed rounded-lg px-3.5 py-2.5 whitespace-pre-wrap ${
                    m.role === 'user'
                      ? 'bg-[#0F4C5C] text-white ml-8'
                      : 'bg-[#F7F8FA] text-[#111827] border border-[#E2E6EC] mr-4'
                  }`}
                >
                  {m.text}
                </div>
              ))
            )}
            {chatting && (
              <div className="text-xs text-[#64748B] px-2">Reviewing workspace records...</div>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendQuestion(question);
            }}
            className="p-3 border-t border-[#E2E6EC] flex items-center gap-2"
          >
            <input
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask about stock, suppliers, or reorders..."
              className={inputClass}
              disabled={chatting}
            />
            <button
              type="submit"
              disabled={chatting || !question.trim()}
              className="h-9 px-3 bg-[#0F4C5C] text-white rounded-lg hover:bg-[#0A3642] disabled:opacity-50 transition-colors shrink-0 cursor-pointer"
              aria-label="Send question"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
