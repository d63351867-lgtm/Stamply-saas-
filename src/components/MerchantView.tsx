import { useMemo, useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  BarChart3,
  Check,
  Cloud,
  Download,
  Gift,
  LogOut,
  MessageSquare,
  Plus,
  Printer,
  QrCode,
  Send,
  Settings,
  Smartphone,
  Sparkles,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import type {
  AppView,
  GiftCardProduct,
  IndustryPresetId,
  RewardPrize,
  StoreConfig,
} from '../types/stamply';
import { PresetStrip } from './PresetStrip';
import { StamplyLogo } from './StamplyLogo';

type MerchantTab =
  | 'analytics'
  | 'setup'
  | 'rewards'
  | 'giftcards'
  | 'automations'
  | 'poster';

interface MerchantViewProps {
  store: StoreConfig;
  activePreset: IndustryPresetId;
  cloudUserEmail: string | null;
  cloudSyncing: boolean;
  cloudMerchantId: string | null;
  cloudNotice: string;
  onSelectPreset: (preset: IndustryPresetId) => void;
  onUpdateStore: (updater: (prev: StoreConfig) => StoreConfig) => void;
  onSendWinBack: (customerIds: string[], channel: 'WhatsApp' | 'SMS', message: string) => void;
  onSelectView: (view: AppView) => void;
  onOpenAuth: () => void;
  onSignOutCloud: () => void;
  onSyncStoreToCloud: () => void;
  onPublishGiftCardCloud?: (card: GiftCardProduct) => void;
}

const ACCENT_SWATCHES = [
  '#059669',
  '#B45309',
  '#C2410C',
  '#0F766E',
  '#1D4ED8',
  '#7C2D12',
  '#111827',
];

const EMOJI_CHOICES = ['☕', '🥐', '✂️', '💪', '🍕', '🍜', '🧁', '🌿', '🛍️', '✨', '🥗', '🍦'];

const PRIZE_COLORS = ['#059669', '#F59E0B', '#111827', '#0F766E', '#C2410C', '#B45309', '#047857'];

export function MerchantView({
  store,
  activePreset,
  cloudUserEmail,
  cloudSyncing,
  cloudMerchantId,
  cloudNotice,
  onSelectPreset,
  onUpdateStore,
  onSendWinBack,
  onSelectView,
  onOpenAuth,
  onSignOutCloud,
  onSyncStoreToCloud,
  onPublishGiftCardCloud,
}: MerchantViewProps) {
  const [activeTab, setActiveTab] = useState<MerchantTab>('analytics');
  const [savedNotice, setSavedNotice] = useState<string>('');
  const [newPrizeTitle, setNewPrizeTitle] = useState('');
  const [newPrizeProb, setNewPrizeProb] = useState(15);
  const [newPrizeExpiry, setNewPrizeExpiry] = useState(14);

  // Gift card creator state
  const [gcTitle, setGcTitle] = useState('Weekend Treat Pass (5+1)');
  const [gcType, setGcType] = useState<'gift_card' | 'prepaid_pass'>('prepaid_pass');
  const [gcPrice, setGcPrice] = useState(35);
  const [gcBonus, setGcBonus] = useState(7);
  const [gcUses, setGcUses] = useState(6);
  const [gcValidity, setGcValidity] = useState(90);
  const [gcDesc, setGcDesc] = useState('Prepay 5 items and enjoy the 6th completely free.');

  // Win-back Drawer state
  const [winBackOpen, setWinBackOpen] = useState(false);
  const [winBackChannel, setWinBackChannel] = useState<'WhatsApp' | 'SMS'>('WhatsApp');
  const [winBackMessage, setWinBackMessage] = useState(
    `We miss you at ${store.businessName}! Show this message in the next 7 days for 2x bonus stamps on your visit.`
  );
  const [selectedWinBackIds, setSelectedWinBackIds] = useState<string[]>([]);

  const qrContainerRef = useRef<HTMLDivElement>(null);

  const flashSaved = (msg: string) => {
    setSavedNotice(msg);
    setTimeout(() => setSavedNotice(''), 2200);
  };

  const totalRepeatVisits = useMemo(
    () => store.analytics.reduce((sum, p) => sum + p.repeatVisits, 0),
    [store.analytics]
  );
  const totalRedemptions = useMemo(
    () => store.analytics.reduce((sum, p) => sum + p.redemptions, 0),
    [store.analytics]
  );
  const totalRevenue = useMemo(
    () => store.analytics.reduce((sum, p) => sum + p.revenue, 0),
    [store.analytics]
  );
  const inactiveCustomers = useMemo(
    () => store.customers.filter((c) => c.daysSinceLastVisit >= 30),
    [store.customers]
  );
  const totalProbability = useMemo(
    () => store.prizes.reduce((sum, p) => sum + Number(p.probability || 0), 0),
    [store.prizes]
  );

  const handleOpenWinBack = () => {
    setWinBackMessage(
      `We miss you at ${store.businessName}! Visit us in the next 7 days and collect 2x bonus stamps toward your ${store.rewardName}.`
    );
    const pending = inactiveCustomers
      .filter((c) => c.winBackStatus !== 'sent')
      .map((c) => c.id);
    setSelectedWinBackIds(pending.length > 0 ? pending : inactiveCustomers.map((c) => c.id));
    setWinBackOpen(true);
  };

  const handleDispatchWinBack = () => {
    if (selectedWinBackIds.length === 0) return;
    onSendWinBack(selectedWinBackIds, winBackChannel, winBackMessage);
    flashSaved(`${winBackChannel} win-back sent to ${selectedWinBackIds.length} customers`);
    setWinBackOpen(false);
  };

  const handleAddPrize = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPrizeTitle.trim()) return;
    const prize: RewardPrize = {
      id: `pz-${Date.now()}`,
      title: newPrizeTitle.trim(),
      probability: Math.max(1, Math.min(100, newPrizeProb)),
      expiryDays: Math.max(1, newPrizeExpiry),
      color: PRIZE_COLORS[store.prizes.length % PRIZE_COLORS.length],
    };
    onUpdateStore((prev) => ({ ...prev, prizes: [...prev.prizes, prize] }));
    setNewPrizeTitle('');
    flashSaved('Prize added to pool');
  };

  const handleUpdatePrize = (id: string, patch: Partial<RewardPrize>) => {
    onUpdateStore((prev) => ({
      ...prev,
      prizes: prev.prizes.map((p) => (p.id === id ? { ...p, ...patch } : p)),
    }));
  };

  const handleDeletePrize = (id: string) => {
    if (store.prizes.length <= 2) return;
    onUpdateStore((prev) => ({
      ...prev,
      prizes: prev.prizes.filter((p) => p.id !== id),
    }));
  };

  const handleNormalizeProbabilities = () => {
    const sum = store.prizes.reduce((acc, p) => acc + Math.max(1, p.probability), 0);
    let running = 0;
    const normalized = store.prizes.map((p, idx) => {
      if (idx === store.prizes.length - 1) {
        return { ...p, probability: Math.max(1, 100 - running) };
      }
      const next = Math.max(1, Math.round((Math.max(1, p.probability) / sum) * 100));
      running += next;
      return { ...p, probability: next };
    });
    onUpdateStore((prev) => ({ ...prev, prizes: normalized }));
    flashSaved('Probabilities balanced to 100%');
  };

  const handleCreateGiftCard = (e: React.FormEvent) => {
    e.preventDefault();
    if (!gcTitle.trim()) return;
    const newCard: GiftCardProduct = {
      id: `gc-${Date.now()}`,
      title: gcTitle.trim(),
      type: gcType,
      price: Math.max(5, gcPrice),
      currency: 'USD',
      balanceValue: Math.max(5, gcPrice + gcBonus),
      usesTotal: gcType === 'prepaid_pass' ? Math.max(2, gcUses) : undefined,
      usesRemaining: gcType === 'prepaid_pass' ? Math.max(2, gcUses) : undefined,
      description: gcDesc.trim() || 'Redeemable directly in your Stamply mobile wallet.',
      validityDays: Math.max(30, gcValidity),
      accentColor: store.accentColor,
      soldCount: 0,
    };
    onUpdateStore((prev) => ({
      ...prev,
      giftCards: [newCard, ...prev.giftCards],
    }));
    onPublishGiftCardCloud?.(newCard);
    flashSaved('Digital pass published to Customer Wallet');
    setGcTitle('');
  };

  const handleDownloadPoster = () => {
    const svgEl = qrContainerRef.current?.querySelector('svg');
    if (!svgEl) return;
    const canvas = document.createElement('canvas');
    canvas.width = 900;
    canvas.height = 1180;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Background card
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Top accent stripe
    ctx.fillStyle = store.accentColor;
    ctx.fillRect(0, 0, canvas.width, 28);

    // Border frame
    ctx.strokeStyle = '#E5E7EB';
    ctx.lineWidth = 4;
    ctx.strokeRect(24, 24, canvas.width - 48, canvas.height - 48);

    // Store Name
    ctx.fillStyle = '#111827';
    ctx.font = 'bold 52px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(store.businessName, 450, 150);

    // Counter label
    ctx.fillStyle = '#6B7280';
    ctx.font = '500 28px "DM Sans", sans-serif';
    ctx.fillText(store.poster.counterLabel, 450, 200);

    // Headline
    ctx.fillStyle = '#111827';
    ctx.font = '700 34px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(store.poster.headline.slice(0, 44), 450, 285);

    // Subline
    ctx.fillStyle = '#4B5563';
    ctx.font = '400 24px "DM Sans", sans-serif';
    ctx.fillText(store.poster.subline.slice(0, 56), 450, 335);

    const svgData = new XMLSerializer().serializeToString(svgEl);
    const svgBlob = new Blob([svgData], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    const img = new Image();
    img.onload = () => {
      // White QR container
      ctx.fillStyle = '#FAF9F6';
      ctx.fillRect(210, 390, 480, 480);
      ctx.strokeStyle = '#E5E7EB';
      ctx.lineWidth = 3;
      ctx.strokeRect(210, 390, 480, 480);
      ctx.drawImage(img, 250, 430, 400, 400);
      URL.revokeObjectURL(url);

      // Footer note
      ctx.fillStyle = '#4B5563';
      ctx.font = '500 24px "DM Sans", sans-serif';
      ctx.fillText(store.poster.wifiNote, 450, 955);

      ctx.fillStyle = store.accentColor;
      ctx.font = '700 26px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(`Reward: ${store.rewardName}`, 450, 1020);

      ctx.fillStyle = '#6B7280';
      ctx.font = '500 22px "DM Sans", sans-serif';
      ctx.fillText('Powered by Stamply · Zero App Download', 450, 1105);

      const link = document.createElement('a');
      link.download = `${store.businessName.toLowerCase().replace(/\s+/g, '-')}-qr-poster.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
      flashSaved('QR poster downloaded as PNG');
    };
    img.src = url;
  };

  const tabs: { id: MerchantTab; label: string; icon: typeof BarChart3 }[] = [
    { id: 'analytics', label: 'Analytics & Win-Back', icon: BarChart3 },
    { id: 'setup', label: 'Store Setup', icon: Settings },
    { id: 'rewards', label: 'Reward Studio', icon: Sparkles },
    { id: 'giftcards', label: 'Gift Cards & Passes', icon: Gift },
    { id: 'automations', label: 'Growth Automations', icon: Zap },
    { id: 'poster', label: 'Counter QR Poster', icon: QrCode },
  ];

  return (
    <div className="bg-[#FAF9F6] min-h-[calc(100vh-4rem)] pb-16">
      <PresetStrip
        activePreset={activePreset}
        onSelectPreset={onSelectPreset}
        rightLabel={`Staff PIN: ${store.staffPin} · Active plan: ${store.activePlan.toUpperCase()}`}
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-8">
        {/* Header bar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-[#E5E7EB]">
          <div className="flex items-center gap-3.5">
            <div
              className="w-12 h-12 rounded-2xl flex items-center justify-center text-2xl text-white shrink-0 shadow-xs"
              style={{ backgroundColor: store.accentColor }}
            >
              {store.logoEmoji}
            </div>
            <div>
              <h1 className="font-display text-2xl font-bold text-[#111827] tracking-tight">
                {store.businessName}
              </h1>
              <p className="text-xs sm:text-sm text-[#6B7280]">
                {store.categoryLabel} · {store.city}, {store.country} · Stamp goal: {store.stampGoal} {store.stampLabel}s
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            {(savedNotice || cloudNotice) && (
              <span className="text-xs font-semibold text-[#059669] bg-[#ECFDF5] px-3 py-1.5 rounded-lg inline-flex items-center gap-1.5">
                <Check className="w-3.5 h-3.5" />
                {savedNotice || cloudNotice}
              </span>
            )}
            {cloudUserEmail ? (
              <>
                <button
                  type="button"
                  onClick={onSyncStoreToCloud}
                  disabled={cloudSyncing}
                  className="px-3.5 py-2 rounded-xl bg-white border border-[#E5E7EB] text-xs font-semibold text-[#111827] hover:bg-[#F9FAFB] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-50"
                >
                  <Cloud className="w-3.5 h-3.5 text-[#059669]" />
                  {cloudSyncing ? 'Syncing...' : cloudMerchantId ? 'Sync to Cloud' : 'Save Store to Cloud'}
                </button>
                <button
                  type="button"
                  onClick={onSignOutCloud}
                  title={`Signed in as ${cloudUserEmail}`}
                  className="p-2 rounded-xl bg-white border border-[#E5E7EB] text-[#4B5563] hover:text-[#111827] cursor-pointer"
                  aria-label="Sign out of Supabase"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={onOpenAuth}
                className="px-3.5 py-2 rounded-xl bg-white border border-[#E5E7EB] text-xs font-semibold text-[#111827] hover:bg-[#F9FAFB] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Cloud className="w-3.5 h-3.5 text-[#059669]" />
                Connect Supabase
              </button>
            )}
            <button
              type="button"
              onClick={handleOpenWinBack}
              className="px-4 py-2 rounded-xl bg-white border border-[#E5E7EB] text-xs font-semibold text-[#111827] hover:bg-[#F9FAFB] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <MessageSquare className="w-3.5 h-3.5 text-[#059669]" />
              Win-Back ({inactiveCustomers.length})
            </button>
            <button
              type="button"
              onClick={() => onSelectView('wallet')}
              className="px-4 py-2 rounded-xl text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:opacity-95 whitespace-nowrap"
              style={{ backgroundColor: store.accentColor }}
            >
              <Smartphone className="w-3.5 h-3.5" />
              Preview Wallet
            </button>
          </div>
        </div>

        {/* Workspace Navigation Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto py-4 border-b border-[#E5E7EB]/70 mb-8">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#111827] text-white'
                    : 'bg-transparent text-[#4B5563] hover:bg-white hover:text-[#111827]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* TAB 1: ANALYTICS & WIN-BACK */}
        {activeTab === 'analytics' && (
          <div className="space-y-8 animate-slide-up">
            {/* KPI Row */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                {
                  label: 'Repeat Visits (7d)',
                  value: totalRepeatVisits.toLocaleString('en-US'),
                  note: `${store.repeatRatePct}% retention rate`,
                },
                {
                  label: 'Rewards Redeemed',
                  value: totalRedemptions.toLocaleString('en-US'),
                  note: 'Last 7 days',
                },
                {
                  label: 'Attributed Revenue',
                  value: `$${totalRevenue.toLocaleString('en-US')}`,
                  note: `Avg order $${store.avgOrderValueUsd.toFixed(2)}`,
                },
                {
                  label: 'Inactive 30+ Days',
                  value: String(inactiveCustomers.length),
                  note: 'Ready for WhatsApp win-back',
                },
              ].map((kpi) => (
                <div key={kpi.label} className="bg-white border border-[#E5E7EB] rounded-2xl p-5">
                  <div className="text-xs font-medium text-[#6B7280]">{kpi.label}</div>
                  <div className="font-display text-2xl sm:text-3xl font-bold text-[#111827] tabular-nums mt-1">
                    {kpi.value}
                  </div>
                  <div className="text-xs text-[#059669] font-medium mt-1">{kpi.note}</div>
                </div>
              ))}
            </div>

            {/* Charts Grid */}
            <div className="grid lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 bg-white border border-[#E5E7EB] rounded-2xl p-6">
                <div className="flex items-center justify-between mb-5">
                  <div>
                    <h2 className="font-display font-bold text-base text-[#111827]">
                      Repeat visits vs. new sign-ups
                    </h2>
                    <p className="text-xs text-[#6B7280]">7-day counter check-in trend</p>
                  </div>
                </div>
                <div className="h-[260px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={store.analytics} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                      <defs>
                        <linearGradient id="repeatFill" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor={store.accentColor} stopOpacity={0.22} />
                          <stop offset="95%" stopColor={store.accentColor} stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" vertical={false} />
                      <XAxis dataKey="label" tick={{ fill: '#6B7280', fontSize: 12 }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fill: '#6B7280', fontSize: 12 }} axisLine={false} tickLine={false} />
                      <Tooltip
                        contentStyle={{
                          borderRadius: '12px',
                          border: '1px solid #E5E7EB',
                          fontSize: '12px',
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="repeatVisits"
                        name="Repeat Visits"
                        stroke={store.accentColor}
                        strokeWidth={2.5}
                        fill="url(#repeatFill)"
                      />
                      <Area
                        type="monotone"
                        dataKey="newMembers"
                        name="New Members"
                        stroke="#F59E0B"
                        strokeWidth={2}
                        fillOpacity={0}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="lg:col-span-5 bg-white border border-[#E5E7EB] rounded-2xl p-6">
                <div className="mb-5">
                  <h2 className="font-display font-bold text-base text-[#111827]">
                    Reward redemptions
                  </h2>
                  <p className="text-xs text-[#6B7280]">Daily completed stamp &amp; bonus redemptions</p>
                </div>
                <div className="h-[260px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={store.analytics} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" vertical={false} />
                      <XAxis dataKey="label" tick={{ fill: '#6B7280', fontSize: 12 }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fill: '#6B7280', fontSize: 12 }} axisLine={false} tickLine={false} />
                      <Tooltip
                        contentStyle={{
                          borderRadius: '12px',
                          border: '1px solid #E5E7EB',
                          fontSize: '12px',
                        }}
                      />
                      <Bar
                        dataKey="redemptions"
                        name="Redemptions"
                        fill="#F59E0B"
                        radius={[8, 8, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            {/* Live Check-In Activity Feed + Inactive Win-Back Quick Table */}
            <div className="grid lg:grid-cols-12 gap-6">
              <div className="lg:col-span-5 bg-white border border-[#E5E7EB] rounded-2xl p-6">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="font-display font-bold text-base text-[#111827]">
                    Live Check-In Activity
                  </h2>
                  <span className="text-xs text-[#6B7280] tabular-nums">
                    {store.activityFeed.length} events
                  </span>
                </div>
                <div className="divide-y divide-[#F3F4F6] max-h-[300px] overflow-y-auto pr-1">
                  {store.activityFeed.slice(0, 8).map((ev) => (
                    <div key={ev.id} className="py-3 flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-[#111827] truncate">
                          {ev.customerName}
                        </div>
                        <div className="text-xs text-[#4B5563] mt-0.5">{ev.action}</div>
                        <div className="text-[11px] text-[#9CA3AF] mt-0.5">{ev.timestampLabel}</div>
                      </div>
                      {ev.pointsDelta && (
                        <span
                          className="text-xs font-mono font-semibold shrink-0 tabular-nums"
                          style={{ color: store.accentColor }}
                        >
                          {ev.pointsDelta}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-7 bg-white border border-[#E5E7EB] rounded-2xl p-6">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                  <div>
                    <h2 className="font-display font-bold text-base text-[#111827]">
                      Customer directory &amp; 30-day win-back
                    </h2>
                    <p className="text-xs text-[#6B7280]">
                      Reach regulars who have not visited in 30+ days via WhatsApp or SMS.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleOpenWinBack}
                    className="px-3.5 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer hover:opacity-95"
                    style={{ backgroundColor: store.accentColor }}
                  >
                    Launch Win-Back Campaign
                  </button>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-[#E5E7EB] text-left text-xs text-[#6B7280]">
                        <th className="py-2.5 pr-4 font-medium">Customer</th>
                        <th className="py-2.5 px-3 font-medium">Tier</th>
                        <th className="py-2.5 px-3 font-medium text-right">Visits</th>
                        <th className="py-2.5 px-3 font-medium text-right">Last visit</th>
                        <th className="py-2.5 pl-3 font-medium text-right">Spend</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F3F4F6]">
                      {store.customers.map((c) => (
                        <tr key={c.id} className="hover:bg-[#FAF9F6] transition-colors">
                          <td className="py-3 pr-4">
                            <div className="font-semibold text-[#111827]">{c.name}</div>
                            <div className="text-xs text-[#6B7280]">{c.contact}</div>
                          </td>
                          <td className="py-3 px-3 text-xs text-[#4B5563]">{c.tier}</td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums text-[#111827]">
                            {c.visits}
                          </td>
                          <td className="py-3 px-3 text-right text-xs tabular-nums">
                            {c.daysSinceLastVisit >= 30 ? (
                              <span className="font-semibold text-[#B45309]">
                                {c.daysSinceLastVisit}d ago · {c.winBackStatus === 'sent' ? 'Sent' : 'At risk'}
                              </span>
                            ) : (
                              <span className="text-[#4B5563]">{c.daysSinceLastVisit}d ago</span>
                            )}
                          </td>
                          <td className="py-3 pl-3 text-right font-mono tabular-nums text-[#111827]">
                            ${c.lifetimeSpend}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: ONE-MINUTE STORE SETUP */}
        {activeTab === 'setup' && (
          <div className="grid lg:grid-cols-12 gap-8 items-start animate-slide-up">
            <div className="lg:col-span-7 bg-white border border-[#E5E7EB] rounded-2xl p-6 sm:p-8 space-y-6">
              <div>
                <h2 className="font-display font-bold text-xl text-[#111827]">
                  One-minute store setup
                </h2>
                <p className="text-sm text-[#6B7280] mt-1">
                  Every change updates your Customer Mobile Wallet and Counter QR Poster instantly.
                </p>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#374151] mb-1.5">
                    Business name
                  </label>
                  <input
                    type="text"
                    value={store.businessName}
                    onChange={(e) =>
                      onUpdateStore((prev) => ({ ...prev, businessName: e.target.value }))
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#E5E7EB] text-sm focus:outline-none focus:border-[#059669]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#374151] mb-1.5">
                    4-digit Staff Verification PIN
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    value={store.staffPin}
                    onChange={(e) => {
                      const val = e.target.value.replace(/\D/g, '').slice(0, 4);
                      onUpdateStore((prev) => ({ ...prev, staffPin: val }));
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#E5E7EB] font-mono text-sm tracking-[0.25em] focus:outline-none focus:border-[#059669]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#374151] mb-1.5">
                  Card reward headline
                </label>
                <input
                  type="text"
                  value={store.rewardName}
                  onChange={(e) =>
                    onUpdateStore((prev) => ({ ...prev, rewardName: e.target.value }))
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E5E7EB] text-sm focus:outline-none focus:border-[#059669]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label htmlFor="stamp-goal" className="text-xs font-semibold text-[#374151]">
                    Stamp goal per card (5–12 stamps)
                  </label>
                  <span className="font-mono text-sm font-bold text-[#111827] tabular-nums">
                    {store.stampGoal} stamps
                  </span>
                </div>
                <input
                  id="stamp-goal"
                  type="range"
                  min={5}
                  max={12}
                  step={1}
                  value={store.stampGoal}
                  onChange={(e) =>
                    onUpdateStore((prev) => ({ ...prev, stampGoal: Number(e.target.value) }))
                  }
                  className="w-full stamply-range"
                  style={{ ['--slider-accent' as string]: store.accentColor }}
                />
              </div>

              <div>
                <span className="block text-xs font-semibold text-[#374151] mb-2">
                  Brand accent color
                </span>
                <div className="flex flex-wrap items-center gap-2.5">
                  {ACCENT_SWATCHES.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => onUpdateStore((prev) => ({ ...prev, accentColor: hex }))}
                      className={`w-9 h-9 rounded-xl cursor-pointer transition-transform hover:scale-105 flex items-center justify-center ${
                        store.accentColor.toLowerCase() === hex.toLowerCase()
                          ? 'ring-2 ring-offset-2 ring-[#111827]'
                          : ''
                      }`}
                      style={{ backgroundColor: hex }}
                      aria-label={`Set brand color ${hex}`}
                    >
                      {store.accentColor.toLowerCase() === hex.toLowerCase() && (
                        <Check className="w-4 h-4 text-white" />
                      )}
                    </button>
                  ))}
                  <input
                    type="color"
                    value={store.accentColor}
                    onChange={(e) =>
                      onUpdateStore((prev) => ({ ...prev, accentColor: e.target.value }))
                    }
                    className="w-9 h-9 rounded-xl border border-[#E5E7EB] p-0.5 cursor-pointer bg-white"
                    aria-label="Custom brand color"
                  />
                </div>
              </div>

              <div>
                <span className="block text-xs font-semibold text-[#374151] mb-2">
                  Store icon
                </span>
                <div className="flex flex-wrap gap-2">
                  {EMOJI_CHOICES.map((em) => (
                    <button
                      key={em}
                      type="button"
                      onClick={() => onUpdateStore((prev) => ({ ...prev, logoEmoji: em }))}
                      className={`w-10 h-10 rounded-xl text-lg border cursor-pointer transition-all ${
                        store.logoEmoji === em
                          ? 'border-[#111827] bg-[#F3F4F6] scale-105'
                          : 'border-[#E5E7EB] bg-white hover:border-[#9CA3AF]'
                      }`}
                    >
                      {em}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={() => flashSaved('Store configuration saved')}
                className="px-6 py-2.5 rounded-xl text-sm font-semibold text-white cursor-pointer hover:opacity-95"
                style={{ backgroundColor: store.accentColor }}
              >
                Save Store Settings
              </button>
            </div>

            {/* Live Card Preview */}
            <div className="lg:col-span-5 bg-white border border-[#E5E7EB] rounded-2xl p-6 space-y-4">
              <div className="text-xs font-semibold text-[#6B7280]">Live Loyalty Card Preview</div>
              <div className="bg-[#FAF9F6] border border-[#E5E7EB] rounded-2xl p-5 space-y-4">
                <div className="flex items-center gap-3">
                  <div
                    className="w-11 h-11 rounded-2xl flex items-center justify-center text-xl text-white"
                    style={{ backgroundColor: store.accentColor }}
                  >
                    {store.logoEmoji}
                  </div>
                  <div>
                    <div className="font-display font-bold text-base text-[#111827]">
                      {store.businessName}
                    </div>
                    <div className="text-xs text-[#6B7280]">
                      Collect {store.stampGoal} stamps · PIN {store.staffPin || '----'}
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                  {Array.from({ length: store.stampGoal }).map((_, idx) => {
                    const filled = idx < Math.min(4, store.stampGoal - 1);
                    return (
                      <div
                        key={idx}
                        className={`aspect-square rounded-xl flex items-center justify-center text-xs font-mono ${
                          filled
                            ? 'text-white'
                            : 'border border-dashed border-[#D1D5DB] bg-white text-[#9CA3AF]'
                        }`}
                        style={filled ? { backgroundColor: store.accentColor } : undefined}
                      >
                        {filled ? <Check className="w-3.5 h-3.5" /> : idx + 1}
                      </div>
                    );
                  })}
                </div>
                <div className="text-xs text-[#374151]">
                  Unlock reward: <strong>{store.rewardName}</strong>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: GAMIFIED REWARD STUDIO */}
        {activeTab === 'rewards' && (
          <div className="space-y-6 animate-slide-up">
            <div className="bg-white border border-[#E5E7EB] rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="font-display font-bold text-xl text-[#111827]">
                  Gamified reward studio
                </h2>
                <p className="text-sm text-[#6B7280] mt-0.5">
                  Configure the bonus game customers play upon completing a stamp card.
                </p>
              </div>
              <div className="flex items-center gap-1 p-1 bg-[#F3F4F6] rounded-xl self-start">
                <button
                  type="button"
                  onClick={() => onUpdateStore((prev) => ({ ...prev, gameMode: 'wheel' }))}
                  className={`px-3.5 py-2 text-xs font-semibold rounded-lg cursor-pointer ${
                    store.gameMode === 'wheel' ? 'bg-white text-[#111827] shadow-2xs' : 'text-[#4B5563]'
                  }`}
                >
                  Spin-the-Wheel
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateStore((prev) => ({ ...prev, gameMode: 'scratch' }))}
                  className={`px-3.5 py-2 text-xs font-semibold rounded-lg cursor-pointer ${
                    store.gameMode === 'scratch' ? 'bg-white text-[#111827] shadow-2xs' : 'text-[#4B5563]'
                  }`}
                >
                  Scratch Card
                </button>
              </div>
            </div>

            <div className="grid lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-8 bg-white border border-[#E5E7EB] rounded-2xl p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E5E7EB]">
                  <span className="text-sm font-semibold text-[#111827]">
                    Weighted prize pool ({store.prizes.length} slices)
                  </span>
                  <div className="flex items-center gap-3">
                    <span
                      className={`text-xs font-mono font-semibold tabular-nums ${
                        totalProbability === 100 ? 'text-[#059669]' : 'text-[#B45309]'
                      }`}
                    >
                      Total probability: {totalProbability}%
                    </span>
                    {totalProbability !== 100 && (
                      <button
                        type="button"
                        onClick={handleNormalizeProbabilities}
                        className="text-xs font-semibold text-[#111827] underline cursor-pointer"
                      >
                        Balance to 100%
                      </button>
                    )}
                  </div>
                </div>

                <div className="space-y-3">
                  {store.prizes.map((p) => (
                    <div
                      key={p.id}
                      className="grid sm:grid-cols-12 gap-3 items-center p-3 rounded-xl bg-[#FAF9F6] border border-[#E5E7EB]"
                    >
                      <div className="sm:col-span-6 flex items-center gap-2.5">
                        <span
                          className="w-4 h-4 rounded-md shrink-0"
                          style={{ backgroundColor: p.color }}
                        />
                        <input
                          type="text"
                          value={p.title}
                          onChange={(e) => handleUpdatePrize(p.id, { title: e.target.value })}
                          className="w-full bg-white px-3 py-1.5 rounded-lg border border-[#E5E7EB] text-sm font-medium text-[#111827]"
                        />
                      </div>
                      <div className="sm:col-span-2 flex items-center gap-1">
                        <input
                          type="number"
                          min={1}
                          max={100}
                          value={p.probability}
                          onChange={(e) =>
                            handleUpdatePrize(p.id, { probability: Math.max(1, Number(e.target.value)) })
                          }
                          className="w-full bg-white px-2.5 py-1.5 rounded-lg border border-[#E5E7EB] font-mono text-xs tabular-nums"
                        />
                        <span className="text-xs text-[#6B7280]">%</span>
                      </div>
                      <div className="sm:col-span-3 flex items-center gap-1">
                        <input
                          type="number"
                          min={1}
                          max={365}
                          value={p.expiryDays}
                          onChange={(e) =>
                            handleUpdatePrize(p.id, { expiryDays: Math.max(1, Number(e.target.value)) })
                          }
                          className="w-full bg-white px-2.5 py-1.5 rounded-lg border border-[#E5E7EB] font-mono text-xs tabular-nums"
                        />
                        <span className="text-xs text-[#6B7280] whitespace-nowrap">days</span>
                      </div>
                      <div className="sm:col-span-1 flex justify-end">
                        <button
                          type="button"
                          onClick={() => handleDeletePrize(p.id)}
                          disabled={store.prizes.length <= 2}
                          className="p-1.5 text-[#6B7280] hover:text-[#DC2626] disabled:opacity-30 cursor-pointer"
                          aria-label="Remove prize"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Add Prize Form */}
              <form
                onSubmit={handleAddPrize}
                className="lg:col-span-4 bg-white border border-[#E5E7EB] rounded-2xl p-6 space-y-4"
              >
                <h3 className="font-display font-bold text-base text-[#111827]">
                  Add new prize slice
                </h3>
                <div>
                  <label className="block text-xs font-semibold text-[#374151] mb-1">
                    Reward title
                  </label>
                  <input
                    type="text"
                    value={newPrizeTitle}
                    onChange={(e) => setNewPrizeTitle(e.target.value)}
                    placeholder="e.g., Free Iced Matcha"
                    className="w-full px-3.5 py-2 rounded-xl border border-[#E5E7EB] text-sm"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#374151] mb-1">
                      Win chance (%)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={newPrizeProb}
                      onChange={(e) => setNewPrizeProb(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl border border-[#E5E7EB] font-mono text-sm tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#374151] mb-1">
                      Expiry (days)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={365}
                      value={newPrizeExpiry}
                      onChange={(e) => setNewPrizeExpiry(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl border border-[#E5E7EB] font-mono text-sm tabular-nums"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl text-sm font-semibold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer hover:opacity-95"
                  style={{ backgroundColor: store.accentColor }}
                >
                  <Plus className="w-4 h-4" />
                  Add to Prize Pool
                </button>
              </form>
            </div>
          </div>
        )}

        {/* TAB 4: DIGITAL GIFT CARDS & PREPAID PASSES */}
        {activeTab === 'giftcards' && (
          <div className="grid lg:grid-cols-12 gap-8 items-start animate-slide-up">
            <form
              onSubmit={handleCreateGiftCard}
              className="lg:col-span-5 bg-white border border-[#E5E7EB] rounded-2xl p-6 space-y-4"
            >
              <h2 className="font-display font-bold text-lg text-[#111827]">
                Create gift card or prepaid pass
              </h2>
              <div className="flex items-center gap-1 p-1 bg-[#F3F4F6] rounded-xl">
                <button
                  type="button"
                  onClick={() => setGcType('prepaid_pass')}
                  className={`flex-1 py-2 text-xs font-semibold rounded-lg cursor-pointer ${
                    gcType === 'prepaid_pass' ? 'bg-white text-[#111827] shadow-2xs' : 'text-[#4B5563]'
                  }`}
                >
                  5+1 Prepaid Pass
                </button>
                <button
                  type="button"
                  onClick={() => setGcType('gift_card')}
                  className={`flex-1 py-2 text-xs font-semibold rounded-lg cursor-pointer ${
                    gcType === 'gift_card' ? 'bg-white text-[#111827] shadow-2xs' : 'text-[#4B5563]'
                  }`}
                >
                  Reloadable Gift Card
                </button>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#374151] mb-1">
                  Card title
                </label>
                <input
                  type="text"
                  value={gcTitle}
                  onChange={(e) => setGcTitle(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-[#E5E7EB] text-sm"
                  placeholder="e.g., Buy 5 Get 1 Coffee Pass"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#374151] mb-1">
                    Price ($)
                  </label>
                  <input
                    type="number"
                    min={5}
                    value={gcPrice}
                    onChange={(e) => setGcPrice(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-[#E5E7EB] font-mono text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#374151] mb-1">
                    Bonus ($)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={gcBonus}
                    onChange={(e) => setGcBonus(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-[#E5E7EB] font-mono text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#374151] mb-1">
                    {gcType === 'prepaid_pass' ? 'Total uses' : 'Valid days'}
                  </label>
                  <input
                    type="number"
                    min={gcType === 'prepaid_pass' ? 2 : 30}
                    value={gcType === 'prepaid_pass' ? gcUses : gcValidity}
                    onChange={(e) =>
                      gcType === 'prepaid_pass'
                        ? setGcUses(Number(e.target.value))
                        : setGcValidity(Number(e.target.value))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-[#E5E7EB] font-mono text-sm tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#374151] mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={gcDesc}
                  onChange={(e) => setGcDesc(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-[#E5E7EB] text-sm"
                />
              </div>

              <button
                type="submit"
                className="w-full py-2.5 rounded-xl text-sm font-semibold text-white cursor-pointer hover:opacity-95"
                style={{ backgroundColor: store.accentColor }}
              >
                Publish to Customer Wallet
              </button>
            </form>

            <div className="lg:col-span-7 space-y-5">
              {/* Live Draft Preview */}
              <div
                className="rounded-2xl p-6 text-white shadow-sm"
                style={{ backgroundColor: store.accentColor }}
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="text-xs opacity-85">
                      {gcType === 'prepaid_pass' ? 'Prepaid Pass Preview' : 'Digital Gift Card Preview'}
                    </div>
                    <h3 className="font-display text-2xl font-bold mt-1">
                      {gcTitle || 'Untitled Pass'}
                    </h3>
                    <p className="text-xs opacity-90 mt-1 max-w-md">{gcDesc}</p>
                  </div>
                  <span className="text-2xl">{store.logoEmoji}</span>
                </div>
                <div className="flex items-baseline justify-between mt-6 pt-4 border-t border-white/20">
                  <div className="font-mono text-2xl font-bold tabular-nums">
                    ${gcPrice}{' '}
                    <span className="text-xs font-sans font-normal opacity-85">
                      (Value ${gcPrice + gcBonus})
                    </span>
                  </div>
                  <span className="text-xs font-medium opacity-90">
                    {gcType === 'prepaid_pass' ? `${gcUses} uses` : `${gcValidity} days`}
                  </span>
                </div>
              </div>

              {/* Published Cards */}
              <div className="grid sm:grid-cols-2 gap-4">
                {store.giftCards.map((gc) => (
                  <div key={gc.id} className="bg-white border border-[#E5E7EB] rounded-2xl p-5 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between gap-2 text-xs text-[#6B7280]">
                        <span>{gc.type === 'prepaid_pass' ? 'Prepaid Pass' : 'Gift Card'}</span>
                        <span className="tabular-nums">{gc.soldCount} sold</span>
                      </div>
                      <h4 className="font-display font-bold text-base text-[#111827] mt-1">
                        {gc.title}
                      </h4>
                      <p className="text-xs text-[#4B5563] mt-1">{gc.description}</p>
                    </div>
                    <div className="flex items-baseline justify-between mt-4 pt-3 border-t border-[#F3F4F6]">
                      <span className="font-mono font-bold text-[#111827] tabular-nums">
                        ${gc.price}
                      </span>
                      <span className="text-xs font-semibold text-[#059669] tabular-nums">
                        Worth ${gc.balanceValue}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 5: SMART GROWTH AUTOMATIONS */}
        {activeTab === 'automations' && (
          <div className="grid md:grid-cols-2 gap-5 animate-slide-up">
            {[
              {
                key: 'slowHourBooster' as const,
                title: 'Slow-Hour 2x Stamp Booster',
                desc: 'Automatically award double stamps during quiet afternoon windows to fill empty seats.',
                meta: store.automations.slowHourWindow,
                editable: (
                  <input
                    type="text"
                    value={store.automations.slowHourWindow}
                    onChange={(e) =>
                      onUpdateStore((prev) => ({
                        ...prev,
                        automations: { ...prev.automations, slowHourWindow: e.target.value },
                      }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-[#E5E7EB] text-xs mt-3 bg-[#FAF9F6]"
                  />
                ),
              },
              {
                key: 'visitStreakMultiplier' as const,
                title: 'Visit Streak Multiplier',
                desc: `Reward regulars who visit ${store.automations.streakWeeksRequired} weeks in a row with +${store.automations.streakBonusStamps} bonus stamps.`,
                meta: `${store.automations.streakWeeksRequired} weeks = +${store.automations.streakBonusStamps} stamps`,
                editable: (
                  <div className="grid grid-cols-2 gap-2 mt-3">
                    <input
                      type="number"
                      min={2}
                      max={8}
                      value={store.automations.streakWeeksRequired}
                      onChange={(e) =>
                        onUpdateStore((prev) => ({
                          ...prev,
                          automations: {
                            ...prev.automations,
                            streakWeeksRequired: Number(e.target.value),
                          },
                        }))
                      }
                      className="px-3 py-2 rounded-xl border border-[#E5E7EB] text-xs font-mono bg-[#FAF9F6]"
                      aria-label="Weeks required"
                    />
                    <input
                      type="number"
                      min={1}
                      max={5}
                      value={store.automations.streakBonusStamps}
                      onChange={(e) =>
                        onUpdateStore((prev) => ({
                          ...prev,
                          automations: {
                            ...prev.automations,
                            streakBonusStamps: Number(e.target.value),
                          },
                        }))
                      }
                      className="px-3 py-2 rounded-xl border border-[#E5E7EB] text-xs font-mono bg-[#FAF9F6]"
                      aria-label="Bonus stamps"
                    />
                  </div>
                ),
              },
              {
                key: 'birthdayFreebie' as const,
                title: 'Automated Birthday Freebie',
                desc: 'Send a celebratory QR reward voucher automatically 24 hours before a member’s birthday.',
                meta: store.automations.birthdayRewardText,
                editable: (
                  <input
                    type="text"
                    value={store.automations.birthdayRewardText}
                    onChange={(e) =>
                      onUpdateStore((prev) => ({
                        ...prev,
                        automations: { ...prev.automations, birthdayRewardText: e.target.value },
                      }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-[#E5E7EB] text-xs mt-3 bg-[#FAF9F6]"
                  />
                ),
              },
              {
                key: 'autoReviewPrompt' as const,
                title: 'Auto-Google 5-Star Review Prompt',
                desc: 'Trigger a review popup right after customers unlock a reward inside the mobile wallet.',
                meta: `${store.automations.reviewPlatform} Review Booster`,
                editable: (
                  <div className="flex items-center gap-2 mt-3">
                    {(['Google', 'Yelp'] as const).map((plat) => (
                      <button
                        key={plat}
                        type="button"
                        onClick={() =>
                          onUpdateStore((prev) => ({
                            ...prev,
                            automations: { ...prev.automations, reviewPlatform: plat },
                          }))
                        }
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                          store.automations.reviewPlatform === plat
                            ? 'bg-[#111827] text-white border-[#111827]'
                            : 'bg-white text-[#4B5563] border-[#E5E7EB]'
                        }`}
                      >
                        {plat}
                      </button>
                    ))}
                  </div>
                ),
              },
            ].map((item) => {
              const enabled = store.automations[item.key];
              return (
                <div key={item.key} className="bg-white border border-[#E5E7EB] rounded-2xl p-6">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <h3 className="font-display font-bold text-base text-[#111827]">
                        {item.title}
                      </h3>
                      <p className="text-xs sm:text-sm text-[#4B5563] mt-1 leading-relaxed">
                        {item.desc}
                      </p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={enabled}
                      onClick={() =>
                        onUpdateStore((prev) => ({
                          ...prev,
                          automations: {
                            ...prev.automations,
                            [item.key]: !prev.automations[item.key],
                          },
                        }))
                      }
                      className={`w-12 h-7 rounded-full p-0.5 transition-colors shrink-0 cursor-pointer ${
                        enabled ? 'bg-[#059669]' : 'bg-[#D1D5DB]'
                      }`}
                    >
                      <span
                        className={`block w-6 h-6 rounded-full bg-white shadow-xs transition-transform ${
                          enabled ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>
                  <div className="pt-2">{item.editable}</div>
                </div>
              );
            })}
          </div>
        )}

        {/* TAB 6: PRINTABLE COUNTER QR POSTER & TABLE TENT GENERATOR */}
        {activeTab === 'poster' && (
          <div className="grid lg:grid-cols-12 gap-8 items-start animate-slide-up">
            <div className="lg:col-span-5 bg-white border border-[#E5E7EB] rounded-2xl p-6 space-y-4">
              <h2 className="font-display font-bold text-lg text-[#111827]">
                Counter QR poster generator
              </h2>
              <p className="text-xs sm:text-sm text-[#6B7280]">
                Customize your printable counter standee or table tent and export it in one click.
              </p>

              <div>
                <label className="block text-xs font-semibold text-[#374151] mb-1">
                  Poster headline
                </label>
                <input
                  type="text"
                  value={store.poster.headline}
                  onChange={(e) =>
                    onUpdateStore((prev) => ({
                      ...prev,
                      poster: { ...prev.poster, headline: e.target.value },
                    }))
                  }
                  className="w-full px-3.5 py-2 rounded-xl border border-[#E5E7EB] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#374151] mb-1">
                  Offer subline
                </label>
                <input
                  type="text"
                  value={store.poster.subline}
                  onChange={(e) =>
                    onUpdateStore((prev) => ({
                      ...prev,
                      poster: { ...prev.poster, subline: e.target.value },
                    }))
                  }
                  className="w-full px-3.5 py-2 rounded-xl border border-[#E5E7EB] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#374151] mb-1">
                  Table / counter placement label
                </label>
                <input
                  type="text"
                  value={store.poster.counterLabel}
                  onChange={(e) =>
                    onUpdateStore((prev) => ({
                      ...prev,
                      poster: { ...prev.poster, counterLabel: e.target.value },
                    }))
                  }
                  className="w-full px-3.5 py-2 rounded-xl border border-[#E5E7EB] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#374151] mb-1">
                  Footer note (e.g., Wi-Fi details)
                </label>
                <input
                  type="text"
                  value={store.poster.wifiNote}
                  onChange={(e) =>
                    onUpdateStore((prev) => ({
                      ...prev,
                      poster: { ...prev.poster, wifiNote: e.target.value },
                    }))
                  }
                  className="w-full px-3.5 py-2 rounded-xl border border-[#E5E7EB] text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="py-2.5 px-4 rounded-xl bg-[#111827] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer hover:bg-[#1F2937]"
                >
                  <Printer className="w-4 h-4" />
                  Print Poster
                </button>
                <button
                  type="button"
                  onClick={handleDownloadPoster}
                  className="py-2.5 px-4 rounded-xl text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer hover:opacity-95"
                  style={{ backgroundColor: store.accentColor }}
                >
                  <Download className="w-4 h-4" />
                  Download PNG
                </button>
              </div>
            </div>

            {/* Live Printable Standee Preview */}
            <div className="lg:col-span-7 flex justify-center">
              <div
                id="stamply-print-poster"
                className="w-full max-w-[400px] bg-white border border-[#E5E7EB] rounded-3xl overflow-hidden shadow-md text-center"
              >
                <div className="h-3" style={{ backgroundColor: store.accentColor }} />
                <div className="p-8 space-y-5">
                  <div className="flex flex-col items-center gap-2">
                    <div
                      className="w-12 h-12 rounded-2xl flex items-center justify-center text-2xl text-white"
                      style={{ backgroundColor: store.accentColor }}
                    >
                      {store.logoEmoji}
                    </div>
                    <div className="font-display font-extrabold text-2xl text-[#111827]">
                      {store.businessName}
                    </div>
                    <div className="text-xs font-medium text-[#6B7280]">
                      {store.poster.counterLabel}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <h3 className="font-display font-bold text-lg text-[#111827] leading-snug">
                      {store.poster.headline}
                    </h3>
                    <p className="text-sm text-[#4B5563]">{store.poster.subline}</p>
                  </div>

                  <div
                    ref={qrContainerRef}
                    className="mx-auto w-fit bg-[#FAF9F6] border border-[#E5E7EB] rounded-2xl p-5"
                  >
                    <QRCodeSVG
                      value={`https://stamply.app/wallet/${store.presetId}`}
                      size={180}
                      fgColor="#111827"
                      bgColor="#FAF9F6"
                    />
                  </div>

                  <div className="text-xs text-[#4B5563] pt-1">{store.poster.wifiNote}</div>

                  <div className="pt-4 border-t border-[#F3F4F6] flex items-center justify-center gap-2">
                    <StamplyLogo size={20} accentColor={store.accentColor} />
                    <span className="text-xs font-semibold text-[#374151]">
                      Zero app download · Powered by Stamply
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* WhatsApp / SMS Win-Back Campaign Drawer */}
      {winBackOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex justify-end">
          <div className="bg-white w-full max-w-md h-full shadow-2xl border-l border-[#E5E7EB] flex flex-col animate-slide-up">
            <div className="px-6 py-4 border-b border-[#E5E7EB] flex items-center justify-between">
              <div>
                <h3 className="font-display font-bold text-lg text-[#111827]">
                  30-Day Win-Back Campaign
                </h3>
                <p className="text-xs text-[#6B7280]">
                  Re-engage inactive regulars in one tap
                </p>
              </div>
              <button
                type="button"
                onClick={() => setWinBackOpen(false)}
                className="p-2 rounded-lg text-[#6B7280] hover:bg-[#F3F4F6] cursor-pointer"
                aria-label="Close drawer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 flex-1 overflow-y-auto space-y-5">
              <div>
                <span className="block text-xs font-semibold text-[#374151] mb-2">
                  Delivery channel
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {(['WhatsApp', 'SMS'] as const).map((ch) => (
                    <button
                      key={ch}
                      type="button"
                      onClick={() => setWinBackChannel(ch)}
                      className={`py-2.5 rounded-xl border text-xs font-semibold cursor-pointer ${
                        winBackChannel === ch
                          ? 'border-[#059669] bg-[#ECFDF5] text-[#065F46]'
                          : 'border-[#E5E7EB] text-[#4B5563]'
                      }`}
                    >
                      {ch}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#374151] mb-1.5">
                  Message template
                </label>
                <textarea
                  rows={4}
                  value={winBackMessage}
                  onChange={(e) => setWinBackMessage(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E5E7EB] text-sm"
                />
              </div>

              <div>
                <span className="block text-xs font-semibold text-[#374151] mb-2">
                  Inactive customers (30+ days)
                </span>
                <div className="space-y-2">
                  {inactiveCustomers.map((c) => {
                    const checked = selectedWinBackIds.includes(c.id);
                    return (
                      <label
                        key={c.id}
                        className="flex items-center justify-between gap-3 p-3 rounded-xl border border-[#E5E7EB] bg-[#FAF9F6] cursor-pointer"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setSelectedWinBackIds((prev) => [...prev, c.id]);
                              } else {
                                setSelectedWinBackIds((prev) => prev.filter((id) => id !== c.id));
                              }
                            }}
                            className="w-4 h-4 accent-[#059669]"
                          />
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-[#111827] truncate">
                              {c.name}
                            </div>
                            <div className="text-xs text-[#6B7280] truncate">{c.contact}</div>
                          </div>
                        </div>
                        <span className="text-xs font-mono text-[#B45309] shrink-0 tabular-nums">
                          {c.daysSinceLastVisit}d ago
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="p-6 border-t border-[#E5E7EB]">
              <button
                type="button"
                disabled={selectedWinBackIds.length === 0}
                onClick={handleDispatchWinBack}
                className="w-full py-3 rounded-xl text-sm font-semibold text-white inline-flex items-center justify-center gap-2 disabled:opacity-40 cursor-pointer hover:opacity-95"
                style={{ backgroundColor: store.accentColor }}
              >
                <Send className="w-4 h-4" />
                Send {winBackChannel} to {selectedWinBackIds.length} Customer
                {selectedWinBackIds.length === 1 ? '' : 's'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
