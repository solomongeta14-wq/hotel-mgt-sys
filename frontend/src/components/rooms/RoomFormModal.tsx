import { useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { BedDouble, X } from 'lucide-react';
import { ApiError, api } from '../../api/client';
import type { RoomCategoryItem, RoomDetailItem } from '../../types/dashboard';

interface RoomFormModalProps {
  room: RoomDetailItem | null;
  categories: RoomCategoryItem[];
  onClose: () => void;
  onSaved: () => void;
}

function splitCsv(value: string): string[] {
  return value
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

export function RoomFormModal({ room, categories, onClose, onSaved }: RoomFormModalProps) {
  const [roomNumber, setRoomNumber] = useState(room?.roomNumber ?? '');
  const [floor, setFloor] = useState(String(room?.floor ?? 1));
  const [building, setBuilding] = useState(room?.building ?? 'Main Building');
  const [wing, setWing] = useState(room?.wing ?? 'East');
  const [categoryId, setCategoryId] = useState(room?.categoryId ?? categories[0]?.id ?? '');
  const [capacity, setCapacity] = useState(String(room?.capacity ?? 2));
  const [bedConfiguration, setBedConfiguration] = useState(
    room?.bedConfiguration ?? '1 Queen Bed',
  );
  const [description, setDescription] = useState(room?.description ?? '');
  const [amenitiesText, setAmenitiesText] = useState((room?.amenities ?? []).join(', '));
  const [facilitiesText, setFacilitiesText] = useState((room?.facilities ?? []).join(', '));
  const [accessibilityText, setAccessibilityText] = useState(
    (room?.accessibilityFeatures ?? []).join(', '),
  );
  const [photosText, setPhotosText] = useState((room?.photos ?? []).join(', '));
  const [notes, setNotes] = useState(room?.notes ?? '');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const payload = {
        roomNumber: roomNumber.trim(),
        floor: Number(floor),
        building: building.trim(),
        wing: wing.trim(),
        categoryId,
        capacity: Number(capacity),
        bedConfiguration: bedConfiguration.trim(),
        description: description.trim() || undefined,
        amenities: splitCsv(amenitiesText),
        facilities: splitCsv(facilitiesText),
        accessibilityFeatures: splitCsv(accessibilityText),
        photos: splitCsv(photosText),
        notes: notes.trim() || undefined,
      };
      if (room) {
        await api.updateRoom(room.id, payload);
      } else {
        await api.createRoom(payload);
      }
      onSaved();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to save room');
    } finally {
      setSubmitting(false);
    }
  }

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-label={room ? 'Edit Room' : 'Add New Room'}
    >
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl animate-scale-in">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
          <div className="flex items-center gap-2.5">
            <span className="rounded-lg bg-amber-100 p-2 text-amber-700">
              <BedDouble className="h-4 w-4" />
            </span>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                {room ? `Edit Room #${room.roomNumber}` : 'Create New Room'}
              </h3>
              <p className="text-xs text-slate-500">
                Configure room location, category, amenities, accessibility, and photos
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4 p-6">
          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700">Room Number *</label>
              <input
                type="text"
                required
                value={roomNumber}
                onChange={(e) => setRoomNumber(e.target.value)}
                placeholder="e.g. 601"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-amber-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Floor *</label>
              <input
                type="number"
                required
                min={0}
                max={100}
                value={floor}
                onChange={(e) => setFloor(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-amber-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Capacity *</label>
              <input
                type="number"
                required
                min={1}
                max={20}
                value={capacity}
                onChange={(e) => setCapacity(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-amber-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700">Building *</label>
              <input
                type="text"
                required
                value={building}
                onChange={(e) => setBuilding(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-amber-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Wing *</label>
              <input
                type="text"
                required
                value={wing}
                onChange={(e) => setWing(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-amber-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Room Category *</label>
              <select
                required
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-amber-500 focus:outline-none"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.code})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">Bed Configuration *</label>
            <input
              type="text"
              required
              value={bedConfiguration}
              onChange={(e) => setBedConfiguration(e.target.value)}
              placeholder="e.g. 1 King Bed + Sofa"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-amber-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">Description</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-amber-500 focus:outline-none"
              placeholder="Room view, layout, and signature highlights..."
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Amenities (comma-separated)
              </label>
              <input
                type="text"
                value={amenitiesText}
                onChange={(e) => setAmenitiesText(e.target.value)}
                placeholder="Wi-Fi, Smart TV, Espresso Machine"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-amber-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Facilities (comma-separated)
              </label>
              <input
                type="text"
                value={facilitiesText}
                onChange={(e) => setFacilitiesText(e.target.value)}
                placeholder="Balcony, Climate Control, Safe"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-amber-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Accessibility Features (comma-separated)
              </label>
              <input
                type="text"
                value={accessibilityText}
                onChange={(e) => setAccessibilityText(e.target.value)}
                placeholder="Step-free entrance, Roll-in shower"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-amber-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Photo URLs (comma-separated)
              </label>
              <input
                type="text"
                value={photosText}
                onChange={(e) => setPhotosText(e.target.value)}
                placeholder="https://..."
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-amber-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">Operational Notes</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-amber-500 focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {submitting ? 'Saving...' : room ? 'Save Changes' : 'Create Room'}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  );
}
