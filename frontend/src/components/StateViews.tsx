import { AlertTriangle, Database, Inbox, RefreshCw } from 'lucide-react';
import type { DataSourceInfo } from '../types/dashboard';

export function LoadingState({ label = 'Loading live hotel data...' }: { label?: string }) {
  return (
    <div
      className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-white p-10 text-center shadow-xs"
      role="status"
      aria-live="polite"
    >
      <div className="h-9 w-9 animate-spin rounded-full border-3 border-slate-200 border-t-amber-600" />
      <p className="mt-3 text-sm font-medium text-slate-600">{label}</p>
    </div>
  );
}

export function DashboardSkeleton() {
  return (
    <div className="space-y-6 animate-pulse" role="status" aria-label="Loading dashboard">
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
        {Array.from({ length: 6 }).map((_, idx) => (
          <div key={idx} className="h-28 rounded-xl border border-slate-200 bg-white p-4">
            <div className="h-3 w-20 rounded bg-slate-200" />
            <div className="mt-4 h-7 w-14 rounded bg-slate-200" />
            <div className="mt-3 h-2.5 w-24 rounded bg-slate-100" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="h-72 rounded-xl border border-slate-200 bg-white p-5" />
        <div className="h-72 rounded-xl border border-slate-200 bg-white p-5" />
      </div>
    </div>
  );
}

export function EmptyState({
  title = 'No data available',
  description = 'No matching records were found for the selected reporting period.',
}: {
  title?: string;
  description?: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-6 py-10 text-center">
      <Inbox className="h-8 w-8 text-slate-400" />
      <h3 className="mt-3 text-sm font-semibold text-slate-800">{title}</h3>
      <p className="mt-1 max-w-sm text-xs text-slate-500">{description}</p>
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      className="flex flex-col items-center justify-center rounded-xl border border-rose-200 bg-rose-50/80 px-6 py-8 text-center"
      role="alert"
    >
      <AlertTriangle className="h-8 w-8 text-rose-600" />
      <h3 className="mt-2 text-sm font-semibold text-rose-900">Unable to load data</h3>
      <p className="mt-1 max-w-md text-xs text-rose-700">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3.5 py-2 text-xs font-medium text-white transition hover:bg-rose-700"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Retry
        </button>
      )}
    </div>
  );
}

export function DataSourceBadge({ info }: { info: DataSourceInfo }) {
  const styles: Record<DataSourceInfo['mode'], string> = {
    seeded: 'border-amber-300 bg-amber-50 text-amber-900',
    mixed: 'border-sky-300 bg-sky-50 text-sky-900',
    live: 'border-emerald-300 bg-emerald-50 text-emerald-900',
    empty: 'border-slate-300 bg-slate-100 text-slate-700',
  };

  return (
    <div
      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium ${styles[info.mode]}`}
      data-testid="data-source-badge"
    >
      <Database className="h-3.5 w-3.5 shrink-0" />
      <span>{info.label}</span>
      {info.hasSeededData && (
        <span className="rounded-full bg-white/80 px-1.5 py-0.5 text-[10px] font-semibold">
          {info.seededCount} seeded / {info.liveCount} live
        </span>
      )}
    </div>
  );
}
