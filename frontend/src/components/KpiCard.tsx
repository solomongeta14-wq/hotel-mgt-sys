import type { LucideIcon } from 'lucide-react';
import { ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAnimatedNumber } from '../hooks/useAnimatedNumber';

export interface KpiCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: LucideIcon;
  tone?: 'slate' | 'emerald' | 'sky' | 'amber' | 'rose' | 'indigo';
  to?: string;
}

const TONE_MAP: Record<NonNullable<KpiCardProps['tone']>, string> = {
  slate: 'bg-slate-100 text-slate-700',
  emerald: 'bg-emerald-100 text-emerald-700',
  sky: 'bg-sky-100 text-sky-700',
  amber: 'bg-amber-100 text-amber-700',
  rose: 'bg-rose-100 text-rose-700',
  indigo: 'bg-indigo-100 text-indigo-700',
};

function AnimatedNumericValue({ value }: { value: number }) {
  const animated = useAnimatedNumber(value);
  return <>{Math.round(animated).toLocaleString('en-US')}</>;
}

export function KpiCard({
  title,
  value,
  subtitle,
  icon: Icon,
  tone = 'slate',
  to,
}: KpiCardProps) {
  const cardBody = (
    <div
      className={`group flex h-full flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-xs animate-fade-up ${
        to ? 'card-interactive hover:border-amber-400 hover:shadow-md' : ''
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-medium text-slate-500">{title}</span>
        <span className={`rounded-lg p-2 transition-transform duration-300 group-hover:scale-110 ${TONE_MAP[tone]}`}>
          <Icon className="h-4 w-4" />
        </span>
      </div>
      <div className="mt-3">
        <div className="flex items-baseline justify-between gap-2">
          <p className="text-2xl font-bold tracking-tight text-slate-900">
            {typeof value === 'number' ? <AnimatedNumericValue value={value} /> : value}
          </p>
          {to && (
            <ArrowUpRight className="h-4 w-4 text-slate-400 transition duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-amber-600" />
          )}
        </div>
        {subtitle && <p className="mt-1 text-xs text-slate-500">{subtitle}</p>}
      </div>
    </div>
  );

  if (to) {
    return (
      <Link to={to} className="block h-full rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500">
        {cardBody}
      </Link>
    );
  }

  return cardBody;
}
