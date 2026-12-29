import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  BadgePercent,
  Calculator,
  CalendarRange,
  CheckCircle2,
  Clock,
  Layers,
  Plus,
  ShieldCheck,
  Tag,
  X,
  XCircle,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { ApiError, api } from '../api/client';
import { EmptyState, ErrorState, LoadingState } from '../components/StateViews';
import { useAuth } from '../context/AuthContext';
import type {
  AvailabilityQuoteItem,
  PromotionItem,
  RateChangeHistoryItem,
  RateRuleItem,
  RoomCategoryItem,
} from '../types/dashboard';
import { formatCurrency, formatDateTime, formatShortDate } from '../utils/format';

type TabKey = 'categories' | 'rules' | 'promotions' | 'approvals' | 'simulator';

export function CategoriesPricingPage() {
  const { hasPermission } = useAuth();
  const canManage = hasPermission('category:manage');
  const canApprove = hasPermission('pricing:approve');

  const [tab, setTab] = useState<TabKey>('categories');
  const [categories, setCategories] = useState<RoomCategoryItem[]>([]);
  const [rules, setRules] = useState<RateRuleItem[]>([]);
  const [promotions, setPromotions] = useState<PromotionItem[]>([]);
  const [rateChanges, setRateChanges] = useState<RateChangeHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);

  // Availability & Pricing Simulator state
  const todayIso = new Date().toISOString().slice(0, 10);
  const plus3Iso = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10);
  const [checkInDate, setCheckInDate] = useState(todayIso);
  const [checkOutDate, setCheckOutDate] = useState(plus3Iso);
  const [adults, setAdults] = useState(2);
  const [children, setChildren] = useState(0);
  const [extraBeds, setExtraBeds] = useState(0);
  const [promoCode, setPromoCode] = useState('HORIZON15');
  const [quotes, setQuotes] = useState<AvailabilityQuoteItem[]>([]);
  const [quoteLoading, setQuoteLoading] = useState(false);

  // Modals
  const [rateModalCategory, setRateModalCategory] = useState<RoomCategoryItem | null>(null);
  const [newBaseRate, setNewBaseRate] = useState('');
  const [newWeeklyRate, setNewWeeklyRate] = useState('');
  const [newMonthlyRate, setNewMonthlyRate] = useState('');
  const [rateReason, setRateReason] = useState('');
  const [applyNow, setApplyNow] = useState(true);

  const [showCreateCategory, setShowCreateCategory] = useState(false);
  const [catCode, setCatCode] = useState('');
  const [catType, setCatType] = useState('TWIN');
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [catBaseRate, setCatBaseRate] = useState('4500');
  const [catMaxAdults, setCatMaxAdults] = useState('2');
  const [catMaxChildren, setCatMaxChildren] = useState('1');
  const [catBedType, setCatBedType] = useState('2 Twin Beds');
  const [catPolicy, setCatPolicy] = useState('Free cancellation up to 24 hours before check-in');

  const [showCreateRule, setShowCreateRule] = useState(false);
  const [ruleCategoryId, setRuleCategoryId] = useState('');
  const [ruleName, setRuleName] = useState('');
  const [ruleType, setRuleType] = useState<'SEASONAL' | 'WEEKEND' | 'HOLIDAY' | 'DATE_SPECIFIC'>('SEASONAL');
  const [ruleAdjType, setRuleAdjType] = useState<'PERCENT' | 'FIXED' | 'OVERRIDE'>('PERCENT');
  const [ruleAdjValue, setRuleAdjValue] = useState('15');
  const [ruleStart, setRuleStart] = useState(todayIso);
  const [ruleEnd, setRuleEnd] = useState(plus3Iso);

  const [showCreatePromo, setShowCreatePromo] = useState(false);
  const [pCode, setPCode] = useState('');
  const [pName, setPName] = useState('');
  const [pDiscountType, setPDiscountType] = useState<'PERCENT' | 'FIXED'>('PERCENT');
  const [pValue, setPValue] = useState('10');
  const [pMinNights, setPMinNights] = useState('2');
  const [pValidFrom, setPValidFrom] = useState(todayIso);
  const [pValidTo, setPValidTo] = useState(
    new Date(Date.now() + 60 * 86400000).toISOString().slice(0, 10),
  );

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [cats, ruleList, promoList, changes] = await Promise.all([
        api.listCategories(),
        api.listRateRules(),
        api.listPromotions(),
        api.listRateChanges(),
      ]);
      setCategories(cats);
      setRules(ruleList);
      setPromotions(promoList);
      setRateChanges(changes);
      if (cats.length > 0 && !ruleCategoryId) {
        setRuleCategoryId(cats[0].id);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load categories and pricing');
    } finally {
      setLoading(false);
    }
  }, [ruleCategoryId]);

  const runSimulator = useCallback(async () => {
    setQuoteLoading(true);
    setError(null);
    try {
      const res = await api.getAvailabilityQuotes({
        checkInDate,
        checkOutDate,
        adults,
        children,
        extraBeds,
        promoCode: promoCode.trim() || undefined,
      });
      setQuotes(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to calculate pricing quote');
    } finally {
      setQuoteLoading(false);
    }
  }, [checkInDate, checkOutDate, adults, children, extraBeds, promoCode]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (tab === 'simulator') {
      void runSimulator();
    }
  }, [tab, runSimulator]);

  async function handleProposeRate(e: FormEvent) {
    e.preventDefault();
    if (!rateModalCategory) return;
    try {
      const res = await api.requestRateChange(rateModalCategory.id, {
        newBaseRate: Number(newBaseRate),
        newWeeklyRate: newWeeklyRate ? Number(newWeeklyRate) : null,
        newMonthlyRate: newMonthlyRate ? Number(newMonthlyRate) : null,
        reason: rateReason,
        applyImmediately: applyNow,
      });
      setRateModalCategory(null);
      setBanner(
        res.status === 'APPROVED'
          ? 'Rate change approved and applied immediately.'
          : 'Rate change submitted for General Manager approval.',
      );
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to submit rate change');
    }
  }

  async function handleReview(id: string, decision: 'APPROVED' | 'REJECTED') {
    try {
      await api.reviewRateChange(id, decision);
      setBanner(`Rate change ${decision.toLowerCase()} successfully.`);
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to review rate change');
    }
  }

  async function handleCreateCategory(e: FormEvent) {
    e.preventDefault();
    try {
      await api.createCategory({
        code: catCode,
        categoryType: catType,
        name: catName,
        description: catDesc,
        baseRate: Number(catBaseRate),
        maxAdults: Number(catMaxAdults),
        maxChildren: Number(catMaxChildren),
        bedType: catBedType,
        cancellationPolicy: catPolicy,
        extraBedRate: 900,
        extraGuestRate: 1200,
        childRate: 500,
        taxRatePercent: 15,
        serviceChargePercent: 10,
        depositPercent: 30,
      });
      setShowCreateCategory(false);
      setBanner(`Created room category ${catName}.`);
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to create category');
    }
  }

  async function handleCreateRule(e: FormEvent) {
    e.preventDefault();
    try {
      await api.createRateRule({
        categoryId: ruleCategoryId,
        name: ruleName,
        ruleType,
        adjustmentType: ruleAdjType,
        adjustmentValue: Number(ruleAdjValue),
        startDate: ruleType === 'WEEKEND' ? undefined : ruleStart,
        endDate: ruleType === 'WEEKEND' ? undefined : ruleEnd,
        daysOfWeek: ruleType === 'WEEKEND' ? [5, 6] : [],
        priority: 25,
      });
      setShowCreateRule(false);
      setBanner(`Created pricing rule "${ruleName}".`);
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to create pricing rule');
    }
  }

  async function handleCreatePromo(e: FormEvent) {
    e.preventDefault();
    try {
      await api.createPromotion({
        code: pCode,
        name: pName,
        discountType: pDiscountType,
        discountValue: Number(pValue),
        minNights: Number(pMinNights),
        validFrom: pValidFrom,
        validTo: pValidTo,
      });
      setShowCreatePromo(false);
      setBanner(`Created promotion code ${pCode.toUpperCase()}.`);
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to create promotion');
    }
  }

  return (
    <div className="space-y-5 animate-fade-up">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 hover:text-amber-800"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Main Dashboard
          </Link>
          <h2 className="mt-1 text-xl font-bold tracking-tight text-slate-900">
            Room Categories, Rate Plans &amp; Dynamic Pricing
          </h2>
          <p className="text-xs text-slate-500">
            Configure room types, seasonal/weekend rules, extras, taxes, promotions, and rate
            change approvals
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {canManage && (
            <>
              <button
                type="button"
                onClick={() => setShowCreateCategory(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800"
              >
                <Plus className="h-4 w-4 text-amber-400" /> New Category
              </button>
              <button
                type="button"
                onClick={() => setShowCreateRule(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <CalendarRange className="h-3.5 w-3.5" /> Add Rate Rule
              </button>
              <button
                type="button"
                onClick={() => setShowCreatePromo(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <Tag className="h-3.5 w-3.5" /> Add Promo
              </button>
            </>
          )}
        </div>
      </div>

      {banner && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-900 animate-fade-in">
          {banner}
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-1.5 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xs">
        {[
          { key: 'categories', label: 'Room Categories', icon: Layers },
          { key: 'simulator', label: 'Availability & Price Quote', icon: Calculator },
          { key: 'rules', label: 'Seasonal & Weekend Rules', icon: CalendarRange },
          { key: 'promotions', label: 'Promotions & Discounts', icon: BadgePercent },
          { key: 'approvals', label: 'Rate History & Approvals', icon: ShieldCheck },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key as TabKey)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium transition ${
                active ? 'bg-slate-900 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {item.label}
            </button>
          );
        })}
      </div>

      {loading && <LoadingState label="Loading categories & pricing rules..." />}
      {error && <ErrorState message={error} onRetry={() => void loadAll()} />}

      {/* Tab 1: Categories */}
      {!loading && !error && tab === 'categories' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {categories.map((cat, idx) => (
            <article
              key={cat.id}
              style={{ animationDelay: `${idx * 50}ms` }}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs card-interactive animate-fade-up"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-bold uppercase text-amber-900">
                      {cat.categoryType} · {cat.code}
                    </span>
                    <h3 className="mt-2 text-base font-bold text-slate-900">{cat.name}</h3>
                    <p className="mt-1 text-xs text-slate-500">{cat.description}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-lg font-bold text-slate-900">
                      {formatCurrency(cat.baseRate)}
                    </p>
                    <p className="text-[11px] text-slate-400">per night</p>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-3 text-xs">
                  <div>
                    <span className="text-slate-500">Weekly / Monthly:</span>
                    <p className="font-semibold text-slate-800">
                      {cat.weeklyRate ? formatCurrency(cat.weeklyRate) : '—'} /{' '}
                      {cat.monthlyRate ? formatCurrency(cat.monthlyRate) : '—'}
                    </p>
                  </div>
                  <div>
                    <span className="text-slate-500">Occupancy &amp; Bed:</span>
                    <p className="font-semibold text-slate-800">
                      {cat.maxAdults}A + {cat.maxChildren}C · {cat.bedType}
                    </p>
                  </div>
                  <div>
                    <span className="text-slate-500">Extras (Bed / Guest / Child):</span>
                    <p className="font-semibold text-slate-800">
                      {formatCurrency(cat.extraBedRate)} / {formatCurrency(cat.extraGuestRate)} /{' '}
                      {formatCurrency(cat.childRate)}
                    </p>
                  </div>
                  <div>
                    <span className="text-slate-500">Tax / Service / Deposit:</span>
                    <p className="font-semibold text-slate-800">
                      {cat.taxRatePercent}% / {cat.serviceChargePercent}% / {cat.depositPercent}%
                    </p>
                  </div>
                </div>

                <p className="mt-3 text-[11px] text-slate-600">
                  <strong>Cancellation:</strong> {cat.cancellationPolicy}
                </p>

                <div className="mt-3 flex flex-wrap gap-1">
                  {cat.amenities.map((a, i) => (
                    <span
                      key={i}
                      className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-700"
                    >
                      {a}
                    </span>
                  ))}
                </div>
              </div>

              {canManage && (
                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                  <span className="text-[11px] text-slate-400">
                    {cat._count?.rooms ?? 0} assigned rooms
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setRateModalCategory(cat);
                      setNewBaseRate(String(cat.baseRate));
                      setNewWeeklyRate(cat.weeklyRate ? String(cat.weeklyRate) : '');
                      setNewMonthlyRate(cat.monthlyRate ? String(cat.monthlyRate) : '');
                      setRateReason('');
                      setApplyNow(canApprove);
                    }}
                    className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                  >
                    {canApprove ? 'Adjust / Propose Rate' : 'Propose Rate Change'}
                  </button>
                </div>
              )}
            </article>
          ))}
        </div>
      )}

      {/* Tab 2: Availability & Price Quote Simulator */}
      {!loading && !error && tab === 'simulator' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:grid-cols-3 lg:grid-cols-6">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600">Check-In</label>
              <input
                type="date"
                value={checkInDate}
                onChange={(e) => setCheckInDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600">Check-Out</label>
              <input
                type="date"
                value={checkOutDate}
                onChange={(e) => setCheckOutDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600">Adults</label>
              <input
                type="number"
                min={1}
                max={10}
                value={adults}
                onChange={(e) => setAdults(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600">Children</label>
              <input
                type="number"
                min={0}
                max={10}
                value={children}
                onChange={(e) => setChildren(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600">Extra Beds</label>
              <input
                type="number"
                min={0}
                max={5}
                value={extraBeds}
                onChange={(e) => setExtraBeds(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600">Promo Code</label>
              <div className="mt-1 flex gap-1.5">
                <input
                  type="text"
                  value={promoCode}
                  onChange={(e) => setPromoCode(e.target.value)}
                  placeholder="HORIZON15"
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs uppercase"
                />
                <button
                  type="button"
                  onClick={() => void runSimulator()}
                  className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
                >
                  Quote
                </button>
              </div>
            </div>
          </div>

          {quoteLoading ? (
            <LoadingState label="Calculating live availability and rate quotes..." />
          ) : (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {quotes.map((item) => (
                <div
                  key={item.category.id}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs animate-fade-up"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-base font-bold text-slate-900">{item.category.name}</h3>
                      <p className="text-xs text-slate-500">
                        {item.availableCount} of {item.operationalRoomCount} rooms available ·{' '}
                        {item.quote.nights} nights ({item.quote.pricingPlan})
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-xl font-bold text-emerald-700">
                        {formatCurrency(item.quote.grandTotal)}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Deposit ({item.quote.depositPercent}%):{' '}
                        {formatCurrency(item.quote.depositRequired)}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 space-y-1.5 rounded-xl bg-slate-50 p-3 text-xs">
                    <div className="flex justify-between">
                      <span>Room Subtotal</span>
                      <span className="font-semibold">{formatCurrency(item.quote.roomSubtotal)}</span>
                    </div>
                    {(item.quote.extraGuestCharge > 0 ||
                      item.quote.childCharge > 0 ||
                      item.quote.extraBedCharge > 0) && (
                      <div className="flex justify-between text-slate-600">
                        <span>Extras (Guests / Children / Beds)</span>
                        <span>
                          {formatCurrency(
                            item.quote.extraGuestCharge +
                              item.quote.childCharge +
                              item.quote.extraBedCharge,
                          )}
                        </span>
                      </div>
                    )}
                    {item.quote.discountAmount > 0 && (
                      <div className="flex justify-between text-emerald-700">
                        <span>Promo ({item.quote.appliedPromoCode})</span>
                        <span>-{formatCurrency(item.quote.discountAmount)}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-slate-600">
                      <span>Tax ({item.quote.taxRatePercent}%) + Service ({item.quote.serviceChargePercent}%)</span>
                      <span>
                        {formatCurrency(item.quote.taxAmount + item.quote.serviceChargeAmount)}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 3: Rate Rules */}
      {!loading && !error && tab === 'rules' && (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-xs">
          {rules.length === 0 ? (
            <EmptyState title="No dynamic rate rules" />
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-3 font-semibold">Rule Name</th>
                  <th className="px-4 py-3 font-semibold">Category</th>
                  <th className="px-4 py-3 font-semibold">Type</th>
                  <th className="px-4 py-3 font-semibold">Adjustment</th>
                  <th className="px-4 py-3 font-semibold">Window</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rules.map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 py-3 font-semibold text-slate-900">{r.name}</td>
                    <td className="px-4 py-3 text-slate-700">{r.category.name}</td>
                    <td className="px-4 py-3 text-slate-600">{r.ruleType}</td>
                    <td className="px-4 py-3 font-medium text-amber-800">
                      {r.adjustmentType === 'PERCENT'
                        ? `+${r.adjustmentValue}%`
                        : r.adjustmentType === 'FIXED'
                          ? `+${formatCurrency(r.adjustmentValue)}`
                          : `Override ${formatCurrency(r.adjustmentValue)}`}
                    </td>
                    <td className="px-4 py-3 text-slate-500">
                      {r.ruleType === 'WEEKEND'
                        ? 'Fri & Sat'
                        : r.startDate && r.endDate
                          ? `${formatShortDate(r.startDate)} – ${formatShortDate(r.endDate)}`
                          : '—'}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        disabled={!canManage}
                        onClick={() => void api.toggleRateRule(r.id, !r.isActive).then(loadAll)}
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          r.isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {r.isActive ? 'Active' : 'Paused'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Tab 4: Promotions */}
      {!loading && !error && tab === 'promotions' && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {promotions.map((p) => (
            <div key={p.id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="rounded-lg bg-slate-900 px-2.5 py-1 font-mono text-xs font-bold text-amber-400">
                  {p.code}
                </span>
                <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                  {p.discountType === 'PERCENT' ? `${p.discountValue}% OFF` : formatCurrency(p.discountValue)}
                </span>
              </div>
              <h3 className="mt-3 text-sm font-bold text-slate-900">{p.name}</h3>
              <p className="mt-1 text-xs text-slate-500">
                Applies to: {p.category ? p.category.name : 'All Categories'} · Min {p.minNights} night(s)
              </p>
              <p className="mt-2 text-[11px] text-slate-400">
                Valid: {formatShortDate(p.validFrom)} → {formatShortDate(p.validTo)}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Tab 5: Rate History & Approvals */}
      {!loading && !error && tab === 'approvals' && (
        <div className="space-y-3">
          {rateChanges.map((ch) => (
            <div
              key={ch.id}
              className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:flex-row sm:items-center"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-bold text-slate-900">{ch.category.name}</span>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                      ch.status === 'APPROVED'
                        ? 'bg-emerald-100 text-emerald-800'
                        : ch.status === 'REJECTED'
                          ? 'bg-rose-100 text-rose-800'
                          : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {ch.status === 'PENDING_APPROVAL' && <Clock className="h-3 w-3" />}
                    {ch.status}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-700">
                  Base Rate: <strong>{formatCurrency(ch.previousBaseRate)}</strong> →{' '}
                  <strong className="text-amber-700">{formatCurrency(ch.newBaseRate)}</strong>
                </p>
                <p className="mt-0.5 text-xs text-slate-500">
                  Reason: {ch.reason} · Requested by {ch.requestedBy.fullName} ({formatDateTime(ch.createdAt)})
                </p>
              </div>

              {canApprove && ch.status === 'PENDING_APPROVAL' && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleReview(ch.id, 'APPROVED')}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleReview(ch.id, 'REJECTED')}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-300 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                  >
                    <XCircle className="h-3.5 w-3.5" /> Reject
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Rate Change Modal */}
      {rateModalCategory && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 animate-fade-in">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl animate-scale-in">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                Rate Update — {rateModalCategory.name}
              </h3>
              <button type="button" onClick={() => setRateModalCategory(null)}>
                <X className="h-5 w-5 text-slate-400" />
              </button>
            </div>
            <form onSubmit={(e) => void handleProposeRate(e)} className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700">New Nightly Rate (ETB)</label>
                <input
                  type="number"
                  required
                  value={newBaseRate}
                  onChange={(e) => setNewBaseRate(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Weekly Rate</label>
                  <input
                    type="number"
                    value={newWeeklyRate}
                    onChange={(e) => setNewWeeklyRate(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Monthly Rate</label>
                  <input
                    type="number"
                    value={newMonthlyRate}
                    onChange={(e) => setNewMonthlyRate(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Reason *</label>
                <input
                  type="text"
                  required
                  minLength={3}
                  value={rateReason}
                  onChange={(e) => setRateReason(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              {canApprove && (
                <label className="flex items-center gap-2 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={applyNow}
                    onChange={(e) => setApplyNow(e.target.checked)}
                  />
                  Apply &amp; approve immediately
                </label>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setRateModalCategory(null)}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white"
                >
                  Submit
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create Category Modal */}
      {showCreateCategory && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 animate-fade-in">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl animate-scale-in">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-bold text-slate-900">Create Room Category</h3>
              <button type="button" onClick={() => setShowCreateCategory(false)}>
                <X className="h-5 w-5 text-slate-400" />
              </button>
            </div>
            <form onSubmit={(e) => void handleCreateCategory(e)} className="mt-4 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <input
                  required
                  placeholder="Code (e.g. TWIN-STD)"
                  value={catCode}
                  onChange={(e) => setCatCode(e.target.value)}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
                <select
                  value={catType}
                  onChange={(e) => setCatType(e.target.value)}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
                >
                  <option value="SINGLE">SINGLE</option>
                  <option value="DOUBLE">DOUBLE</option>
                  <option value="TWIN">TWIN</option>
                  <option value="DELUXE">DELUXE</option>
                  <option value="EXECUTIVE">EXECUTIVE</option>
                  <option value="SUITE">SUITE</option>
                </select>
              </div>
              <input
                required
                placeholder="Category Name"
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
              <input
                placeholder="Description"
                value={catDesc}
                onChange={(e) => setCatDesc(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
              <div className="grid grid-cols-3 gap-3">
                <input
                  type="number"
                  required
                  placeholder="Base Rate"
                  value={catBaseRate}
                  onChange={(e) => setCatBaseRate(e.target.value)}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
                <input
                  type="number"
                  required
                  placeholder="Max Adults"
                  value={catMaxAdults}
                  onChange={(e) => setCatMaxAdults(e.target.value)}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
                <input
                  type="number"
                  required
                  placeholder="Max Children"
                  value={catMaxChildren}
                  onChange={(e) => setCatMaxChildren(e.target.value)}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <input
                required
                placeholder="Bed Type"
                value={catBedType}
                onChange={(e) => setCatBedType(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
              <input
                required
                placeholder="Cancellation Policy"
                value={catPolicy}
                onChange={(e) => setCatPolicy(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateCategory(false)}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white"
                >
                  Create Category
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create Rule Modal */}
      {showCreateRule && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 animate-fade-in">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl animate-scale-in">
            <h3 className="text-base font-bold text-slate-900">Create Rate Rule</h3>
            <form onSubmit={(e) => void handleCreateRule(e)} className="mt-4 space-y-3">
              <select
                value={ruleCategoryId}
                onChange={(e) => setRuleCategoryId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <input
                required
                placeholder="Rule Name"
                value={ruleName}
                onChange={(e) => setRuleName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
              <div className="grid grid-cols-3 gap-2">
                <select
                  value={ruleType}
                  onChange={(e) => setRuleType(e.target.value as typeof ruleType)}
                  className="rounded-lg border border-slate-300 px-2 py-2 text-xs"
                >
                  <option value="SEASONAL">SEASONAL</option>
                  <option value="WEEKEND">WEEKEND</option>
                  <option value="HOLIDAY">HOLIDAY</option>
                  <option value="DATE_SPECIFIC">DATE_SPECIFIC</option>
                </select>
                <select
                  value={ruleAdjType}
                  onChange={(e) => setRuleAdjType(e.target.value as typeof ruleAdjType)}
                  className="rounded-lg border border-slate-300 px-2 py-2 text-xs"
                >
                  <option value="PERCENT">PERCENT</option>
                  <option value="FIXED">FIXED</option>
                  <option value="OVERRIDE">OVERRIDE</option>
                </select>
                <input
                  type="number"
                  required
                  value={ruleAdjValue}
                  onChange={(e) => setRuleAdjValue(e.target.value)}
                  className="rounded-lg border border-slate-300 px-2 py-2 text-xs"
                />
              </div>
              {ruleType !== 'WEEKEND' && (
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="date"
                    value={ruleStart}
                    onChange={(e) => setRuleStart(e.target.value)}
                    className="rounded-lg border border-slate-300 px-2 py-2 text-xs"
                  />
                  <input
                    type="date"
                    value={ruleEnd}
                    onChange={(e) => setRuleEnd(e.target.value)}
                    className="rounded-lg border border-slate-300 px-2 py-2 text-xs"
                  />
                </div>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateRule(false)}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white"
                >
                  Save Rule
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create Promo Modal */}
      {showCreatePromo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 animate-fade-in">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl animate-scale-in">
            <h3 className="text-base font-bold text-slate-900">Create Promotion</h3>
            <form onSubmit={(e) => void handleCreatePromo(e)} className="mt-4 space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <input
                  required
                  placeholder="Code (e.g. SAVE20)"
                  value={pCode}
                  onChange={(e) => setPCode(e.target.value)}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-xs uppercase"
                />
                <input
                  required
                  placeholder="Promo Name"
                  value={pName}
                  onChange={(e) => setPName(e.target.value)}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <select
                  value={pDiscountType}
                  onChange={(e) => setPDiscountType(e.target.value as typeof pDiscountType)}
                  className="rounded-lg border border-slate-300 px-2 py-2 text-xs"
                >
                  <option value="PERCENT">PERCENT</option>
                  <option value="FIXED">FIXED</option>
                </select>
                <input
                  type="number"
                  required
                  value={pValue}
                  onChange={(e) => setPValue(e.target.value)}
                  className="rounded-lg border border-slate-300 px-2 py-2 text-xs"
                />
                <input
                  type="number"
                  required
                  min={1}
                  value={pMinNights}
                  onChange={(e) => setPMinNights(e.target.value)}
                  className="rounded-lg border border-slate-300 px-2 py-2 text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="date"
                  value={pValidFrom}
                  onChange={(e) => setPValidFrom(e.target.value)}
                  className="rounded-lg border border-slate-300 px-2 py-2 text-xs"
                />
                <input
                  type="date"
                  value={pValidTo}
                  onChange={(e) => setPValidTo(e.target.value)}
                  className="rounded-lg border border-slate-300 px-2 py-2 text-xs"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreatePromo(false)}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white"
                >
                  Create Promo
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
