import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  BedDouble,
  Bell,
  CalendarClock,
  CheckCircle2,
  Clock,
  CreditCard,
  DoorClosed,
  DoorOpen,
  Info,
  KeyRound,
  LogIn,
  LogOut,
  Percent,
  RefreshCw,
  Sparkles,
  TrendingUp,
  Wrench,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { api, ApiError } from '../api/client';
import {
  OccupancyTrendChart,
  RevenueByDepartmentChart,
  RevenueTrendChart,
} from '../components/DashboardCharts';
import { KpiCard } from '../components/KpiCard';
import {
  DashboardSkeleton,
  DataSourceBadge,
  EmptyState,
  ErrorState,
} from '../components/StateViews';
import { useAuth } from '../context/AuthContext';
import type { DashboardOverview, PeriodPreset } from '../types/dashboard';
import { formatCurrency, formatDateTime, formatShortDate } from '../utils/format';

const PERIOD_OPTIONS: Array<{ value: PeriodPreset; label: string }> = [
  { value: 'today', label: 'Today' },
  { value: '7d', label: '7 Days' },
  { value: '30d', label: '30 Days' },
  { value: '90d', label: '90 Days' },
  { value: '365d', label: 'Annual (365d)' },
  { value: 'custom', label: 'Custom Range' },
];

export function MainDashboardPage() {
  const { hasPermission } = useAuth();

  const todayIso = new Date().toISOString().slice(0, 10);
  const thirtyDaysAgoIso = new Date(Date.now() - 29 * 86400000).toISOString().slice(0, 10);

  const [period, setPeriod] = useState<PeriodPreset>('30d');
  const [startDate, setStartDate] = useState(thirtyDaysAgoIso);
  const [endDate, setEndDate] = useState(todayIso);
  const [referenceDate, setReferenceDate] = useState(todayIso);

  const [data, setData] = useState<DashboardOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingAlertId, setUpdatingAlertId] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const overview = await api.getDashboardOverview({
        period,
        startDate: period === 'custom' ? startDate : undefined,
        endDate: period === 'custom' ? endDate : undefined,
        referenceDate,
      });
      setData(overview);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load dashboard overview');
    } finally {
      setLoading(false);
    }
  }, [period, startDate, endDate, referenceDate]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  async function handleAlertAction(id: string, status: 'ACKNOWLEDGED' | 'RESOLVED') {
    setUpdatingAlertId(id);
    try {
      await api.updateAlertStatus(id, status);
      await loadDashboard();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to update operational alert');
    } finally {
      setUpdatingAlertId(null);
    }
  }

  const canRooms = hasPermission('dashboard:rooms:view');
  const canReservations = hasPermission('dashboard:reservations:view');
  const canRevenue = hasPermission('dashboard:revenue:view');
  const canPayments = hasPermission('dashboard:payments:view');
  const canActivities = hasPermission('dashboard:activities:view');
  const canAlerts = hasPermission('dashboard:alerts:view');
  const canManageAlerts = hasPermission('dashboard:alerts:manage');

  return (
    <div className="space-y-6">
      {/* Top Toolbar: Reporting Period & Date Filters */}
      <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-xs xl:flex-row xl:items-center xl:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          {data && <DataSourceBadge info={data.dataSource} />}
          {data && (
            <span className="text-xs text-slate-500">
              Window: <strong className="text-slate-700">{data.period.startDate}</strong> to{' '}
              <strong className="text-slate-700">{data.period.endDate}</strong>
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap rounded-lg border border-slate-200 bg-slate-50 p-1">
            {PERIOD_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setPeriod(opt.value)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                  period === opt.value
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {period === 'custom' ? (
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="date"
                aria-label="Start date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
              />
              <span className="text-xs text-slate-400">to</span>
              <input
                type="date"
                aria-label="End date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
              />
            </div>
          ) : (
            <label className="flex items-center gap-1.5 text-xs text-slate-600">
              <span>Ref Date:</span>
              <input
                type="date"
                aria-label="Reference date"
                value={referenceDate}
                onChange={(e) => setReferenceDate(e.target.value)}
                className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
              />
            </label>
          )}

          <button
            type="button"
            onClick={() => void loadDashboard()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {loading && !data && <DashboardSkeleton />}
      {error && <ErrorState message={error} onRetry={() => void loadDashboard()} />}

      {data && (
        <>
          {/* 1. Room Inventory & Operational Status KPIs */}
          {data.roomsSummary && (
            <section aria-labelledby="rooms-heading" className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 id="rooms-heading" className="text-sm font-semibold text-slate-900">
                  Room Status Overview
                </h2>
                {canRooms && (
                  <Link
                    to="/dashboard/rooms"
                    className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 hover:text-amber-800"
                  >
                    Open Room Inventory <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                )}
              </div>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
                <KpiCard
                  title="Total Active Rooms"
                  value={data.roomsSummary.totalRooms}
                  subtitle="Operational capacity"
                  icon={BedDouble}
                  tone="slate"
                  to={canRooms ? '/dashboard/rooms' : undefined}
                />
                <KpiCard
                  title="Available Rooms"
                  value={data.roomsSummary.availableRooms}
                  subtitle="Clean & ready for sale"
                  icon={DoorOpen}
                  tone="emerald"
                  to={canRooms ? '/dashboard/rooms?status=AVAILABLE' : undefined}
                />
                <KpiCard
                  title="Occupied Rooms"
                  value={data.roomsSummary.occupiedRooms}
                  subtitle="Currently checked in"
                  icon={KeyRound}
                  tone="sky"
                  to={canRooms ? '/dashboard/rooms?status=OCCUPIED' : undefined}
                />
                <KpiCard
                  title="Reserved Rooms"
                  value={data.roomsSummary.reservedRooms}
                  subtitle="Assigned to bookings"
                  icon={CalendarClock}
                  tone="indigo"
                  to={canRooms ? '/dashboard/rooms?status=RESERVED' : undefined}
                />
                <KpiCard
                  title="Dirty Rooms"
                  value={data.roomsSummary.dirtyRooms}
                  subtitle={`${data.roomsSummary.cleaningRooms} currently cleaning`}
                  icon={Sparkles}
                  tone="amber"
                  to={canRooms ? '/dashboard/rooms?status=DIRTY' : undefined}
                />
                <KpiCard
                  title="Under Maintenance"
                  value={data.roomsSummary.maintenanceRooms}
                  subtitle={`${data.roomsSummary.outOfServiceRooms} out of service`}
                  icon={Wrench}
                  tone="rose"
                  to={canRooms ? '/dashboard/rooms?status=MAINTENANCE' : undefined}
                />
              </div>
            </section>
          )}

          {/* 2. Today's Operations + Occupancy Rate Card */}
          {(data.operationsSummary || data.occupancy) && (
            <section className="grid grid-cols-1 gap-4 xl:grid-cols-3">
              {data.operationsSummary && (
                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs xl:col-span-2">
                  <div className="mb-4 flex items-center justify-between">
                    <div>
                      <h2 className="text-sm font-semibold text-slate-900">
                        Daily Front-Desk Operations ({data.operationsSummary.date})
                      </h2>
                      <p className="text-xs text-slate-500">
                        Arrivals, departures, actual check-ins/check-outs, and pending bookings
                      </p>
                    </div>
                    {canReservations && (
                      <Link
                        to="/dashboard/operations"
                        className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 hover:text-amber-800"
                      >
                        Operations List <ArrowUpRight className="h-3.5 w-3.5" />
                      </Link>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                    <KpiCard
                      title="Today's Arrivals"
                      value={data.operationsSummary.arrivalsToday}
                      icon={DoorOpen}
                      tone="sky"
                      to={canReservations ? '/dashboard/operations?filter=arrivals' : undefined}
                    />
                    <KpiCard
                      title="Today's Departures"
                      value={data.operationsSummary.departuresToday}
                      icon={DoorClosed}
                      tone="indigo"
                      to={canReservations ? '/dashboard/operations?filter=departures' : undefined}
                    />
                    <KpiCard
                      title="Check-ins"
                      value={data.operationsSummary.checkInsToday}
                      icon={LogIn}
                      tone="emerald"
                      to={canReservations ? '/dashboard/operations?filter=check_ins' : undefined}
                    />
                    <KpiCard
                      title="Check-outs"
                      value={data.operationsSummary.checkOutsToday}
                      icon={LogOut}
                      tone="slate"
                      to={canReservations ? '/dashboard/operations?filter=check_outs' : undefined}
                    />
                    <KpiCard
                      title="Pending Bookings"
                      value={data.operationsSummary.pendingReservations}
                      icon={Clock}
                      tone="amber"
                      to={canReservations ? '/dashboard/operations?filter=pending' : undefined}
                    />
                  </div>
                </div>
              )}

              {data.occupancy && (
                <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-gradient-to-br from-slate-900 via-slate-900 to-slate-800 p-5 text-white shadow-sm animate-fade-up">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-medium uppercase tracking-wider text-amber-400">
                        Occupancy Rate ({data.period.preset})
                      </p>
                      <p className="mt-2 text-4xl font-bold">{data.occupancy.occupancyRate}%</p>
                    </div>
                    <span className="rounded-lg bg-amber-500/20 p-2.5 text-amber-400">
                      <Percent className="h-5 w-5" />
                    </span>
                  </div>

                  <div className="mt-3">
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-amber-500 to-emerald-400 transition-all duration-700 ease-out"
                        style={{ width: `${Math.min(Math.max(data.occupancy.occupancyRate, 0), 100)}%` }}
                      />
                    </div>
                  </div>

                  <div className="mt-4 space-y-2 border-t border-slate-800 pt-3 text-xs text-slate-300">
                    <div className="flex justify-between">
                      <span>Room-Nights Occupied / Available</span>
                      <span className="font-semibold text-white">
                        {data.occupancy.occupiedRoomNights} / {data.occupancy.totalActiveRoomNights}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>Live Snapshot Today</span>
                      <span className="font-semibold text-emerald-400">
                        {data.occupancy.liveOccupancyRate}% ({data.occupancy.currentlyOccupiedRooms}/
                        {data.occupancy.totalActiveRooms} rooms)
                      </span>
                    </div>
                    <p className="flex items-start gap-1.5 rounded-lg bg-slate-800/80 p-2 text-[11px] text-slate-300">
                      <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-400" />
                      <span>{data.occupancy.formula}</span>
                    </p>
                  </div>
                </div>
              )}
            </section>
          )}

          {/* 3. Revenue Summaries (Daily, Weekly, Monthly, Annual) */}
          {data.revenue && (
            <section aria-labelledby="revenue-heading" className="space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h2 id="revenue-heading" className="text-sm font-semibold text-slate-900">
                    Revenue Summaries ({data.currency})
                  </h2>
                  <p className="text-xs text-slate-500">
                    Filtered window total:{' '}
                    <strong className="text-slate-800">
                      {formatCurrency(data.revenue.summaries.filtered.amount, data.currency)}
                    </strong>{' '}
                    ({data.revenue.summaries.filtered.count} settled payments)
                  </p>
                </div>
                {canRevenue && (
                  <Link
                    to="/dashboard/revenue"
                    className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 hover:text-amber-800"
                  >
                    Revenue Breakdown <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                )}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <KpiCard
                  title="Daily Revenue"
                  value={formatCurrency(data.revenue.summaries.daily.amount, data.currency)}
                  subtitle={`${data.revenue.summaries.daily.count} payments on ${data.revenue.summaries.daily.endDate}`}
                  icon={TrendingUp}
                  tone="emerald"
                  to={canRevenue ? '/dashboard/revenue' : undefined}
                />
                <KpiCard
                  title="Weekly Revenue (7d)"
                  value={formatCurrency(data.revenue.summaries.weekly.amount, data.currency)}
                  subtitle={`${data.revenue.summaries.weekly.startDate} – ${data.revenue.summaries.weekly.endDate}`}
                  icon={TrendingUp}
                  tone="sky"
                  to={canRevenue ? '/dashboard/revenue' : undefined}
                />
                <KpiCard
                  title="Monthly Revenue (MTD)"
                  value={formatCurrency(data.revenue.summaries.monthly.amount, data.currency)}
                  subtitle={`${data.revenue.summaries.monthly.count} settled receipts`}
                  icon={CreditCard}
                  tone="amber"
                  to={canRevenue ? '/dashboard/revenue' : undefined}
                />
                <KpiCard
                  title="Annual Revenue (YTD)"
                  value={formatCurrency(data.revenue.summaries.annual.amount, data.currency)}
                  subtitle={`${data.revenue.summaries.annual.count} settled receipts`}
                  icon={CreditCard}
                  tone="indigo"
                  to={canRevenue ? '/dashboard/revenue' : undefined}
                />
              </div>
            </section>
          )}

          {/* 4. Charts: Revenue Trend, Occupancy Trend, Revenue by Department */}
          {(data.revenue || data.occupancy) && (
            <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {data.revenue && (
                <RevenueTrendChart
                  data={data.revenue.trend}
                  currency={data.currency}
                  canOpenDetail={canRevenue}
                />
              )}
              {data.occupancy && (
                <OccupancyTrendChart
                  data={data.occupancy.trend}
                  formula={data.occupancy.formula}
                  canOpenDetail={canRooms}
                />
              )}
              {data.revenue && (
                <div className="lg:col-span-2">
                  <RevenueByDepartmentChart
                    data={data.revenue.byDepartment}
                    currency={data.currency}
                    canOpenPayments={canPayments || canRevenue}
                  />
                </div>
              )}
            </section>
          )}

          {/* 5. Recent Bookings & Recent Payments */}
          {(data.recentBookings || data.recentPayments) && (
            <section className="grid grid-cols-1 gap-4 xl:grid-cols-2">
              {data.recentBookings && (
                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                  <div className="mb-4 flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-slate-900">Recent Bookings</h2>
                    <Link
                      to="/dashboard/operations"
                      className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 hover:text-amber-800"
                    >
                      View all <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                  {data.recentBookings.length === 0 ? (
                    <EmptyState title="No bookings yet" description="New reservations will appear here." />
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-slate-200 text-slate-500">
                            <th className="pb-2 font-medium">Ref</th>
                            <th className="pb-2 font-medium">Guest</th>
                            <th className="pb-2 font-medium">Room</th>
                            <th className="pb-2 font-medium">Dates</th>
                            <th className="pb-2 font-medium">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {data.recentBookings.map((b) => (
                            <tr key={b.id} className="hover:bg-slate-50">
                              <td className="py-2.5 font-mono font-semibold text-slate-800">
                                {b.bookingReference}
                              </td>
                              <td className="py-2.5 text-slate-700">
                                {b.guest.fullName}
                                {b.guest.vipStatus && (
                                  <span className="ml-1.5 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                                    VIP
                                  </span>
                                )}
                              </td>
                              <td className="py-2.5 text-slate-600">
                                {b.room ? `#${b.room.roomNumber}` : b.roomCategory.code}
                              </td>
                              <td className="py-2.5 text-slate-500">
                                {formatShortDate(b.checkInDate)}
                              </td>
                              <td className="py-2.5">
                                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                                  {b.status}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {data.recentPayments && (
                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                  <div className="mb-4 flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-slate-900">Recent Payments</h2>
                    <Link
                      to="/dashboard/payments"
                      className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 hover:text-amber-800"
                    >
                      Ledger <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                  {data.recentPayments.length === 0 ? (
                    <EmptyState title="No payments yet" description="Settled receipts will appear here." />
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-slate-200 text-slate-500">
                            <th className="pb-2 font-medium">Receipt</th>
                            <th className="pb-2 font-medium">Guest</th>
                            <th className="pb-2 font-medium">Dept</th>
                            <th className="pb-2 font-medium">Method</th>
                            <th className="pb-2 text-right font-medium">Amount</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {data.recentPayments.map((p) => (
                            <tr key={p.id} className="hover:bg-slate-50">
                              <td className="py-2.5 font-mono font-semibold text-slate-800">
                                {p.receiptNumber}
                              </td>
                              <td className="py-2.5 text-slate-700">
                                {p.guest?.fullName ?? 'Walk-in Guest'}
                              </td>
                              <td className="py-2.5 text-slate-600">{p.department}</td>
                              <td className="py-2.5 text-slate-500">{p.method}</td>
                              <td className="py-2.5 text-right font-semibold text-emerald-700">
                                {formatCurrency(p.amount, p.currency)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </section>
          )}

          {/* 6. Guest Activities & Operational Alerts */}
          {(data.guestActivities || data.operationalAlerts) && (
            <section className="grid grid-cols-1 gap-4 xl:grid-cols-2">
              {data.guestActivities && (
                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                  <div className="mb-4 flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-slate-900">Recent Guest Activities</h2>
                    {canActivities && (
                      <Link
                        to="/dashboard/activities"
                        className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 hover:text-amber-800"
                      >
                        Full Log <ArrowUpRight className="h-3.5 w-3.5" />
                      </Link>
                    )}
                  </div>
                  {data.guestActivities.length === 0 ? (
                    <EmptyState
                      title="No guest activities"
                      description="Check-ins, service requests, and payments will log here."
                    />
                  ) : (
                    <ul className="space-y-3">
                      {data.guestActivities.map((act) => (
                        <li
                          key={act.id}
                          className="flex items-start justify-between gap-3 rounded-lg border border-slate-100 bg-slate-50/70 p-3"
                        >
                          <div>
                            <p className="text-xs font-semibold text-slate-900">{act.title}</p>
                            <p className="mt-0.5 text-xs text-slate-600">{act.description}</p>
                          </div>
                          <span className="shrink-0 text-[11px] text-slate-400">
                            {formatDateTime(act.occurredAt)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              {data.operationalAlerts && (
                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                  <div className="mb-4 flex items-center justify-between">
                    <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                      <Bell className="h-4 w-4 text-amber-600" />
                      Operational Alerts
                    </h2>
                    {canAlerts && (
                      <Link
                        to="/dashboard/alerts"
                        className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 hover:text-amber-800"
                      >
                        Manage Alerts <ArrowUpRight className="h-3.5 w-3.5" />
                      </Link>
                    )}
                  </div>
                  {data.operationalAlerts.length === 0 ? (
                    <EmptyState
                      title="All clear"
                      description="No open or acknowledged operational alerts right now."
                    />
                  ) : (
                    <ul className="space-y-3">
                      {data.operationalAlerts.map((alert) => {
                        const badgeClass =
                          alert.severity === 'CRITICAL'
                            ? 'bg-rose-100 text-rose-800'
                            : alert.severity === 'WARNING'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-sky-100 text-sky-800';
                        return (
                          <li
                            key={alert.id}
                            className="rounded-lg border border-slate-200 p-3"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <AlertCircle className="h-4 w-4 text-amber-600" />
                                <span className="text-xs font-semibold text-slate-900">
                                  {alert.title}
                                </span>
                              </div>
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${badgeClass}`}
                              >
                                {alert.severity} · {alert.status}
                              </span>
                            </div>
                            <p className="mt-1 text-xs text-slate-600">{alert.message}</p>
                            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                              {alert.targetRoute ? (
                                <Link
                                  to={alert.targetRoute}
                                  className="text-xs font-medium text-amber-700 hover:underline"
                                >
                                  Inspect affected records →
                                </Link>
                              ) : (
                                <span />
                              )}
                              {canManageAlerts && (
                                <div className="flex items-center gap-2">
                                  {alert.status === 'OPEN' && (
                                    <button
                                      type="button"
                                      disabled={updatingAlertId === alert.id}
                                      onClick={() => void handleAlertAction(alert.id, 'ACKNOWLEDGED')}
                                      className="rounded border border-slate-300 px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                                    >
                                      Acknowledge
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    disabled={updatingAlertId === alert.id}
                                    onClick={() => void handleAlertAction(alert.id, 'RESOLVED')}
                                    className="inline-flex items-center gap-1 rounded bg-emerald-600 px-2 py-1 text-[11px] font-medium text-white hover:bg-emerald-700"
                                  >
                                    <CheckCircle2 className="h-3 w-3" />
                                    Resolve
                                  </button>
                                </div>
                              )}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
}
