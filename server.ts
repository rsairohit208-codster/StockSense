import express, { Request, Response } from 'express';
import path from 'path';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT || 3000);

app.use(express.json({ limit: '1mb' }));

const hasGeminiKey = Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 0);

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const InventorySummarySchema = z.object({
  workspaceName: z.string().max(120).optional().default('StockSense Workspace'),
  currency: z.string().max(10).optional().default('USD'),
  totalSkus: z.number().int().min(0).max(100000),
  totalUnits: z.number().min(0).max(100000000),
  totalValue: z.number().min(0).max(10000000000),
  locationCount: z.number().int().min(0).max(1000),
  supplierCount: z.number().int().min(0).max(10000),
  lowStockItems: z
    .array(
      z.object({
        sku: z.string().max(40),
        name: z.string().max(160),
        totalQty: z.number(),
        reorderThreshold: z.number(),
        avgDailyDemand: z.number(),
        daysOfCover: z.number().nullable(),
        supplierName: z.string().max(140),
        leadTimeDays: z.number(),
        suggestedQty: z.number(),
      })
    )
    .max(40),
  slowMovingItems: z
    .array(
      z.object({
        sku: z.string().max(40),
        name: z.string().max(160),
        totalQty: z.number(),
        valueTiedUp: z.number(),
        daysSinceLastMove: z.number(),
      })
    )
    .max(30),
  fastMovingItems: z
    .array(
      z.object({
        sku: z.string().max(40),
        name: z.string().max(160),
        unitsSold30d: z.number(),
        totalQty: z.number(),
        daysOfCover: z.number().nullable(),
      })
    )
    .max(20),
  openPurchaseOrders: z
    .array(
      z.object({
        poNumber: z.string().max(40),
        supplierName: z.string().max(140),
        status: z.string().max(32),
        totalAmount: z.number(),
        expectedDate: z.string().max(40).optional().default(''),
      })
    )
    .max(30),
  recentAnomalies: z
    .array(
      z.object({
        type: z.string().max(32),
        sku: z.string().max(40),
        productName: z.string().max(160),
        quantity: z.number(),
        locationName: z.string().max(120),
        reason: z.string().max(240).optional().default(''),
      })
    )
    .max(30)
    .optional()
    .default([]),
});

const ChatRequestSchema = z.object({
  question: z.string().min(1).max(1200),
  context: InventorySummarySchema,
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        text: z.string().max(2000),
      })
    )
    .max(12)
    .optional()
    .default([]),
});

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', aiConfigured: hasGeminiKey });
});

app.post('/api/ai/insights', async (req: Request, res: Response) => {
  if (!process.env.GEMINI_API_KEY) {
    res.status(503).json({
      error: 'Gemini API key is not configured. Please check your key in Settings > Secrets.',
    });
    return;
  }

  const parsed = InventorySummarySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid inventory summary payload.', details: parsed.error.flatten() });
    return;
  }

  const summary = parsed.data;

  try {
    const prompt = `Analyze the following live inventory and supply chain snapshot for "${summary.workspaceName}" (currency: ${summary.currency}) and return a structured executive advisory report.

Data snapshot:
${JSON.stringify(summary, null, 2)}

Guidelines:
- Ground every claim strictly in the numbers above. Do not invent SKUs, suppliers, or figures not present in the snapshot.
- Explain *why* items are flagged (recent sales velocity, days of cover vs supplier lead time, capital tied up in slow-moving stock, or damaged/adjustment patterns).
- Keep the tone calm, practical, and operational—written for a business owner or inventory manager.
- In caveats, remind the reader clearly that forecasts depend on historical movement quality, seasonality, and unusual events, and that human managers remain responsible for approving purchase orders.`;

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: prompt,
      system_instruction:
        'You are StockSense Advisory, a concise supply chain and inventory intelligence analyst. Output strictly valid JSON matching the requested schema.',
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            executiveSummary: {
              type: 'string',
              description: 'A clear 3-4 sentence plain-language summary of current inventory health, risks, and cash exposure.',
            },
            highlights: {
              type: 'array',
              description: 'Up to 5 key observations about unusual stock patterns, demand surges, slow movers, or incoming POs.',
              items: {
                type: 'object',
                properties: {
                  title: { type: 'string' },
                  severity: { type: 'string', enum: ['info', 'warning', 'critical'] },
                  detail: { type: 'string' },
                },
                required: ['title', 'severity', 'detail'],
              },
            },
            recommendations: {
              type: 'array',
              description: 'Up to 5 actionable replenishment, transfer, or review recommendations with transparent reasoning.',
              items: {
                type: 'object',
                properties: {
                  sku: { type: 'string' },
                  action: { type: 'string' },
                  reason: { type: 'string' },
                  priority: { type: 'string', enum: ['high', 'medium', 'low'] },
                },
                required: ['sku', 'action', 'reason', 'priority'],
              },
            },
            caveats: {
              type: 'string',
              description: 'Short transparency note about historical data limitations and human approval.',
            },
          },
          required: ['executiveSummary', 'highlights', 'recommendations', 'caveats'],
        },
      },
    });

    const raw = interaction.output_text?.trim();
    if (!raw) {
      res.status(502).json({ error: 'The AI service returned an empty response. Please try again.' });
      return;
    }

    const report = JSON.parse(raw);
    res.json(report);
  } catch (error) {
    console.error('Error generating AI insights:', error);
    const message = error instanceof Error ? error.message : 'Failed to generate AI inventory insights.';
    res.status(502).json({ error: message });
  }
});

app.post('/api/ai/chat', async (req: Request, res: Response) => {
  if (!process.env.GEMINI_API_KEY) {
    res.status(503).json({
      error: 'Gemini API key is not configured. Please check your key in Settings > Secrets.',
    });
    return;
  }

  const parsed = ChatRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid chat request.', details: parsed.error.flatten() });
    return;
  }

  const { question, context, history } = parsed.data;

  try {
    const historyBlock =
      history.length > 0
        ? history
            .map((h) => `${h.role === 'user' ? 'User' : 'Advisor'}: ${h.text}`)
            .join('\n')
        : 'None';

    const prompt = `Current live inventory snapshot for "${context.workspaceName}" (${context.currency}):
${JSON.stringify(context)}

Recent conversation:
${historyBlock}

User question:
${question}

Answer clearly and concisely using only the figures from the snapshot. If data is missing or historical history is limited, state that plainly. Always note when a purchasing decision requires manager review.`;

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: prompt,
      system_instruction:
        'You are StockSense Advisor, a practical inventory and supply chain assistant for small and mid-sized businesses. Never invent data. Give concise, structured plain-text answers with concrete SKUs, quantities, lead times, and next steps. Avoid markdown code fences and hype.',
      store: false,
    });

    const answer = interaction.output_text?.trim();
    if (!answer) {
      res.status(502).json({ error: 'The AI service returned an empty answer. Please try again.' });
      return;
    }

    res.json({ answer });
  } catch (error) {
    console.error('Error in AI chat:', error);
    const message = error instanceof Error ? error.message : 'Failed to reach AI advisor.';
    res.status(502).json({ error: message });
  }
});

async function startServer() {
  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`StockSense server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start StockSense server:', err);
  process.exit(1);
});
