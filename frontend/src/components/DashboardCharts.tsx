import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowUpRight } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import type {
  OccupancyTrendPoint,
  RevenueByDepartmentItem,
  RevenueTrendPoint,
} from '../types/dashboard';
import { formatCurrency } from '../utils/format';
import { EmptyState } from './StateViews';

const DEPT_COLORS = ['#0f172a', '#d97706', '#0284c7', '#059669', '#6366f1'];

export function RevenueTrendChart({
  data,
  currency,
  canOpenDetail,
}: {
  data: RevenueTrendPoint[];
  currency: string;
  canOpenDetail: boolean;
}) {
  const hasAnyAmount = data.some((d) => d.amount > 0);

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="mb-4 flex items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">Revenue Trend</h2>
          <p className="text-xs text-slate-500">Settled payments across selected date filter</p>
        </div>
        {canOpenDetail && (
          <Link
            to="/dashboard/revenue"
            className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 hover:text-amber-800"
          >
            Details <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        )}
      </div>

      {data.length === 0 || !hasAnyAmount ? (
        <EmptyState
          title="No revenue recorded"
          description="No paid transactions match the selected reporting date range."
        />
      ) : (
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 8, right: 12, left: 4, bottom: 0 }}>
              <defs>
                <linearGradient id="revGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#d97706" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#d97706" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} />
              <YAxis tick={{ fontSize: 11, fill: '#64748b' }} width={64} />
              <Tooltip
                formatter={(value: number) => [formatCurrency(value, currency), 'Revenue']}
                contentStyle={{
                  borderRadius: '8px',
                  borderColor: '#e2e8f0',
                  fontSize: '12px',
                }}
              />
              <Area
                type="monotone"
                dataKey="amount"
                stroke="#d97706"
                strokeWidth={2}
                fill="url(#revGradient)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}

export function OccupancyTrendChart({
  data,
  formula,
  canOpenDetail,
}: {
  data: OccupancyTrendPoint[];
  formula: string;
  canOpenDetail: boolean;
}) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="mb-4 flex items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">Occupancy Rate Trend</h2>
          <p className="text-xs text-slate-500" title={formula}>
            {formula}
          </p>
        </div>
        {canOpenDetail && (
          <Link
            to="/dashboard/rooms"
            className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 hover:text-amber-800"
          >
            Rooms <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        )}
      </div>

      {data.length === 0 ? (
        <EmptyState
          title="No occupancy points"
          description="No active rooms or occupancy records found for this period."
        />
      ) : (
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} />
              <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 11, fill: '#64748b' }} width={44} />
              <Tooltip
                formatter={(value: number) => [`${value}%`, 'Occupancy Rate']}
                contentStyle={{
                  borderRadius: '8px',
                  borderColor: '#e2e8f0',
                  fontSize: '12px',
                }}
              />
              <Line
                type="monotone"
                dataKey="occupancyRate"
                stroke="#0284c7"
                strokeWidth={2.5}
                dot={{ r: 2.5, fill: '#0284c7' }}
                activeDot={{ r: 5 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}

export function RevenueByDepartmentChart({
  data,
  currency,
  canOpenPayments,
}: {
  data: RevenueByDepartmentItem[];
  currency: string;
  canOpenPayments: boolean;
}) {
  const navigate = useNavigate();
  const hasAnyAmount = data.some((d) => d.amount > 0);

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="mb-4 flex items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">Revenue by Department</h2>
          <p className="text-xs text-slate-500">
            Click a department bar to inspect its settled transactions
          </p>
        </div>
        {canOpenPayments && (
          <Link
            to="/dashboard/payments"
            className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 hover:text-amber-800"
          >
            All Payments <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        )}
      </div>

      {!hasAnyAmount ? (
        <EmptyState
          title="No departmental revenue"
          description="No department settlements recorded in the selected date window."
        />
      ) : (
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 8, right: 12, left: 4, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="department" tick={{ fontSize: 11, fill: '#64748b' }} />
              <YAxis tick={{ fontSize: 11, fill: '#64748b' }} width={64} />
              <Tooltip
                formatter={(value: number) => [formatCurrency(value, currency), 'Revenue']}
                contentStyle={{
                  borderRadius: '8px',
                  borderColor: '#e2e8f0',
                  fontSize: '12px',
                }}
              />
              <Bar
                dataKey="amount"
                radius={[6, 6, 0, 0]}
                className={canOpenPayments ? 'cursor-pointer' : ''}
                onClick={(entry) => {
                  if (canOpenPayments && entry?.department) {
                    navigate(`/dashboard/payments?department=${entry.department}`);
                  }
                }}
              >
                {data.map((item, idx) => (
                  <Cell key={item.department} fill={DEPT_COLORS[idx % DEPT_COLORS.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
