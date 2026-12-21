const STATUS_STYLE: Record<
  string,
  { bg: string; text: string; dot: string; pulse?: boolean; label: string }
> = {
  AVAILABLE: {
    bg: 'bg-emerald-50 border-emerald-200',
    text: 'text-emerald-800',
    dot: 'bg-emerald-500',
    label: 'Available',
  },
  OCCUPIED: {
    bg: 'bg-sky-50 border-sky-200',
    text: 'text-sky-800',
    dot: 'bg-sky-500',
    pulse: true,
    label: 'Occupied',
  },
  RESERVED: {
    bg: 'bg-indigo-50 border-indigo-200',
    text: 'text-indigo-800',
    dot: 'bg-indigo-500',
    label: 'Reserved',
  },
  DIRTY: {
    bg: 'bg-amber-50 border-amber-200',
    text: 'text-amber-800',
    dot: 'bg-amber-500',
    label: 'Dirty',
  },
  CLEANING: {
    bg: 'bg-yellow-50 border-yellow-200',
    text: 'text-yellow-800',
    dot: 'bg-yellow-500',
    pulse: true,
    label: 'Cleaning',
  },
  MAINTENANCE: {
    bg: 'bg-orange-50 border-orange-200',
    text: 'text-orange-800',
    dot: 'bg-orange-500',
    label: 'Maintenance',
  },
  OUT_OF_SERVICE: {
    bg: 'bg-rose-50 border-rose-200',
    text: 'text-rose-800',
    dot: 'bg-rose-500',
    pulse: true,
    label: 'Out of Service',
  },
};

export function RoomStatusBadge({ status }: { status: string }) {
  const cfg = STATUS_STYLE[status] ?? {
    bg: 'bg-slate-100 border-slate-200',
    text: 'text-slate-700',
    dot: 'bg-slate-500',
    label: status,
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition-all ${cfg.bg} ${cfg.text}`}
    >
      <span className="relative flex h-2 w-2">
        {cfg.pulse && (
          <span
            className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-75 ${cfg.dot}`}
          />
        )}
        <span className={`relative inline-flex h-2 w-2 rounded-full ${cfg.dot}`} />
      </span>
      {cfg.label}
    </span>
  );
}
