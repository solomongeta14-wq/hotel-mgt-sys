import { useState, type FormEvent } from 'react';
import { Hotel, Lock, Mail, ShieldAlert } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { ApiError } from '../api/client';
import { useAuth } from '../context/AuthContext';

const DEMO_ACCOUNTS = [
  {
    label: 'General Manager',
    email: 'manager@grandhorizon.et',
    roleHint: 'Full KPIs, Revenue, Rooms, Alerts',
  },
  {
    label: 'Front Desk Receptionist',
    email: 'reception@grandhorizon.et',
    roleHint: 'Rooms, Arrivals, Bookings, Activities',
  },
  {
    label: 'Hotel Accountant',
    email: 'accountant@grandhorizon.et',
    roleHint: 'Revenue Analytics & Payments only',
  },
  {
    label: 'Housekeeping Supervisor',
    email: 'housekeeping@grandhorizon.et',
    roleHint: 'Room Status & Housekeeping Alerts only',
  },
];

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('manager@grandhorizon.et');
  const [password, setPassword] = useState('HotelPass123!');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(email, password);
      navigate('/', { replace: true });
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Unable to reach authentication server');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-950 px-4 py-10">
      <div className="grid w-full max-w-4xl overflow-hidden rounded-2xl border border-slate-800 bg-white shadow-2xl lg:grid-cols-2">
        <div className="flex flex-col justify-between bg-slate-900 p-8 text-slate-100">
          <div>
            <div className="inline-flex items-center gap-2.5 rounded-full bg-amber-500/15 px-3 py-1 text-xs font-semibold text-amber-400">
              <Hotel className="h-4 w-4" />
              Grand Horizon Hotel
            </div>
            <h1 className="mt-5 text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Hotel Management System
            </h1>
            <p className="mt-2 text-sm text-slate-400">
              Role-secured staff portal for real-time room inventory, occupancy analytics, daily
              operations, and departmental revenue tracking.
            </p>
          </div>

          <div className="mt-8 space-y-2.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Demo Staff Accounts (Password: HotelPass123!)
            </p>
            <div className="space-y-2">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  onClick={() => {
                    setEmail(acc.email);
                    setPassword('HotelPass123!');
                  }}
                  className="flex w-full items-center justify-between rounded-lg border border-slate-800 bg-slate-800/60 px-3 py-2 text-left text-xs transition hover:border-amber-500/50 hover:bg-slate-800"
                >
                  <div>
                    <p className="font-semibold text-white">{acc.label}</p>
                    <p className="text-[11px] text-slate-400">{acc.roleHint}</p>
                  </div>
                  <span className="text-[11px] font-medium text-amber-400">Select</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="p-8 sm:p-10">
          <h2 className="text-xl font-bold text-slate-900">Sign in to Staff Portal</h2>
          <p className="mt-1 text-sm text-slate-500">
            Enter your credentials to access authorized hotel operations.
          </p>

          {error && (
            <div
              role="alert"
              className="mt-4 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-800"
            >
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={(e) => void handleSubmit(e)} className="mt-6 space-y-4">
            <div>
              <label htmlFor="email" className="block text-xs font-semibold text-slate-700">
                Work Email
              </label>
              <div className="relative mt-1">
                <Mail className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  id="email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                  placeholder="staff@grandhorizon.et"
                />
              </div>
            </div>

            <div>
              <label htmlFor="password" className="block text-xs font-semibold text-slate-700">
                Password
              </label>
              <div className="relative mt-1">
                <Lock className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  id="password"
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? 'Signing in...' : 'Sign In'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
