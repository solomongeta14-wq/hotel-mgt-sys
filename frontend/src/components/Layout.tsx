import { useState } from 'react';
import {
  Activity,
  BarChart3,
  BedDouble,
  Bell,
  CalendarCheck,
  CreditCard,
  Hotel,
  LayoutDashboard,
  Layers,
  LogOut,
  Menu,
  ShieldCheck,
  X,
} from 'lucide-react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

interface NavItem {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
  permission?: string;
  end?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Main Dashboard', icon: LayoutDashboard, end: true },
  { to: '/dashboard/rooms', label: 'Room Management', icon: BedDouble, permission: 'dashboard:rooms:view' },
  { to: '/dashboard/categories', label: 'Categories & Pricing', icon: Layers, permission: 'category:view' },
  {
    to: '/dashboard/operations',
    label: 'Daily Operations',
    icon: CalendarCheck,
    permission: 'dashboard:reservations:view',
  },
  {
    to: '/dashboard/revenue',
    label: 'Revenue Analytics',
    icon: BarChart3,
    permission: 'dashboard:revenue:view',
  },
  {
    to: '/dashboard/payments',
    label: 'Payments Ledger',
    icon: CreditCard,
    permission: 'dashboard:payments:view',
  },
  {
    to: '/dashboard/activities',
    label: 'Guest Activities',
    icon: Activity,
    permission: 'dashboard:activities:view',
  },
  {
    to: '/dashboard/alerts',
    label: 'Operational Alerts',
    icon: Bell,
    permission: 'dashboard:alerts:view',
  },
];

export function Layout() {
  const { user, logout, hasPermission } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const visibleNav = NAV_ITEMS.filter(
    (item) => !item.permission || hasPermission(item.permission),
  );

  const navContent = (
    <div className="flex h-full flex-col bg-slate-900 text-slate-100">
      <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
        <Link to="/" className="flex items-center gap-2.5" onClick={() => setSidebarOpen(false)}>
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-500 text-slate-950">
            <Hotel className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-bold tracking-tight text-white">Grand Horizon</p>
            <p className="text-[11px] text-slate-400">Hotel Management</p>
          </div>
        </Link>
        <button
          type="button"
          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close navigation"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Primary Navigation">
        {visibleNav.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                  isActive
                    ? 'bg-amber-500/15 text-amber-400'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      {user && (
        <div className="border-t border-slate-800 p-4">
          <div className="rounded-lg bg-slate-800/80 p-3">
            <div className="flex items-center gap-2 text-xs font-medium text-amber-400">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
              <span>{user.roleName}</span>
            </div>
            <p className="mt-1 truncate text-sm font-semibold text-white">{user.fullName}</p>
            <p className="truncate text-xs text-slate-400">{user.email}</p>
          </div>
          <button
            type="button"
            onClick={() => void logout()}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-xs font-medium text-slate-200 transition hover:bg-slate-800"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      )}
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 lg:block">{navContent}</aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-64 max-w-[80vw]">{navContent}</aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur-xs sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              className="rounded-lg border border-slate-200 p-2 text-slate-700 hover:bg-slate-100 lg:hidden"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-semibold text-slate-900 sm:text-lg">
                  Hotel Operations Control Center
                </h1>
                <span className="hidden items-center gap-1.5 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 sm:inline-flex">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Live
                </span>
              </div>
              <p className="hidden text-xs text-slate-500 sm:block">
                Real-time hotel performance, room inventory, occupancy, revenue, and alerts
              </p>
            </div>
          </div>

          {user && (
            <div className="flex items-center gap-2">
              <span className="hidden rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700 sm:inline-block">
                {user.roleName}
              </span>
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-amber-500 text-xs font-bold text-slate-950">
                {user.fullName
                  .split(' ')
                  .map((p) => p[0])
                  .slice(0, 2)
                  .join('')}
              </span>
            </div>
          )}
        </header>

        <main className="flex-1 p-4 sm:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
