import { useEffect, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { CalendarCheck, ShieldAlert, X } from 'lucide-react';
import { ApiError, api } from '../../api/client';
import type { AssignableReservation, RoomDetailItem } from '../../types/dashboard';
import { formatShortDate } from '../../utils/format';

export function RoomAssignModal({
  room,
  onClose,
  onAssigned,
}: {
  room: RoomDetailItem;
  onClose: () => void;
  onAssigned: () => void;
}) {
  const [reservations, setReservations] = useState<AssignableReservation[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .getAssignableReservations()
      .then((list) => {
        setReservations(list);
        const firstUnassigned = list.find((r) => !r.roomId) ?? list[0];
        if (firstUnassigned) {
          setSelectedId(firstUnassigned.id);
        }
      })
      .catch((err) => {
        setError(err instanceof ApiError ? err.message : 'Failed to load reservations');
      })
      .finally(() => setLoading(false));
  }, []);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!selectedId) return;
    setSubmitting(true);
    setError(null);
    try {
      await api.assignRoom(room.id, selectedId, notes.trim() || undefined);
      onAssigned();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Assignment conflict or error');
    } finally {
      setSubmitting(false);
    }
  }

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-label="Assign Room to Reservation"
    >
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-2xl animate-scale-in">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-2">
            <CalendarCheck className="h-5 w-5 text-amber-600" />
            <h3 className="text-base font-bold text-slate-900">
              Assign Room #{room.roomNumber} ({room.category.name})
            </h3>
          </div>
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

          {loading ? (
            <p className="text-xs text-slate-500">Loading confirmed reservations...</p>
          ) : reservations.length === 0 ? (
            <p className="text-xs text-slate-500">No confirmed reservations available to assign.</p>
          ) : (
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Select Confirmed / Active Reservation
              </label>
              <select
                required
                value={selectedId}
                onChange={(e) => setSelectedId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              >
                {reservations.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.bookingReference} — {r.guest.fullName} ({formatShortDate(r.checkInDate)} →{' '}
                    {formatShortDate(r.checkOutDate)}) {r.room ? `[Curr: #${r.room.roomNumber}]` : '[Unassigned]'}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700">Assignment Note</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Guest requested quiet floor"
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
              disabled={submitting || loading || !selectedId}
              className="rounded-lg bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-60"
            >
              {submitting ? 'Assigning...' : 'Confirm Assignment'}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  );
}
