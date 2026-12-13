import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Search } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { api, ApiError } from '../api/client';
import { EmptyState, ErrorState, LoadingState } from '../components/StateViews';
import { useAuth } from '../context/AuthContext';
import type {
  BookingItem,
  GuestActivityItem,
  OperationalAlertItem,
  PaymentItem,
  PeriodPreset,
  RevenueSummary,
  RoomDetailItem,
} from '../types/dashboard';
import { formatCurrency, formatDateTime, formatShortDate } from '../utils/format';

function BackToDashboard({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 hover:text-amber-800"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Main Dashboard
        </Link>
        <h2 className="mt-1 text-lg font-bold text-slate-900">{title}</h2>
        <p className="text-xs text-slate-500">{subtitle}</p>
      </div>
    </div>
  );
}

export function RoomsDetailPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [status, setStatus] = useState(searchParams.get('status') ?? '');
  const [search, setSearch] = useState('');
  const [rows, setRows] = useState<RoomDetailItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getRooms({
        status: status || undefined,
        search: search || undefined,
      });
      setRows(data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load rooms');
    } finally {
      setLoading(false);
    }
  }, [status, search]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-4">
      <BackToDashboard
        title="Room Inventory & Operational Status"
        subtitle="Drill-down view connected to Module 01 Room KPIs"
      />
      <div className="flex flex-wrap gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search room number, wing, or category..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-xs"
          />
        </div>
        <select
          aria-label="Filter room status"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setSearchParams(e.target.value ? { status: e.target.value } : {});
          }}
          className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
        >
          <option value="">All Statuses</option>
          <option value="AVAILABLE">Available</option>
          <option value="OCCUPIED">Occupied</option>
          <option value="RESERVED">Reserved</option>
          <option value="DIRTY">Dirty</option>
          <option value="CLEANING">Cleaning</option>
          <option value="MAINTENANCE">Maintenance</option>
          <option value="OUT_OF_SERVICE">Out of Service</option>
        </select>
      </div>

      {loading && <LoadingState />}
      {error && <ErrorState message={error} onRetry={() => void load()} />}
      {!loading && !error && rows.length === 0 && (
        <EmptyState title="No rooms match filter" description="Try clearing the status or search filter." />
      )}
      {!loading && !error && rows.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-3 font-semibold">Room</th>
                <th className="px-4 py-3 font-semibold">Floor / Wing</th>
                <th className="px-4 py-3 font-semibold">Category</th>
                <th className="px-4 py-3 font-semibold">Base Rate</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-mono font-bold text-slate-900">#{r.roomNumber}</td>
                  <td className="px-4 py-3 text-slate-600">
                    Floor {r.floor} · {r.wing}
                  </td>
                  <td className="px-4 py-3 text-slate-700">{r.category.name}</td>
                  <td className="px-4 py-3 font-medium text-slate-900">
                    {formatCurrency(r.category.baseRate)}
                  </td>
                  <td className="px-4 py-3">
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-800">
                      {r.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-500">{r.notes ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function OperationsDetailPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [filter, setFilter] = useState(searchParams.get('filter') ?? 'all');
  const [search, setSearch] = useState('');
  const [rows, setRows] = useState<BookingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getOperations({ filter, search: search || undefined });
      setRows(data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load operations');
    } finally {
      setLoading(false);
    }
  }, [filter, search]);

  useEffect(() => {
    void load();
  }, [load]);

  const tabs = [
    { key: 'all', label: 'All Bookings' },
    { key: 'arrivals', label: "Today's Arrivals" },
    { key: 'departures', label: "Today's Departures" },
    { key: 'check_ins', label: 'Check-ins' },
    { key: 'check_outs', label: 'Check-outs' },
    { key: 'pending', label: 'Pending' },
  ];

  return (
    <div className="space-y-4">
      <BackToDashboard
        title="Daily Front-Desk Operations"
        subtitle="Arrivals, departures, check-ins, check-outs, and pending reservations"
      />
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap gap-1.5">
          {tabs.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => {
                setFilter(t.key);
                setSearchParams(t.key === 'all' ? {} : { filter: t.key });
              }}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
                filter === t.key
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="relative min-w-[200px]">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search booking ref or guest..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-lg border border-slate-300 py-1.5 pl-9 pr-3 text-xs"
          />
        </div>
      </div>

      {loading && <LoadingState />}
      {error && <ErrorState message={error} onRetry={() => void load()} />}
      {!loading && !error && rows.length === 0 && (
        <EmptyState title="No reservations found" description="No bookings match this operational filter." />
      )}
      {!loading && !error && rows.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-3 font-semibold">Reference</th>
                <th className="px-4 py-3 font-semibold">Guest</th>
                <th className="px-4 py-3 font-semibold">Category / Room</th>
                <th className="px-4 py-3 font-semibold">Check-In</th>
                <th className="px-4 py-3 font-semibold">Check-Out</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 text-right font-semibold">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((b) => (
                <tr key={b.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-mono font-semibold text-slate-900">
                    {b.bookingReference}
                  </td>
                  <td className="px-4 py-3 text-slate-700">{b.guest.fullName}</td>
                  <td className="px-4 py-3 text-slate-600">
                    {b.roomCategory.name} {b.room ? `(#${b.room.roomNumber})` : ''}
                  </td>
                  <td className="px-4 py-3 text-slate-500">{formatShortDate(b.checkInDate)}</td>
                  <td className="px-4 py-3 text-slate-500">{formatShortDate(b.checkOutDate)}</td>
                  <td className="px-4 py-3">
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-800">
                      {b.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right font-semibold text-slate-900">
                    {formatCurrency(b.totalAmount)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function RevenueDetailPage() {
  const [period, setPeriod] = useState<PeriodPreset>('30d');
  const [data, setData] = useState<RevenueSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getRevenue({ period });
      setData(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load revenue analytics');
    } finally {
      setLoading(false);
    }
  }, [period]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-4">
      <BackToDashboard
        title="Revenue Summaries & Department Performance"
        subtitle="Daily, weekly, monthly, and annual revenue breakdown"
      />
      <div className="flex flex-wrap gap-2 rounded-xl border border-slate-200 bg-white p-4">
        {(['today', '7d', '30d', '90d', '365d'] as PeriodPreset[]).map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => setPeriod(p)}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
              period === p ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700'
            }`}
          >
            {p.toUpperCase()}
          </button>
        ))}
      </div>

      {loading && <LoadingState />}
      {error && <ErrorState message={error} onRetry={() => void load()} />}
      {data && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {(['daily', 'weekly', 'monthly', 'annual'] as const).map((bucketKey) => (
              <div key={bucketKey} className="rounded-xl border border-slate-200 bg-white p-4">
                <p className="text-xs font-medium uppercase text-slate-500">{bucketKey} Revenue</p>
                <p className="mt-2 text-2xl font-bold text-slate-900">
                  {formatCurrency(data.summaries[bucketKey].amount, data.currency)}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {data.summaries[bucketKey].count} payments
                </p>
              </div>
            ))}
          </div>
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-3 font-semibold">Department</th>
                  <th className="px-4 py-3 font-semibold">Transactions</th>
                  <th className="px-4 py-3 font-semibold">Share</th>
                  <th className="px-4 py-3 text-right font-semibold">Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.byDepartment.map((d) => (
                  <tr key={d.department}>
                    <td className="px-4 py-3 font-medium text-slate-900">{d.label}</td>
                    <td className="px-4 py-3 text-slate-600">{d.count}</td>
                    <td className="px-4 py-3 text-slate-600">{d.sharePercent}%</td>
                    <td className="px-4 py-3 text-right font-semibold text-emerald-700">
                      {formatCurrency(d.amount, data.currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

export function PaymentsDetailPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [department, setDepartment] = useState(searchParams.get('department') ?? '');
  const [rows, setRows] = useState<PaymentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getPayments({ department: department || undefined });
      setRows(data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load payments');
    } finally {
      setLoading(false);
    }
  }, [department]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-4">
      <BackToDashboard
        title="Payments Ledger"
        subtitle="Settled receipts across rooms, restaurant, POS, laundry, and services"
      />
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <select
          aria-label="Filter payment department"
          value={department}
          onChange={(e) => {
            setDepartment(e.target.value);
            setSearchParams(e.target.value ? { department: e.target.value } : {});
          }}
          className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
        >
          <option value="">All Departments</option>
          <option value="ROOMS">Rooms</option>
          <option value="RESTAURANT">Restaurant</option>
          <option value="POS">Bar & POS</option>
          <option value="LAUNDRY">Laundry</option>
          <option value="SERVICES">Hotel Services</option>
        </select>
      </div>

      {loading && <LoadingState />}
      {error && <ErrorState message={error} onRetry={() => void load()} />}
      {!loading && !error && rows.length === 0 && (
        <EmptyState title="No payments recorded" description="Try selecting another department." />
      )}
      {!loading && !error && rows.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-3 font-semibold">Receipt</th>
                <th className="px-4 py-3 font-semibold">Guest</th>
                <th className="px-4 py-3 font-semibold">Department</th>
                <th className="px-4 py-3 font-semibold">Method</th>
                <th className="px-4 py-3 font-semibold">Paid At</th>
                <th className="px-4 py-3 text-right font-semibold">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((p) => (
                <tr key={p.id}>
                  <td className="px-4 py-3 font-mono font-semibold text-slate-900">
                    {p.receiptNumber}
                  </td>
                  <td className="px-4 py-3 text-slate-700">{p.guest?.fullName ?? 'Walk-in'}</td>
                  <td className="px-4 py-3 text-slate-600">{p.department}</td>
                  <td className="px-4 py-3 text-slate-600">{p.method}</td>
                  <td className="px-4 py-3 text-slate-500">{formatDateTime(p.paidAt)}</td>
                  <td className="px-4 py-3 text-right font-semibold text-emerald-700">
                    {formatCurrency(p.amount, p.currency)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function ActivitiesDetailPage() {
  const [rows, setRows] = useState<GuestActivityItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setRows(await api.getActivities());
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load guest activities');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-4">
      <BackToDashboard
        title="Guest Activity Log"
        subtitle="Real-time check-ins, check-outs, payments, and guest service updates"
      />
      {loading && <LoadingState />}
      {error && <ErrorState message={error} onRetry={() => void load()} />}
      {!loading && !error && rows.length === 0 && <EmptyState title="No guest activities" />}
      {!loading && !error && rows.length > 0 && (
        <div className="space-y-2.5">
          {rows.map((act) => (
            <div
              key={act.id}
              className="flex flex-wrap items-start justify-between gap-2 rounded-xl border border-slate-200 bg-white p-4"
            >
              <div>
                <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                  {act.type}
                </span>
                <p className="mt-1 text-sm font-semibold text-slate-900">{act.title}</p>
                <p className="text-xs text-slate-600">{act.description}</p>
              </div>
              <span className="text-xs text-slate-400">{formatDateTime(act.occurredAt)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function AlertsDetailPage() {
  const { hasPermission } = useAuth();
  const canManage = hasPermission('dashboard:alerts:manage');
  const [status, setStatus] = useState('');
  const [rows, setRows] = useState<OperationalAlertItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setRows(await api.getAlerts({ status: status || undefined }));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load operational alerts');
    } finally {
      setLoading(false);
    }
  }, [status]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleStatus(id: string, nextStatus: 'OPEN' | 'ACKNOWLEDGED' | 'RESOLVED') {
    try {
      await api.updateAlertStatus(id, nextStatus);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to update alert');
    }
  }

  return (
    <div className="space-y-4">
      <BackToDashboard
        title="Operational Alerts Center"
        subtitle="Track and resolve housekeeping, maintenance, reservation, and billing alerts"
      />
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <select
          aria-label="Filter alert status"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
        >
          <option value="">All Statuses</option>
          <option value="OPEN">Open</option>
          <option value="ACKNOWLEDGED">Acknowledged</option>
          <option value="RESOLVED">Resolved</option>
        </select>
      </div>

      {loading && <LoadingState />}
      {error && <ErrorState message={error} onRetry={() => void load()} />}
      {!loading && !error && rows.length === 0 && (
        <EmptyState title="No alerts found" description="No operational alerts match this filter." />
      )}
      {!loading && !error && rows.length > 0 && (
        <div className="space-y-3">
          {rows.map((a) => (
            <div key={a.id} className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-900">{a.title}</h3>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-800">
                  {a.severity} · {a.status}
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-600">{a.message}</p>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-slate-400">{formatDateTime(a.createdAt)}</span>
                {canManage && a.status !== 'RESOLVED' && (
                  <div className="flex gap-2">
                    {a.status === 'OPEN' && (
                      <button
                        type="button"
                        onClick={() => void handleStatus(a.id, 'ACKNOWLEDGED')}
                        className="rounded border border-slate-300 px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50"
                      >
                        Acknowledge
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleStatus(a.id, 'RESOLVED')}
                      className="rounded bg-emerald-600 px-2.5 py-1 font-medium text-white hover:bg-emerald-700"
                    >
                      Resolve
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
