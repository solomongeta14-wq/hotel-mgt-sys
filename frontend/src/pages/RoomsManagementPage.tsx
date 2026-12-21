import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Accessibility,
  ArrowLeft,
  BedDouble,
  Building2,
  CalendarCheck,
  Edit3,
  Eye,
  LayoutGrid,
  List,
  Plus,
  Power,
  RefreshCw,
  Search,
  Wrench,
} from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { ApiError, api } from '../api/client';
import { EmptyState, ErrorState, LoadingState } from '../components/StateViews';
import { RoomAssignModal } from '../components/rooms/RoomAssignModal';
import { RoomDetailDrawer } from '../components/rooms/RoomDetailDrawer';
import { RoomFormModal } from '../components/rooms/RoomFormModal';
import { RoomStatusBadge } from '../components/rooms/RoomStatusBadge';
import { RoomStatusModal } from '../components/rooms/RoomStatusModal';
import { useAuth } from '../context/AuthContext';
import type { RoomCategoryItem, RoomDetailItem } from '../types/dashboard';
import { formatCurrency } from '../utils/format';

const STATUS_FILTERS = [
  { value: '', label: 'All' },
  { value: 'AVAILABLE', label: 'Available' },
  { value: 'OCCUPIED', label: 'Occupied' },
  { value: 'RESERVED', label: 'Reserved' },
  { value: 'DIRTY', label: 'Dirty' },
  { value: 'CLEANING', label: 'Cleaning' },
  { value: 'MAINTENANCE', label: 'Maintenance' },
  { value: 'OUT_OF_SERVICE', label: 'Out of Service' },
];

export function RoomsManagementPage() {
  const { hasPermission } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const canManage = hasPermission('room:manage');
  const canUpdateStatus = hasPermission('room:status:update');
  const canAssign = hasPermission('room:assign');

  const [rooms, setRooms] = useState<RoomDetailItem[]>([]);
  const [categories, setCategories] = useState<RoomCategoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState(searchParams.get('status') ?? '');
  const [floor, setFloor] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [minCapacity, setMinCapacity] = useState('');
  const [includeInactive, setIncludeInactive] = useState(false);
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');

  // Modals / Drawer
  const [formModalRoom, setFormModalRoom] = useState<RoomDetailItem | null | undefined>(undefined);
  const [statusModalRoom, setStatusModalRoom] = useState<RoomDetailItem | null>(null);
  const [assignModalRoom, setAssignModalRoom] = useState<RoomDetailItem | null>(null);
  const [detailRoomId, setDetailRoomId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [roomRows, catRows] = await Promise.all([
        api.listRooms({
          search: search || undefined,
          status: status || undefined,
          floor: floor || undefined,
          categoryId: categoryId || undefined,
          minCapacity: minCapacity || undefined,
          includeInactive,
        }),
        api.getRoomCategories(),
      ]);
      setRooms(roomRows);
      setCategories(catRows);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load room inventory');
    } finally {
      setLoading(false);
    }
  }, [search, status, floor, categoryId, minCapacity, includeInactive]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const statusCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const r of rooms) {
      counts.set(r.status, (counts.get(r.status) ?? 0) + 1);
    }
    return counts;
  }, [rooms]);

  async function handleToggleActive(room: RoomDetailItem) {
    setError(null);
    setActionMessage(null);
    try {
      await api.toggleRoomActive(
        room.id,
        !room.isActive,
        room.isActive ? 'Deactivated via Room Management' : 'Reactivated for operations',
      );
      setActionMessage(
        `Room #${room.roomNumber} ${room.isActive ? 'deactivated' : 'reactivated'} successfully.`,
      );
      await loadData();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to change room active state');
    }
  }

  return (
    <div className="space-y-5 animate-fade-up">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 hover:text-amber-800"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Main Dashboard
          </Link>
          <h2 className="mt-1 text-xl font-bold tracking-tight text-slate-900">
            Room Inventory &amp; Operational Management
          </h2>
          <p className="text-xs text-slate-500">
            Manage room records, amenities, accessibility, live housekeeping status, and reservation
            assignments
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 shadow-xs">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-label="Grid view"
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium transition ${
                viewMode === 'grid' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" /> Cards
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              aria-label="Table view"
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium transition ${
                viewMode === 'table'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <List className="h-3.5 w-3.5" /> Table
            </button>
          </div>

          <button
            type="button"
            onClick={() => void loadData()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>

          {canManage && (
            <button
              type="button"
              onClick={() => setFormModalRoom(null)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-slate-800"
            >
              <Plus className="h-4 w-4 text-amber-400" />
              Add Room
            </button>
          )}
        </div>
      </div>

      {actionMessage && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-900 animate-fade-in">
          {actionMessage}
        </div>
      )}

      {/* Status Quick Filter Chips */}
      <div className="flex flex-wrap gap-2">
        {STATUS_FILTERS.map((sf) => {
          const active = status === sf.value;
          const count = sf.value ? statusCounts.get(sf.value) ?? 0 : rooms.length;
          return (
            <button
              key={sf.value || 'ALL'}
              type="button"
              onClick={() => {
                setStatus(sf.value);
                setSearchParams(sf.value ? { status: sf.value } : {});
              }}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-all ${
                active
                  ? 'border-slate-900 bg-slate-900 text-white shadow-xs'
                  : 'border-slate-200 bg-white text-slate-700 hover:border-amber-400'
              }`}
            >
              <span>{sf.label}</span>
              <span
                className={`rounded-full px-1.5 py-0.2 text-[10px] font-bold ${
                  active ? 'bg-amber-500 text-slate-950' : 'bg-slate-100 text-slate-600'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Multi-Criteria Search & Filters */}
      <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:grid-cols-2 lg:grid-cols-6">
        <div className="relative lg:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search room #, building, wing, or category..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-xs focus:border-amber-500 focus:outline-none"
          />
        </div>

        <select
          aria-label="Filter by floor"
          value={floor}
          onChange={(e) => setFloor(e.target.value)}
          className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
        >
          <option value="">All Floors</option>
          {[1, 2, 3, 4, 5, 6].map((f) => (
            <option key={f} value={String(f)}>
              Floor {f}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by category"
          value={categoryId}
          onChange={(e) => setCategoryId(e.target.value)}
          className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
        >
          <option value="">All Categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>

        <select
          aria-label="Minimum capacity"
          value={minCapacity}
          onChange={(e) => setMinCapacity(e.target.value)}
          className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
        >
          <option value="">Any Capacity</option>
          <option value="1">1+ Guest</option>
          <option value="2">2+ Guests</option>
          <option value="3">3+ Guests</option>
          <option value="4">4+ Guests</option>
        </select>

        <label className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={includeInactive}
            onChange={(e) => setIncludeInactive(e.target.checked)}
            className="rounded border-slate-300 text-amber-600 focus:ring-amber-500"
          />
          <span>Show deactivated</span>
        </label>
      </div>

      {loading && <LoadingState label="Loading room inventory..." />}
      {error && <ErrorState message={error} onRetry={() => void loadData()} />}
      {!loading && !error && rooms.length === 0 && (
        <EmptyState
          title="No rooms match your filters"
          description="Try clearing the status, floor, category, or search filters."
        />
      )}

      {/* Grid View */}
      {!loading && !error && rooms.length > 0 && viewMode === 'grid' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {rooms.map((room, idx) => (
            <article
              key={room.id}
              style={{ animationDelay: `${Math.min(idx * 35, 350)}ms` }}
              className={`group flex flex-col justify-between overflow-hidden rounded-2xl border bg-white shadow-xs card-interactive animate-fade-up ${
                room.isActive ? 'border-slate-200 hover:border-amber-400' : 'border-slate-300 opacity-75'
              }`}
            >
              <div>
                <div className="relative h-40 w-full overflow-hidden bg-slate-900">
                  {room.photos.length > 0 ? (
                    <img
                      src={room.photos[0]}
                      alt={`Room ${room.roomNumber}`}
                      className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-slate-500">
                      <BedDouble className="h-10 w-10" />
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-transparent to-transparent" />
                  <div className="absolute top-3 left-3 flex items-center gap-1.5">
                    <RoomStatusBadge status={room.status} />
                    {!room.isActive && (
                      <span className="rounded-full bg-slate-900/90 px-2 py-0.5 text-[10px] font-bold text-slate-200">
                        INACTIVE
                      </span>
                    )}
                  </div>
                  <div className="absolute bottom-3 left-3 right-3 flex items-end justify-between text-white">
                    <div>
                      <p className="text-lg font-bold leading-tight">Room #{room.roomNumber}</p>
                      <p className="text-[11px] text-slate-200">
                        {room.category.name} · {room.bedConfiguration}
                      </p>
                    </div>
                    <p className="rounded-lg bg-slate-950/70 px-2 py-1 text-xs font-semibold text-amber-300 backdrop-blur-xs">
                      {formatCurrency(room.category.baseRate)}/nt
                    </p>
                  </div>
                </div>

                <div className="space-y-2.5 p-4 text-xs">
                  <div className="flex items-center justify-between text-slate-600">
                    <span className="inline-flex items-center gap-1">
                      <Building2 className="h-3.5 w-3.5 text-slate-400" />
                      {room.building} · Floor {room.floor} ({room.wing})
                    </span>
                    <span className="font-semibold text-slate-800">{room.capacity} Guests</span>
                  </div>

                  {room.outOfServiceReason && (
                    <p className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] text-rose-800">
                      <strong>Reason:</strong> {room.outOfServiceReason}
                    </p>
                  )}

                  <div className="flex flex-wrap gap-1">
                    {room.amenities.slice(0, 3).map((a, i) => (
                      <span
                        key={i}
                        className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-700"
                      >
                        {a}
                      </span>
                    ))}
                    {room.accessibilityFeatures.length > 0 && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-sky-50 px-2 py-0.5 text-[10px] font-semibold text-sky-800">
                        <Accessibility className="h-3 w-3" /> Accessible
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-1.5 border-t border-slate-100 bg-slate-50/70 px-4 py-2.5">
                <button
                  type="button"
                  onClick={() => setDetailRoomId(room.id)}
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-slate-700 hover:bg-white hover:shadow-xs"
                >
                  <Eye className="h-3.5 w-3.5" /> Details
                </button>

                <div className="flex flex-wrap items-center gap-1">
                  {canUpdateStatus && room.isActive && (
                    <button
                      type="button"
                      onClick={() => setStatusModalRoom(room)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:border-amber-400"
                    >
                      <Wrench className="h-3 w-3" /> Status
                    </button>
                  )}

                  {canAssign &&
                    room.isActive &&
                    room.status !== 'OUT_OF_SERVICE' &&
                    room.status !== 'MAINTENANCE' && (
                      <button
                        type="button"
                        onClick={() => setAssignModalRoom(room)}
                        className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2 py-1 text-[11px] font-semibold text-amber-900 hover:bg-amber-100"
                      >
                        <CalendarCheck className="h-3 w-3" /> Assign
                      </button>
                    )}

                  {canManage && (
                    <>
                      <button
                        type="button"
                        onClick={() => setFormModalRoom(room)}
                        aria-label={`Edit room ${room.roomNumber}`}
                        className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:text-slate-900"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleToggleActive(room)}
                        aria-label={
                          room.isActive
                            ? `Deactivate room ${room.roomNumber}`
                            : `Reactivate room ${room.roomNumber}`
                        }
                        className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:text-rose-700"
                      >
                        <Power className="h-3.5 w-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Table View */}
      {!loading && !error && rooms.length > 0 && viewMode === 'table' && (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-xs animate-fade-up">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-3 font-semibold">Room</th>
                <th className="px-4 py-3 font-semibold">Location</th>
                <th className="px-4 py-3 font-semibold">Category</th>
                <th className="px-4 py-3 font-semibold">Capacity / Bed</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rooms.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-mono font-bold text-slate-900">
                    #{r.roomNumber} {!r.isActive && <span className="text-rose-600">(Inactive)</span>}
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    {r.building} · F{r.floor} ({r.wing})
                  </td>
                  <td className="px-4 py-3 text-slate-700">{r.category.name}</td>
                  <td className="px-4 py-3 text-slate-600">
                    {r.capacity} · {r.bedConfiguration}
                  </td>
                  <td className="px-4 py-3">
                    <RoomStatusBadge status={r.status} />
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setDetailRoomId(r.id)}
                        className="rounded border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-700"
                      >
                        Details
                      </button>
                      {canUpdateStatus && r.isActive && (
                        <button
                          type="button"
                          onClick={() => setStatusModalRoom(r)}
                          className="rounded border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-700"
                        >
                          Status
                        </button>
                      )}
                      {canAssign && r.isActive && (
                        <button
                          type="button"
                          onClick={() => setAssignModalRoom(r)}
                          className="rounded border border-amber-300 bg-amber-50 px-2 py-1 text-[11px] font-semibold text-amber-900"
                        >
                          Assign
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Modals & Drawer */}
      {formModalRoom !== undefined && (
        <RoomFormModal
          room={formModalRoom}
          categories={categories}
          onClose={() => setFormModalRoom(undefined)}
          onSaved={() => {
            setFormModalRoom(undefined);
            setActionMessage(formModalRoom ? 'Room updated successfully.' : 'New room created.');
            void loadData();
          }}
        />
      )}

      {statusModalRoom && (
        <RoomStatusModal
          room={statusModalRoom}
          onClose={() => setStatusModalRoom(null)}
          onUpdated={() => {
            setStatusModalRoom(null);
            setActionMessage('Room status updated and logged to history.');
            void loadData();
          }}
        />
      )}

      {assignModalRoom && (
        <RoomAssignModal
          room={assignModalRoom}
          onClose={() => setAssignModalRoom(null)}
          onAssigned={() => {
            setAssignModalRoom(null);
            setActionMessage('Room assigned to reservation successfully.');
            void loadData();
          }}
        />
      )}

      {detailRoomId && (
        <RoomDetailDrawer roomId={detailRoomId} onClose={() => setDetailRoomId(null)} />
      )}
    </div>
  );
}
