import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Search, X } from 'lucide-react';
import type { AdminMerchantRow, PricingPlanId } from '../types/stamply';
import { ADMIN_COUNTRY_BREAKDOWN, ADMIN_MRR_TREND } from '../data/presets';

interface AdminViewProps {
  merchants: AdminMerchantRow[];
  accentColor: string;
}

const PLAN_LABELS: Record<PricingPlanId, string> = {
  starter: 'Starter',
  growth: 'Growth',
  pro: 'Pro',
};

const PIE_COLORS = ['#9CA3AF', '#059669', '#F59E0B'];

export function AdminView({ merchants, accentColor }: AdminViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [planFilter, setPlanFilter] = useState<'all' | PricingPlanId>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'Active' | 'Trial' | 'Past Due'>('all');
  const [countryFilter, setCountryFilter] = useState<string>('all');
  const [selectedMerchant, setSelectedMerchant] = useState<AdminMerchantRow | null>(null);

  const extraAddedMrr = useMemo(
    () =>
      merchants
        .filter((m) => m.id.startsWith('upgrade-'))
        .reduce((sum, m) => sum + m.mrrUsd, 0),
    [merchants]
  );

  const totalMrr = 56420 + extraAddedMrr;
  const totalArr = totalMrr * 12;
  const activeMerchantsCount = 2146 + merchants.filter((m) => m.id.startsWith('upgrade-')).length;
  const churnRatePct = 2.1;

  const planDistribution = useMemo(() => {
    const base = { starter: 618, growth: 1084, pro: 444 };
    merchants
      .filter((m) => m.id.startsWith('upgrade-'))
      .forEach((m) => {
        base[m.plan] += 1;
      });
    return [
      { name: 'Starter (Free)', value: base.starter },
      { name: 'Growth', value: base.growth },
      { name: 'Pro Multi-Location', value: base.pro },
    ];
  }, [merchants]);

  const countries = useMemo(
    () => Array.from(new Set(merchants.map((m) => m.country))).sort(),
    [merchants]
  );

  const filteredMerchants = useMemo(() => {
    return merchants.filter((m) => {
      const q = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !q ||
        m.businessName.toLowerCase().includes(q) ||
        m.ownerName.toLowerCase().includes(q) ||
        m.category.toLowerCase().includes(q) ||
        m.country.toLowerCase().includes(q);
      const matchesPlan = planFilter === 'all' || m.plan === planFilter;
      const matchesStatus = statusFilter === 'all' || m.status === statusFilter;
      const matchesCountry = countryFilter === 'all' || m.country === countryFilter;
      return matchesSearch && matchesPlan && matchesStatus && matchesCountry;
    });
  }, [merchants, searchQuery, planFilter, statusFilter, countryFilter]);

  return (
    <div className="bg-[#FAF9F6] min-h-[calc(100vh-4rem)] pb-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-8 space-y-8">
        {/* Heading */}
        <div className="pb-6 border-b border-[#E5E7EB]">
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#111827] tracking-tight">
            Stamply Founder Revenue Overview
          </h1>
          <p className="text-sm text-[#6B7280] mt-1">
            Global subscriptions, regional growth, and recent merchant sign-ups across {countries.length}+ markets.
          </p>
        </div>

        {/* KPI Row */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-[#E5E7EB] rounded-2xl p-5">
            <div className="text-xs font-medium text-[#6B7280]">Monthly Recurring Revenue</div>
            <div className="font-display text-2xl sm:text-3xl font-bold text-[#111827] tabular-nums mt-1">
              ${Math.round(totalMrr).toLocaleString('en-US')}
            </div>
            <div className="text-xs text-[#059669] font-medium mt-1">+13.3% vs Nov</div>
          </div>

          <div className="bg-white border border-[#E5E7EB] rounded-2xl p-5">
            <div className="text-xs font-medium text-[#6B7280]">Annualized Run Rate (ARR)</div>
            <div className="font-display text-2xl sm:text-3xl font-bold text-[#111827] tabular-nums mt-1">
              ${Math.round(totalArr).toLocaleString('en-US')}
            </div>
            <div className="text-xs text-[#059669] font-medium mt-1">68% annual billing mix</div>
          </div>

          <div className="bg-white border border-[#E5E7EB] rounded-2xl p-5">
            <div className="text-xs font-medium text-[#6B7280]">Active Merchants</div>
            <div className="font-display text-2xl sm:text-3xl font-bold text-[#111827] tabular-nums mt-1">
              {activeMerchantsCount.toLocaleString('en-US')}
            </div>
            <div className="text-xs text-[#4B5563] mt-1">+252 added this month</div>
          </div>

          <div className="bg-white border border-[#E5E7EB] rounded-2xl p-5">
            <div className="text-xs font-medium text-[#6B7280]">Monthly Churn Rate</div>
            <div className="font-display text-2xl sm:text-3xl font-bold text-[#111827] tabular-nums mt-1">
              {churnRatePct}%
            </div>
            <div className="text-xs text-[#059669] font-medium mt-1">-0.4% vs Q3 avg</div>
          </div>
        </div>

        {/* Charts Row */}
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 bg-white border border-[#E5E7EB] rounded-2xl p-6">
            <div className="mb-5">
              <h2 className="font-display font-bold text-base text-[#111827]">
                MRR growth trajectory
              </h2>
              <p className="text-xs text-[#6B7280]">6-month recurring revenue in USD</p>
            </div>
            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={ADMIN_MRR_TREND.map((p, idx) =>
                    idx === ADMIN_MRR_TREND.length - 1 ? { ...p, mrr: Math.round(totalMrr) } : p
                  )}
                  margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="mrrGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={accentColor} stopOpacity={0.22} />
                      <stop offset="95%" stopColor={accentColor} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" vertical={false} />
                  <XAxis dataKey="month" tick={{ fill: '#6B7280', fontSize: 12 }} axisLine={false} tickLine={false} />
                  <YAxis
                    tick={{ fill: '#6B7280', fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => `$${Math.round(v / 1000)}k`}
                  />
                  <Tooltip
                    formatter={(val) => [`$${Number(val).toLocaleString('en-US')}`, 'MRR']}
                    contentStyle={{
                      borderRadius: '12px',
                      border: '1px solid #E5E7EB',
                      fontSize: '12px',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="mrr"
                    stroke={accentColor}
                    strokeWidth={2.5}
                    fill="url(#mrrGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="lg:col-span-4 bg-white border border-[#E5E7EB] rounded-2xl p-6 flex flex-col">
            <div className="mb-3">
              <h2 className="font-display font-bold text-base text-[#111827]">
                Plan distribution
              </h2>
              <p className="text-xs text-[#6B7280]">Active merchant accounts by tier</p>
            </div>
            <div className="h-[190px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={planDistribution}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={52}
                    outerRadius={78}
                    paddingAngle={3}
                  >
                    {planDistribution.map((_, i) => (
                      <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      borderRadius: '12px',
                      border: '1px solid #E5E7EB',
                      fontSize: '12px',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="space-y-2 mt-2">
              {planDistribution.map((entry, idx) => (
                <div key={entry.name} className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-2 text-[#374151]">
                    <span
                      className="w-2.5 h-2.5 rounded-sm shrink-0"
                      style={{ backgroundColor: PIE_COLORS[idx] }}
                    />
                    {entry.name}
                  </span>
                  <span className="font-mono font-semibold text-[#111827] tabular-nums">
                    {entry.value.toLocaleString('en-US')}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Active Merchants by Country */}
        <div className="bg-white border border-[#E5E7EB] rounded-2xl p-6">
          <h2 className="font-display font-bold text-base text-[#111827] mb-4">
            Active merchants by country
          </h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {ADMIN_COUNTRY_BREAKDOWN.map((item) => (
              <div key={item.country} className="p-4 rounded-xl bg-[#FAF9F6] border border-[#E5E7EB] space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#111827]">{item.country}</span>
                  <span className="font-mono text-[#6B7280] tabular-nums">{item.sharePct}%</span>
                </div>
                <div className="font-display text-xl font-bold text-[#111827] tabular-nums">
                  {item.merchants.toLocaleString('en-US')}
                </div>
                <div className="w-full h-1.5 bg-[#E5E7EB] rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${item.sharePct * 2.8}%`, backgroundColor: accentColor }}
                  />
                </div>
                <div className="text-[11px] font-mono text-[#059669] tabular-nums">
                  ${item.mrrUsd.toLocaleString('en-US')} MRR
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Searchable / Filterable Recent Merchant Sign-Ups Table */}
        <div className="bg-white border border-[#E5E7EB] rounded-2xl p-6 space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <h2 className="font-display font-bold text-base text-[#111827]">
                Recent merchant sign-ups
              </h2>
              <p className="text-xs text-[#6B7280]">
                Showing {filteredMerchants.length} of {merchants.length} accounts · Click a row for details
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative">
                <Search className="w-4 h-4 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search venue or owner..."
                  className="pl-9 pr-3 py-2 rounded-xl border border-[#E5E7EB] text-xs w-52 focus:outline-none focus:border-[#059669]"
                />
              </div>

              <select
                aria-label="Filter by plan"
                value={planFilter}
                onChange={(e) => setPlanFilter(e.target.value as 'all' | PricingPlanId)}
                className="px-3 py-2 rounded-xl border border-[#E5E7EB] text-xs bg-white text-[#374151] cursor-pointer"
              >
                <option value="all">All plans</option>
                <option value="starter">Starter</option>
                <option value="growth">Growth</option>
                <option value="pro">Pro</option>
              </select>

              <select
                aria-label="Filter by status"
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value as 'all' | 'Active' | 'Trial' | 'Past Due')
                }
                className="px-3 py-2 rounded-xl border border-[#E5E7EB] text-xs bg-white text-[#374151] cursor-pointer"
              >
                <option value="all">All statuses</option>
                <option value="Active">Active</option>
                <option value="Trial">Trial</option>
                <option value="Past Due">Past Due</option>
              </select>

              <select
                aria-label="Filter by country"
                value={countryFilter}
                onChange={(e) => setCountryFilter(e.target.value)}
                className="px-3 py-2 rounded-xl border border-[#E5E7EB] text-xs bg-white text-[#374151] cursor-pointer"
              >
                <option value="all">All countries</option>
                {countries.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#E5E7EB] text-left text-xs text-[#6B7280]">
                  <th className="py-2.5 pr-4 font-medium">Business</th>
                  <th className="py-2.5 px-3 font-medium">Country</th>
                  <th className="py-2.5 px-3 font-medium">Plan</th>
                  <th className="py-2.5 px-3 font-medium">Status</th>
                  <th className="py-2.5 px-3 font-medium text-right">Members</th>
                  <th className="py-2.5 px-3 font-medium text-right">MRR</th>
                  <th className="py-2.5 pl-3 font-medium text-right">Joined</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3F4F6]">
                {filteredMerchants.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-xs text-[#6B7280]">
                      No merchant accounts match the current filters.
                    </td>
                  </tr>
                ) : (
                  filteredMerchants.map((m) => (
                    <tr
                      key={m.id}
                      onClick={() => setSelectedMerchant(m)}
                      className="hover:bg-[#FAF9F6] cursor-pointer transition-colors"
                    >
                      <td className="py-3 pr-4">
                        <div className="font-semibold text-[#111827]">{m.businessName}</div>
                        <div className="text-xs text-[#6B7280]">
                          {m.ownerName} · {m.category}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-xs text-[#374151] whitespace-nowrap">
                        {m.country}
                      </td>
                      <td className="py-3 px-3 text-xs font-semibold text-[#111827] whitespace-nowrap">
                        {PLAN_LABELS[m.plan]} · {m.billingCycle}
                      </td>
                      <td className="py-3 px-3 text-xs whitespace-nowrap">
                        <span
                          className={`font-semibold ${
                            m.status === 'Active'
                              ? 'text-[#059669]'
                              : m.status === 'Trial'
                              ? 'text-[#B45309]'
                              : 'text-[#DC2626]'
                          }`}
                        >
                          {m.status}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-xs text-[#111827]">
                        {m.activeMembers.toLocaleString('en-US')}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-xs font-semibold text-[#111827]">
                        ${m.mrrUsd.toFixed(m.mrrUsd % 1 === 0 ? 0 : 2)}
                      </td>
                      <td className="py-3 pl-3 text-right text-xs text-[#6B7280] whitespace-nowrap">
                        {m.joinedDate}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Merchant Account Detail Modal */}
      {selectedMerchant && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-[#E5E7EB] rounded-2xl shadow-xl max-w-md w-full p-6 space-y-4 animate-slide-up">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-display font-bold text-lg text-[#111827]">
                  {selectedMerchant.businessName}
                </h3>
                <p className="text-xs text-[#6B7280]">
                  {selectedMerchant.ownerName} · {selectedMerchant.country}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedMerchant(null)}
                className="p-1.5 text-[#6B7280] hover:bg-[#F3F4F6] rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs pt-2 border-t border-[#F3F4F6]">
              <div>
                <span className="text-[#6B7280] block">Plan &amp; Billing</span>
                <span className="font-semibold text-[#111827]">
                  {PLAN_LABELS[selectedMerchant.plan]} ({selectedMerchant.billingCycle})
                </span>
              </div>
              <div>
                <span className="text-[#6B7280] block">Status</span>
                <span className="font-semibold text-[#111827]">{selectedMerchant.status}</span>
              </div>
              <div>
                <span className="text-[#6B7280] block">Active Members</span>
                <span className="font-mono font-bold text-[#111827] tabular-nums">
                  {selectedMerchant.activeMembers.toLocaleString('en-US')}
                </span>
              </div>
              <div>
                <span className="text-[#6B7280] block">Monthly Contribution</span>
                <span className="font-mono font-bold text-[#059669] tabular-nums">
                  ${selectedMerchant.mrrUsd.toFixed(2)} MRR
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSelectedMerchant(null)}
              className="w-full py-2.5 rounded-xl bg-[#111827] text-white text-xs font-semibold cursor-pointer"
            >
              Close Summary
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
