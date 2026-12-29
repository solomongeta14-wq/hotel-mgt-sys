import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Accessibility,
  CalendarClock,
  CheckCircle2,
  Clock,
  History,
  Sparkles,
  X,
} from 'lucide-react';
import { ApiError, api } from '../../api/client';
import type { RoomFullDetail } from '../../types/dashboard';
import { formatCurrency, formatDateTime, formatShortDate } from '../../utils/format';
import { RoomStatusBadge } from './RoomStatusBadge';

export function RoomDetailDrawer({
  roomId,
  onClose,
}: {
  roomId: string;
  onClose: () => void;
}) {
  const [room, setRoom] = useState<RoomFullDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    api
      .getRoomDetail(roomId)
      .then(setRoom)
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Failed to load room detail'))
      .finally(() => setLoading(false));
  }, [roomId]);

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/55 backdrop-blur-xs animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-label="Room Details Drawer"
    >
      <div className="h-full w-full max-w-xl overflow-y-auto bg-white shadow-2xl animate-drawer-in">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white/95 px-6 py-4 backdrop-blur-xs">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              {room ? `Room #${room.roomNumber} · ${room.category.name}` : 'Room Profile'}
            </h3>
            {room && (
              <p className="text-xs text-slate-500">
                {room.building} · Floor {room.floor} ({room.wing} Wing)
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close drawer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-6 p-6">
          {loading && <p className="text-xs text-slate-500">Loading room history & details...</p>}
          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
              {error}
            </div>
          )}

          {room && (
            <>
              {room.photos.length > 0 && (
                <div className="grid grid-cols-2 gap-2">
                  {room.photos.map((src, idx) => (
                    <img
                      key={idx}
                      src={src}
                      alt={`Room ${room.roomNumber} preview ${idx + 1}`}
                      className="h-36 w-full rounded-xl object-cover border border-slate-200"
                    />
                  ))}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex items-center gap-3">
                  <RoomStatusBadge status={room.status} />
                  {!room.isActive && (
                    <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                      Deactivated
                    </span>
                  )}
                </div>
                <div className="text-right text-xs">
                  <p className="text-slate-500">Base Nightly Rate</p>
                  <p className="text-sm font-bold text-slate-900">
                    {formatCurrency(room.category.baseRate)}
                  </p>
                </div>
              </div>

              {room.outOfServiceReason && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900">
                  <strong>Out-of-Service / Maintenance Reason:</strong> {room.outOfServiceReason}
                </div>
              )}

              {room.description && (
                <p className="text-xs leading-relaxed text-slate-600">{room.description}</p>
              )}

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-lg border border-slate-200 p-3">
                  <p className="text-slate-500">Bed Configuration</p>
                  <p className="mt-1 font-semibold text-slate-900">{room.bedConfiguration}</p>
                </div>
                <div className="rounded-lg border border-slate-200 p-3">
                  <p className="text-slate-500">Max Capacity</p>
                  <p className="mt-1 font-semibold text-slate-900">{room.capacity} Guests</p>
                </div>
              </div>

              <div className="space-y-3">
                {room.amenities.length > 0 && (
                  <div>
                    <h4 className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                      <Sparkles className="h-3.5 w-3.5 text-amber-600" /> Amenities & Facilities
                    </h4>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {[...room.amenities, ...room.facilities].map((item, idx) => (
                        <span
                          key={idx}
                          className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-700"
                        >
                          {item}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {room.accessibilityFeatures.length > 0 && (
                  <div>
                    <h4 className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                      <Accessibility className="h-3.5 w-3.5 text-sky-600" /> Accessibility Features
                    </h4>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {room.accessibilityFeatures.map((feat, idx) => (
                        <span
                          key={idx}
                          className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2.5 py-1 text-[11px] font-medium text-sky-800"
                        >
                          <CheckCircle2 className="h-3 w-3" /> {feat}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Active / Upcoming Reservations */}
              <div>
                <h4 className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                  <CalendarClock className="h-3.5 w-3.5 text-indigo-600" /> Assigned Reservations
                </h4>
                {!room.reservations || room.reservations.length === 0 ? (
                  <p className="mt-2 text-xs text-slate-500">No active or upcoming reservations.</p>
                ) : (
                  <ul className="mt-2 space-y-2">
                    {room.reservations.map((res) => (
                      <li
                        key={res.id}
                        className="flex items-center justify-between rounded-lg border border-slate-200 p-3 text-xs"
                      >
                        <div>
                          <p className="font-mono font-semibold text-slate-900">
                            {res.bookingReference} · {res.guest.fullName}
                          </p>
                          <p className="text-slate-500">
                            {formatShortDate(res.checkInDate)} → {formatShortDate(res.checkOutDate)}
                          </p>
                        </div>
                        <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-800">
                          {res.status}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Room Status History */}
              <div>
                <h4 className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                  <History className="h-3.5 w-3.5 text-amber-600" /> Status History
                </h4>
                {room.statusHistory.length === 0 ? (
                  <p className="mt-2 text-xs text-slate-500">No status changes recorded yet.</p>
                ) : (
                  <ul className="mt-2 space-y-2">
                    {room.statusHistory.map((h) => (
                      <li key={h.id} className="rounded-lg border border-slate-100 bg-slate-50 p-3 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-slate-800">
                            {h.previousStatus} → {h.newStatus}
                          </span>
                          <span className="text-[11px] text-slate-400">
                            {formatDateTime(h.createdAt)}
                          </span>
                        </div>
                        {h.reason && <p className="mt-1 text-slate-600">{h.reason}</p>}
                        {h.changedBy && (
                          <p className="mt-1 text-[11px] text-slate-500">By {h.changedBy.fullName}</p>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Assignment History */}
              <div>
                <h4 className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                  <Clock className="h-3.5 w-3.5 text-emerald-600" /> Assignment History
                </h4>
                {room.assignmentHistory.length === 0 ? (
                  <p className="mt-2 text-xs text-slate-500">No room assignments recorded yet.</p>
                ) : (
                  <ul className="mt-2 space-y-2">
                    {room.assignmentHistory.map((a) => (
                      <li key={a.id} className="rounded-lg border border-slate-100 bg-slate-50 p-3 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-slate-800">
                            {a.reservation.bookingReference} ({a.reservation.guest.fullName})
                          </span>
                          <span className="text-[11px] text-slate-400">
                            {formatDateTime(a.createdAt)}
                          </span>
                        </div>
                        {a.notes && <p className="mt-1 text-slate-600">{a.notes}</p>}
                        {a.assignedBy && (
                          <p className="mt-1 text-[11px] text-slate-500">
                            Assigned by {a.assignedBy.fullName}
                          </p>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
