import { useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { ShieldAlert, X } from 'lucide-react';
import { ApiError, api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import type { RoomDetailItem } from '../../types/dashboard';

const STATUS_CHOICES = [
  'AVAILABLE',
  'OCCUPIED',
  'RESERVED',
  'DIRTY',
  'CLEANING',
  'MAINTENANCE',
  'OUT_OF_SERVICE',
];

export function RoomStatusModal({
  room,
  onClose,
  onUpdated,
}: {
  room: RoomDetailItem;
  onClose: () => void;
  onUpdated: () => void;
}) {
  const { hasPermission } = useAuth();
  const canOutOfService = hasPermission('room:out_of_service');

  const [status, setStatus] = useState(room.status);
  const [reason, setReason] = useState(room.outOfServiceReason ?? '');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const needsReason = status === 'OUT_OF_SERVICE' || status === 'MAINTENANCE';

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await api.updateRoomStatus(room.id, status, reason.trim() || undefined);
      onUpdated();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to update room status');
    } finally {
      setSubmitting(false);
    }
  }

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-label="Update Room Status"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-2xl animate-scale-in">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h3 className="text-base font-bold text-slate-900">
            Update Room #{room.roomNumber} Status
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4 p-6">
          {error && (
            <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
              <ShieldAlert className="h-4 w-4 shrink-0 text-rose-600" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700">Operational Status</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            >
              {STATUS_CHOICES.map((st) => {
                const blocked =
                  (st === 'OUT_OF_SERVICE' || st === 'MAINTENANCE') && !canOutOfService;
                return (
                  <option key={st} value={st} disabled={blocked}>
                    {st.replace(/_/g, ' ')} {blocked ? '(Restricted)' : ''}
                  </option>
                );
              })}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Reason / Audit Note {needsReason ? '*' : '(optional)'}
            </label>
            <textarea
              rows={3}
              required={needsReason}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={
                needsReason
                  ? 'Required: describe maintenance or out-of-service issue...'
                  : 'Optional note for room status history...'
              }
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {submitting ? 'Updating...' : 'Save Status'}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  );
}
