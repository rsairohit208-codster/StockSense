import React, { useEffect, useMemo, useState } from 'react';
import { useStockSense } from '../context/StockSenseContext';
import { recordStockMovement } from '../services/firestoreService';
import type { MovementType, Product } from '../types';
import { Field, inputClass, Modal, primaryBtnClass, secondaryBtnClass, selectClass, textareaClass } from './ui';

interface MovementModalProps {
  open: boolean;
  onClose: () => void;
  defaultProduct?: Product | null;
  defaultType?: MovementType;
}

export function MovementModal({
  open,
  onClose,
  defaultProduct,
  defaultType = 'receive',
}: MovementModalProps) {
  const { workspace, firebaseUser, profile, products, locations, stockLevels, showToast } = useStockSense();
  const activeLocations = useMemo(() => locations.filter((l) => l.active), [locations]);

  const [type, setType] = useState<MovementType>(defaultType);
  const [productId, setProductId] = useState('');
  const [locationId, setLocationId] = useState('');
  const [toLocationId, setToLocationId] = useState('');
  const [direction, setDirection] = useState<'in' | 'out'>('in');
  const [quantity, setQuantity] = useState('1');
  const [reference, setReference] = useState('');
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setType(defaultType);
    setProductId(defaultProduct?.id || products[0]?.id || '');
    const firstLoc = activeLocations[0]?.id || '';
    const secondLoc = activeLocations[1]?.id || '';
    setLocationId(firstLoc);
    setToLocationId(secondLoc);
    setDirection('in');
    setQuantity('1');
    setReference('');
    setReason('');
  }, [open, defaultProduct, defaultType, products, activeLocations]);

  const currentOnHand = useMemo(() => {
    if (!productId || !locationId) return 0;
    const match = stockLevels.find((s) => s.productId === productId && s.locationId === locationId);
    return match?.quantity ?? 0;
  }, [stockLevels, productId, locationId]);

  const selectedProduct = products.find((p) => p.id === productId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!workspace || !firebaseUser || !profile) return;
    const prod = products.find((p) => p.id === productId);
    const loc = activeLocations.find((l) => l.id === locationId);
    const toLoc = activeLocations.find((l) => l.id === toLocationId);
    const qty = Math.round(Number(quantity));

    if (!prod || !loc) {
      showToast('Please select a product and location.', 'error');
      return;
    }
    if (!Number.isFinite(qty) || qty <= 0) {
      showToast('Quantity must be greater than zero.', 'error');
      return;
    }
    if (type === 'transfer') {
      if (!toLoc || toLoc.id === loc.id) {
        showToast('Please select a different destination location for transfers.', 'error');
        return;
      }
    }

    setSaving(true);
    try {
      await recordStockMovement({
        workspaceId: workspace.id,
        product: prod,
        location: loc,
        toLocation: type === 'transfer' ? toLoc : undefined,
        type,
        quantity: qty,
        reference,
        reason,
        adjustmentDirection: direction,
        actor: { uid: firebaseUser.uid, displayName: profile.displayName },
      });
      showToast(`Recorded ${type} of ${qty} ${prod.unit} for ${prod.sku}.`);
      onClose();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not record movement.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      title="Record Stock Movement"
      subtitle="Updates location balance atomically and appends an immutable entry to the ledger."
      onClose={onClose}
      maxWidthClass="max-w-lg"
    >
      {products.length === 0 || activeLocations.length === 0 ? (
        <div className="text-sm text-[#4B5563] py-4">
          Add at least one product and one active location before recording stock movements.
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <Field label="Movement Type" required>
            <select
              value={type}
              onChange={(e) => setType(e.target.value as MovementType)}
              className={selectClass}
            >
              <option value="receive">Receive Incoming Stock (+)</option>
              <option value="sale">Sale / Dispatch (-)</option>
              <option value="transfer">Transfer Between Locations</option>
              <option value="return">Customer Return (+)</option>
              <option value="damaged">Damaged / Write-Off (-)</option>
              <option value="adjustment">Manual Count Adjustment</option>
            </select>
          </Field>

          <Field label="Product" required>
            <select
              value={productId}
              onChange={(e) => setProductId(e.target.value)}
              className={selectClass}
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.sku})
                </option>
              ))}
            </select>
          </Field>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field
              label={type === 'transfer' ? 'From Location' : 'Location'}
              required
              hint={`Current on hand: ${currentOnHand} ${selectedProduct?.unit || 'units'}`}
            >
              <select
                value={locationId}
                onChange={(e) => setLocationId(e.target.value)}
                className={selectClass}
              >
                {activeLocations.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name} ({l.code})
                  </option>
                ))}
              </select>
            </Field>

            {type === 'transfer' ? (
              <Field label="To Location" required>
                <select
                  value={toLocationId}
                  onChange={(e) => setToLocationId(e.target.value)}
                  className={selectClass}
                >
                  {activeLocations.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name} ({l.code})
                    </option>
                  ))}
                </select>
              </Field>
            ) : type === 'adjustment' ? (
              <Field label="Adjustment Direction" required>
                <select
                  value={direction}
                  onChange={(e) => setDirection(e.target.value as 'in' | 'out')}
                  className={selectClass}
                >
                  <option value="in">Add to stock (+)</option>
                  <option value="out">Remove from stock (-)</option>
                </select>
              </Field>
            ) : (
              <Field label={`Quantity (${selectedProduct?.unit || 'units'})`} required>
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  className={`${inputClass} font-mono`}
                />
              </Field>
            )}
          </div>

          {(type === 'transfer' || type === 'adjustment') && (
            <Field label={`Quantity (${selectedProduct?.unit || 'units'})`} required>
              <input
                type="number"
                min="1"
                step="1"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className={`${inputClass} font-mono`}
              />
            </Field>
          )}

          <Field label="Reference Number" hint="Optional PO, invoice, transfer, or cycle-count reference">
            <input
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              className={`${inputClass} font-mono`}
              placeholder={type === 'transfer' ? 'TR-205' : type === 'sale' ? 'INV-4420' : 'REF-101'}
            />
          </Field>

          <Field label="Reason / Notes">
            <textarea
              rows={2}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className={textareaClass}
              placeholder="Explain why stock changed for clear audit traceability"
            />
          </Field>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#E2E6EC]">
            <button type="button" onClick={onClose} className={secondaryBtnClass}>
              Cancel
            </button>
            <button type="submit" disabled={saving} className={primaryBtnClass}>
              {saving ? 'Recording...' : 'Save Movement'}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
