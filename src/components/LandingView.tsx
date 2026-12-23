import { useMemo, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  ArrowRight,
  Check,
  Copy,
  CreditCard,
  Flame,
  Gift,
  MessageCircle,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Star,
  X,
} from 'lucide-react';
import type {
  AppView,
  IndustryPresetId,
  PricingPlanId,
  RoiCurrency,
  StoreConfig,
  WalletCustomerState,
} from '../types/stamply';
import { fireMiniStampBurst, fireRewardConfetti } from '../lib/confetti';
import { PresetStrip } from './PresetStrip';
import { StamplyLogo } from './StamplyLogo';

interface LandingViewProps {
  store: StoreConfig;
  wallet: WalletCustomerState;
  activePreset: IndustryPresetId;
  pricingCurrency: 'USD' | 'INR';
  pricingBilling: 'monthly' | 'annual';
  activeSubscriptionPlan: PricingPlanId;
  onSelectPreset: (preset: IndustryPresetId) => void;
  onSelectView: (view: AppView) => void;
  onQuickStampPunch: () => void;
  onResetSimulatorStamps: () => void;
  onChangeCurrency: (currency: 'USD' | 'INR') => void;
  onChangeBilling: (billing: 'monthly' | 'annual') => void;
  onUpgradePlan: (plan: PricingPlanId, businessName: string, email: string) => void;
}

const CURRENCY_CONFIG: Record<
  RoiCurrency,
  { symbol: string; rateFromUsd: number; minAov: number; maxAov: number; stepAov: number; defaultAov: number }
> = {
  USD: { symbol: '$', rateFromUsd: 1, minAov: 4, maxAov: 120, stepAov: 1, defaultAov: 14 },
  INR: { symbol: '₹', rateFromUsd: 84, minAov: 150, maxAov: 5000, stepAov: 50, defaultAov: 450 },
  EUR: { symbol: '€', rateFromUsd: 0.92, minAov: 4, maxAov: 110, stepAov: 1, defaultAov: 13 },
  GBP: { symbol: '£', rateFromUsd: 0.79, minAov: 4, maxAov: 95, stepAov: 1, defaultAov: 11 },
  AED: { symbol: 'AED ', rateFromUsd: 3.67, minAov: 15, maxAov: 450, stepAov: 5, defaultAov: 55 },
};

const PLAN_PRICES = {
  starter: { usdMonthly: 0, inrMonthly: 0 },
  growth: { usdMonthly: 19, inrMonthly: 799 },
  pro: { usdMonthly: 49, inrMonthly: 1999 },
};

const MERCHANT_UPI_ID = '9409607351@fam';
const MERCHANT_WHATSAPP_DIGITS = '919409607351';

const PLANS: {
  id: PricingPlanId;
  name: string;
  audience: string;
  limits: string[];
  featured?: boolean;
}[] = [
  {
    id: 'starter',
    name: 'Starter',
    audience: 'For single-counter pop-ups & new shops',
    limits: [
      'Up to 150 active wallet members',
      'QR stamp card & printable standee',
      '4-digit Staff Verification PIN',
      'Basic repeat-visit summary',
    ],
  },
  {
    id: 'growth',
    name: 'Growth',
    audience: 'For busy cafes, salons & bakeries',
    featured: true,
    limits: [
      'Up to 2,500 active wallet members',
      'Spin-the-Wheel & Scratch Card games',
      'Digital gift cards & 5+1 prepaid passes',
      'WhatsApp & SMS 30-day win-back flows',
      '6 customer languages incl. Hindi & Arabic',
    ],
  },
  {
    id: 'pro',
    name: 'Pro Multi-Location',
    audience: 'For growing chains & wellness studios',
    limits: [
      'Unlimited members & up to 10 locations',
      'Custom brand domain & zero Stamply footer',
      'Slow-hour 2x & streak bonus automations',
      'Auto-Google 5-Star review routing',
      'Priority onboarding & CSV/API export',
    ],
  },
];

export function LandingView({
  store,
  wallet,
  activePreset,
  pricingCurrency,
  pricingBilling,
  activeSubscriptionPlan,
  onSelectPreset,
  onSelectView,
  onQuickStampPunch,
  onResetSimulatorStamps,
  onChangeCurrency,
  onChangeBilling,
  onUpgradePlan,
}: LandingViewProps) {
  const [lastPunchIndex, setLastPunchIndex] = useState<number | null>(null);
  const [cardBounce, setCardBounce] = useState(false);

  // ROI Calculator state
  const [roiCurrency, setRoiCurrency] = useState<RoiCurrency>('USD');
  const [aov, setAov] = useState<number>(CURRENCY_CONFIG.USD.defaultAov);
  const [monthlyFootfall, setMonthlyFootfall] = useState<number>(1800);
  const [repeatLiftPct, setRepeatLiftPct] = useState<number>(22);

  // Checkout Modal state
  const [checkoutPlan, setCheckoutPlan] = useState<PricingPlanId | null>(null);
  const [checkoutBusiness, setCheckoutBusiness] = useState<string>(store.businessName);
  const [checkoutEmail, setCheckoutEmail] = useState<string>('owner@' + store.businessName.toLowerCase().replace(/[^a-z0-9]/g, '') + '.com');
  const [checkoutPaymentMethod, setCheckoutPaymentMethod] = useState<'card' | 'upi'>('upi');
  const [checkoutMode, setCheckoutMode] = useState<'paid' | 'trial'>('paid');
  const [copiedUpi, setCopiedUpi] = useState<boolean>(false);
  const [checkoutSuccess, setCheckoutSuccess] = useState<boolean>(false);
  const [checkoutError, setCheckoutError] = useState<string>('');

  const handleRoiCurrencyChange = (next: RoiCurrency) => {
    setRoiCurrency(next);
    setAov(CURRENCY_CONFIG[next].defaultAov);
  };

  const roiStats = useMemo(() => {
    const extraMonthlyVisits = Math.round(monthlyFootfall * (repeatLiftPct / 100));
    const extraAnnualRevenue = extraMonthlyVisits * aov * 12;
    const planAnnualCost =
      roiCurrency === 'INR'
        ? Math.round(PLAN_PRICES.growth.inrMonthly * 0.8) * 12
        : Math.round(PLAN_PRICES.growth.usdMonthly * 0.8 * CURRENCY_CONFIG[roiCurrency].rateFromUsd) * 12;
    const roiMultiple = planAnnualCost > 0 ? Math.max(1, Math.round(extraAnnualRevenue / planAnnualCost)) : 0;
    return { extraMonthlyVisits, extraAnnualRevenue, roiMultiple };
  }, [aov, monthlyFootfall, repeatLiftPct, roiCurrency]);

  const formatMoney = (val: number, cur: RoiCurrency) => {
    const sym = CURRENCY_CONFIG[cur].symbol;
    const locale = cur === 'INR' ? 'en-IN' : 'en-US';
    return `${sym}${Math.round(val).toLocaleString(locale)}`;
  };

  const getPlanDisplayPrice = (planId: PricingPlanId) => {
    const raw = pricingCurrency === 'USD' ? PLAN_PRICES[planId].usdMonthly : PLAN_PRICES[planId].inrMonthly;
    const discounted = pricingBilling === 'annual' ? Math.round(raw * 0.8) : raw;
    if (pricingCurrency === 'USD') {
      return `$${discounted}`;
    }
    return `₹${discounted.toLocaleString('en-IN')}`;
  };

  const getPlanAmountDueInr = (planId: PricingPlanId) => {
    const rawMonthly = PLAN_PRICES[planId].inrMonthly;
    if (rawMonthly === 0) return 0;
    return pricingBilling === 'annual' ? Math.round(rawMonthly * 0.8) * 12 : rawMonthly;
  };

  const handleCopyUpi = async () => {
    try {
      await navigator.clipboard.writeText(MERCHANT_UPI_ID);
    } catch {
      // Fallback ignored in restricted clipboard contexts
    }
    setCopiedUpi(true);
    setTimeout(() => setCopiedUpi(false), 2000);
  };

  const handleSimulatedScan = () => {
    const isCompleting = wallet.currentStamps + 1 >= store.stampGoal;
    const nextIdx = Math.min(store.stampGoal - 1, wallet.currentStamps);
    onQuickStampPunch();
    setLastPunchIndex(nextIdx);
    setCardBounce(true);
    setTimeout(() => setCardBounce(false), 320);
    if (isCompleting) {
      fireRewardConfetti(store.accentColor);
    } else {
      fireMiniStampBurst(store.accentColor);
    }
  };

  const handleOpenCheckout = (planId: PricingPlanId) => {
    setCheckoutPlan(planId);
    setCheckoutBusiness(store.businessName);
    setCheckoutPaymentMethod(pricingCurrency === 'INR' ? 'upi' : 'card');
    setCheckoutMode('paid');
    setCopiedUpi(false);
    setCheckoutSuccess(false);
    setCheckoutError('');
  };

  const handleStartFreeTrial = () => {
    if (!checkoutPlan) return;
    const shopName = checkoutBusiness.trim() || store.businessName;
    const safeEmail = checkoutEmail.trim().includes('@')
      ? checkoutEmail.trim()
      : 'owner@' + shopName.toLowerCase().replace(/[^a-z0-9]/g, '') + '.com';
    setCheckoutMode('trial');
    onUpgradePlan(checkoutPlan, shopName, safeEmail);
    setCheckoutSuccess(true);
    fireRewardConfetti(store.accentColor);
  };

  const handleConfirmCheckout = (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkoutPlan) return;
    if (!checkoutBusiness.trim() || !checkoutEmail.includes('@')) {
      setCheckoutError('Please enter your business name and a valid email address.');
      return;
    }
    setCheckoutMode('paid');
    onUpgradePlan(checkoutPlan, checkoutBusiness.trim(), checkoutEmail.trim());
    setCheckoutSuccess(true);
    fireRewardConfetti(store.accentColor);
  };

  const stampsLeft = Math.max(0, store.stampGoal - wallet.currentStamps);
  const progressPct = Math.min(100, Math.round((wallet.currentStamps / store.stampGoal) * 100));
  const vipTier = wallet.totalVisits >= 18 ? 'Gold' : wallet.totalVisits >= 8 ? 'Silver' : 'Bronze';

  return (
    <div className="bg-[#FAF9F6]">
      <PresetStrip
        activePreset={activePreset}
        onSelectPreset={onSelectPreset}
        rightLabel={`Previewing ${store.businessName} · ${store.city}, ${store.country}`}
      />

      {/* Hero Section with Live Smartphone Wallet Preview & Scan-to-Earn Simulator */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-12 pb-16 lg:pt-16 lg:pb-22">
        <div className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left copy column */}
          <div className="lg:col-span-6 space-y-7">
            <p className="text-sm font-medium text-[#4B5563]">
              {store.categoryLabel} · Zero app download · Works in 6 languages
            </p>

            <h1
              className="font-display font-extrabold tracking-tight text-[#111827] leading-[1.08]"
              style={{ fontSize: 'clamp(2.4rem, 4.4vw, 3.85rem)', textWrap: 'balance' }}
            >
              Turn first-time visitors into regulars with Stamply
            </h1>

            <p className="text-base sm:text-lg text-[#4B5563] leading-relaxed max-w-xl">
              Launch tactile QR stamp cards, spin-the-wheel bonuses, digital gift cards, and automated WhatsApp win-backs in under 60 seconds. Built for cafes, salons, bakeries, gyms, and retail stores worldwide.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => onSelectView('wallet')}
                className="px-6 py-3.5 rounded-2xl text-sm font-semibold text-white shadow-sm hover:opacity-95 active:scale-[0.98] transition-all inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
                style={{ backgroundColor: store.accentColor }}
              >
                Try Live Demo
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onSelectView('merchant')}
                className="px-6 py-3.5 rounded-2xl text-sm font-semibold text-[#111827] bg-white border border-[#E5E7EB] hover:bg-[#F9FAFB] active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
              >
                Open Merchant Studio
              </button>
            </div>

            {/* Proof metrics strip */}
            <div className="grid grid-cols-3 gap-4 pt-6 border-t border-[#E5E7EB]">
              <div>
                <div className="font-display text-2xl sm:text-3xl font-bold text-[#111827] tabular-nums">
                  +34%
                </div>
                <p className="text-xs text-[#6B7280] mt-0.5">Repeat visits in 60 days</p>
              </div>
              <div>
                <div className="font-display text-2xl sm:text-3xl font-bold text-[#111827] tabular-nums">
                  60 sec
                </div>
                <p className="text-xs text-[#6B7280] mt-0.5">Average store setup</p>
              </div>
              <div>
                <div className="font-display text-2xl sm:text-3xl font-bold text-[#111827] tabular-nums">
                  2,146
                </div>
                <p className="text-xs text-[#6B7280] mt-0.5">Active local venues</p>
              </div>
            </div>
          </div>

          {/* Right interactive simulator + phone wallet preview */}
          <div className="lg:col-span-6">
            <div className="grid sm:grid-cols-12 gap-5 items-center">
              {/* Counter QR Simulator Card */}
              <div className="sm:col-span-5 bg-white border border-[#E5E7EB] rounded-2xl p-5 shadow-xs space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#111827]">Counter QR Simulator</span>
                  <button
                    type="button"
                    onClick={onResetSimulatorStamps}
                    title="Reset demo stamps"
                    className="p-1.5 text-[#6B7280] hover:text-[#111827] rounded-lg hover:bg-[#F3F4F6] transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleSimulatedScan}
                  className="w-full group bg-[#FAF9F6] border border-[#E5E7EB] hover:border-[#059669] rounded-2xl p-4 flex flex-col items-center justify-center gap-3 transition-all cursor-pointer active:scale-[0.98]"
                >
                  <div className="bg-white p-3 rounded-xl border border-[#E5E7EB] shadow-2xs group-hover:scale-[1.03] transition-transform">
                    <QRCodeSVG
                      value={`https://stamply.app/s/${store.presetId}`}
                      size={112}
                      fgColor="#111827"
                      bgColor="#FFFFFF"
                    />
                  </div>
                  <div className="text-center">
                    <span
                      className="text-xs font-bold block"
                      style={{ color: store.accentColor }}
                    >
                      Tap to simulate scan
                    </span>
                    <span className="text-[11px] text-[#6B7280] block mt-0.5">
                      {store.poster.counterLabel}
                    </span>
                  </div>
                </button>

                <p className="text-xs text-[#6B7280] leading-relaxed">
                  Click the QR standee above to watch a verified stamp punch live into the wallet preview.
                </p>
              </div>

              {/* Smartphone Wallet Preview */}
              <div className="sm:col-span-7">
                <div
                  className={`mx-auto max-w-[300px] bg-[#111827] rounded-[2.25rem] p-2.5 shadow-xl ${
                    cardBounce ? 'animate-card-bounce' : ''
                  }`}
                >
                  <div className="bg-[#FAF9F6] rounded-[1.75rem] overflow-hidden">
                    {/* Top notch bar */}
                    <div className="px-5 pt-3 pb-2 flex items-center justify-between text-[11px] font-medium text-[#4B5563]">
                      <span className="font-mono tabular-nums">9:41</span>
                      <div className="w-16 h-4 bg-[#111827] rounded-full" />
                      <Smartphone className="w-3.5 h-3.5" />
                    </div>

                    {/* Wallet Card Inside Phone */}
                    <div className="px-4 pb-5 pt-2 space-y-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <div
                            className="w-8 h-8 rounded-xl flex items-center justify-center text-base shrink-0 text-white"
                            style={{ backgroundColor: store.accentColor }}
                          >
                            {store.logoEmoji}
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-[#111827] truncate">
                              {store.businessName}
                            </div>
                            <div className="text-[10px] text-[#6B7280] truncate">
                              {vipTier} VIP · {wallet.name}
                            </div>
                          </div>
                        </div>
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#B45309] shrink-0 tabular-nums">
                          <Flame className="w-3.5 h-3.5 fill-[#F59E0B] text-[#F59E0B]" />
                          {wallet.streakWeeks}w
                        </span>
                      </div>

                      {/* Tactile Stamp Card */}
                      <div className="bg-white border border-[#E5E7EB] rounded-2xl p-3.5 space-y-3">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-xs font-semibold text-[#111827]">
                            Loyalty Card
                          </span>
                          <span className="text-xs font-mono font-semibold text-[#111827] tabular-nums">
                            {Math.min(wallet.currentStamps, store.stampGoal)} / {store.stampGoal}
                          </span>
                        </div>

                        {/* Stamp Grid */}
                        <div className="grid grid-cols-4 gap-2">
                          {Array.from({ length: store.stampGoal }).map((_, idx) => {
                            const filled = idx < wallet.currentStamps;
                            const isJustPunched = lastPunchIndex === idx && filled;
                            return (
                              <div
                                key={idx}
                                className={`aspect-square rounded-xl flex items-center justify-center border transition-all ${
                                  filled
                                    ? 'border-transparent text-white shadow-2xs'
                                    : 'border-dashed border-[#D1D5DB] bg-[#FAF9F6] text-[#9CA3AF]'
                                } ${isJustPunched ? 'animate-stamp-punch' : ''}`}
                                style={filled ? { backgroundColor: store.accentColor } : undefined}
                              >
                                {filled ? (
                                  <Check className="w-4 h-4 stroke-[2.7]" />
                                ) : idx === store.stampGoal - 1 ? (
                                  <Gift className="w-3.5 h-3.5 text-[#F59E0B]" />
                                ) : (
                                  <span className="text-[10px] font-mono tabular-nums">
                                    {idx + 1}
                                  </span>
                                )}
                              </div>
                            );
                          })}
                        </div>

                        <div className="w-full h-1.5 bg-[#F3F4F6] rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{
                              width: `${progressPct}%`,
                              backgroundColor: store.accentColor,
                            }}
                          />
                        </div>

                        <p className="text-[11px] text-[#4B5563]">
                          {stampsLeft === 0 ? (
                            <span className="font-semibold text-[#059669]">
                              Reward unlocked: {store.rewardName}
                            </span>
                          ) : (
                            <span>
                              <strong className="text-[#111827] tabular-nums">{stampsLeft}</strong>{' '}
                              more {store.stampLabel}s for {store.rewardName}
                            </span>
                          )}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => onSelectView('wallet')}
                        className="w-full py-2.5 rounded-xl text-xs font-semibold text-white cursor-pointer hover:opacity-95 transition-opacity"
                        style={{ backgroundColor: store.accentColor }}
                      >
                        {stampsLeft === 0 ? 'Play Bonus Game in Wallet' : 'Open Full Customer Wallet'}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Industry Visual Showcase (Uses our 4 generated photography assets) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-18">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#111827] tracking-tight">
              Built for every local counter
            </h2>
            <p className="text-sm sm:text-base text-[#4B5563] mt-1">
              Click any venue preset to switch the entire app theme, rewards, and customer dataset instantly.
            </p>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {(
            [
              {
                id: 'coffee' as const,
                title: 'Specialty Coffee Shop',
                venue: 'Hearthstone Coffee',
                stat: '+34% morning repeat rate',
                img: '/src/assets/images/preset_coffee_hero_1797970167152.jpg',
              },
              {
                id: 'salon' as const,
                title: 'Hair & Beauty Salon',
                venue: 'Atelier Lumière',
                stat: '74% rebooking within 45 days',
                img: '/src/assets/images/preset_salon_studio_1797970168282.jpg',
              },
              {
                id: 'bakery' as const,
                title: 'Craft Bakery',
                venue: 'Brioche & Rye',
                stat: '98 prepaid sourdough passes sold',
                img: '/src/assets/images/preset_craft_bakery_1797970166942.jpg',
              },
              {
                id: 'fitness' as const,
                title: 'Fitness Studio',
                venue: 'Pulseform Studio',
                stat: '81% active streak retention',
                img: '/src/assets/images/preset_fitness_studio_1797970167663.jpg',
              },
            ]
          ).map((item) => {
            const isSelected = activePreset === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectPreset(item.id)}
                className={`group text-left bg-white rounded-2xl overflow-hidden border transition-all cursor-pointer ${
                  isSelected
                    ? 'border-[#111827] shadow-sm'
                    : 'border-[#E5E7EB] hover:border-[#9CA3AF]'
                }`}
              >
                <div className="aspect-[4/3] w-full overflow-hidden bg-[#F3F4F6] relative">
                  <img
                    src={item.img}
                    alt={`${item.venue} — ${item.title}`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                  />
                  <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/55 to-transparent" />
                  <span className="absolute bottom-2.5 left-3 text-xs font-semibold text-white">
                    {isSelected ? 'Active preset' : 'Switch preset'}
                  </span>
                </div>
                <div className="p-4">
                  <div className="font-display font-bold text-sm text-[#111827]">
                    {item.title}
                  </div>
                  <div className="text-xs text-[#6B7280] mt-0.5">{item.venue}</div>
                  <div className="text-xs font-medium text-[#059669] mt-2 tabular-nums">
                    {item.stat}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Multi-Currency ROI Calculator */}
      <section className="border-y border-[#E5E7EB] bg-white py-18">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#111827] tracking-tight">
                Calculate your repeat-customer revenue
              </h2>
              <p className="text-sm sm:text-base text-[#4B5563] mt-1">
                Slide your shop metrics to estimate additional annual revenue in your local currency.
              </p>
            </div>

            <div className="flex items-center gap-1 p-1 bg-[#F3F4F6] rounded-xl self-start md:self-auto">
              {(['USD', 'INR', 'EUR', 'GBP', 'AED'] as RoiCurrency[]).map((cur) => (
                <button
                  key={cur}
                  type="button"
                  onClick={() => handleRoiCurrencyChange(cur)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                    roiCurrency === cur
                      ? 'bg-white text-[#111827] shadow-2xs'
                      : 'text-[#4B5563] hover:text-[#111827]'
                  }`}
                >
                  {cur}
                </button>
              ))}
            </div>
          </div>

          <div className="grid lg:grid-cols-12 gap-8 items-stretch">
            <div className="lg:col-span-7 space-y-7 bg-[#FAF9F6] border border-[#E5E7EB] rounded-2xl p-6 sm:p-8">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label htmlFor="roi-aov" className="text-sm font-semibold text-[#111827]">
                    Average order value
                  </label>
                  <span className="font-mono text-base font-semibold text-[#111827] tabular-nums">
                    {formatMoney(aov, roiCurrency)}
                  </span>
                </div>
                <input
                  id="roi-aov"
                  type="range"
                  className="w-full stamply-range"
                  style={{ ['--slider-accent' as string]: store.accentColor }}
                  min={CURRENCY_CONFIG[roiCurrency].minAov}
                  max={CURRENCY_CONFIG[roiCurrency].maxAov}
                  step={CURRENCY_CONFIG[roiCurrency].stepAov}
                  value={aov}
                  onChange={(e) => setAov(Number(e.target.value))}
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label htmlFor="roi-footfall" className="text-sm font-semibold text-[#111827]">
                    Monthly footfall (transactions)
                  </label>
                  <span className="font-mono text-base font-semibold text-[#111827] tabular-nums">
                    {monthlyFootfall.toLocaleString('en-US')}
                  </span>
                </div>
                <input
                  id="roi-footfall"
                  type="range"
                  className="w-full stamply-range"
                  style={{ ['--slider-accent' as string]: store.accentColor }}
                  min={300}
                  max={8000}
                  step={100}
                  value={monthlyFootfall}
                  onChange={(e) => setMonthlyFootfall(Number(e.target.value))}
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label htmlFor="roi-lift" className="text-sm font-semibold text-[#111827]">
                    Expected repeat visit lift
                  </label>
                  <span className="font-mono text-base font-semibold text-[#111827] tabular-nums">
                    +{repeatLiftPct}%
                  </span>
                </div>
                <input
                  id="roi-lift"
                  type="range"
                  className="w-full stamply-range"
                  style={{ ['--slider-accent' as string]: store.accentColor }}
                  min={5}
                  max={45}
                  step={1}
                  value={repeatLiftPct}
                  onChange={(e) => setRepeatLiftPct(Number(e.target.value))}
                />
                <p className="text-xs text-[#6B7280] mt-2">
                  Stamply merchants typically observe 18%–34% repeat lift within 60 days using streaks and 30-day win-backs.
                </p>
              </div>
            </div>

            <div className="lg:col-span-5 bg-[#111827] text-white rounded-2xl p-6 sm:p-8 flex flex-col justify-between">
              <div className="space-y-2">
                <span className="text-xs font-medium text-[#D1D5DB]">
                  Projected extra annual revenue
                </span>
                <div className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight tabular-nums text-[#FDE68A]">
                  {formatMoney(roiStats.extraAnnualRevenue, roiCurrency)}
                </div>
                <p className="text-sm text-[#D1D5DB] pt-1">
                  Based on{' '}
                  <strong className="text-white tabular-nums">
                    +{roiStats.extraMonthlyVisits.toLocaleString('en-US')}
                  </strong>{' '}
                  additional repeat visits each month.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-4 pt-6 mt-8 border-t border-white/15">
                <div>
                  <span className="text-xs text-[#D1D5DB]">Estimated ROI</span>
                  <div className="font-display text-2xl font-bold text-white tabular-nums mt-0.5">
                    {roiStats.roiMultiple}x
                  </div>
                </div>
                <div>
                  <span className="text-xs text-[#D1D5DB]">Break-even visits</span>
                  <div className="font-display text-2xl font-bold text-white tabular-nums mt-0.5">
                    {Math.max(
                      1,
                      Math.ceil(
                        ((roiCurrency === 'INR'
                          ? PLAN_PRICES.growth.inrMonthly
                          : PLAN_PRICES.growth.usdMonthly * CURRENCY_CONFIG[roiCurrency].rateFromUsd) /
                          Math.max(1, aov))
                      )
                    )}{' '}
                    / mo
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleOpenCheckout('growth')}
                className="mt-6 w-full py-3 rounded-xl text-sm font-semibold text-[#111827] bg-[#F59E0B] hover:bg-[#FBBF24] transition-colors cursor-pointer"
              >
                Start Free &amp; Lock In Growth Plan
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 3-Tier SaaS Pricing Table */}
      <section id="pricing" className="max-w-7xl mx-auto px-4 sm:px-6 py-18">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#111827] tracking-tight">
              Simple, transparent global pricing
            </h2>
            <p className="text-sm sm:text-base text-[#4B5563] mt-1">
              Start free at your counter. Upgrade when your loyalty base grows.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* USD / INR Switcher */}
            <div className="flex items-center gap-1 p-1 bg-white border border-[#E5E7EB] rounded-xl">
              {(['USD', 'INR'] as const).map((cur) => (
                <button
                  key={cur}
                  type="button"
                  onClick={() => onChangeCurrency(cur)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                    pricingCurrency === cur
                      ? 'bg-[#111827] text-white'
                      : 'text-[#4B5563] hover:text-[#111827]'
                  }`}
                >
                  {cur === 'USD' ? 'USD ($)' : 'INR (₹)'}
                </button>
              ))}
            </div>

            {/* Monthly / Annual Switcher */}
            <div className="flex items-center gap-1 p-1 bg-white border border-[#E5E7EB] rounded-xl">
              <button
                type="button"
                onClick={() => onChangeBilling('monthly')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                  pricingBilling === 'monthly'
                    ? 'bg-[#111827] text-white'
                    : 'text-[#4B5563] hover:text-[#111827]'
                }`}
              >
                Monthly
              </button>
              <button
                type="button"
                onClick={() => onChangeBilling('annual')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                  pricingBilling === 'annual'
                    ? 'bg-[#059669] text-white'
                    : 'text-[#4B5563] hover:text-[#111827]'
                }`}
              >
                Annual (Save 20%)
              </button>
            </div>
          </div>
        </div>

        <div className="grid md:grid-cols-3 gap-6 items-stretch">
          {PLANS.map((plan) => {
            const isCurrent = activeSubscriptionPlan === plan.id;
            return (
              <div
                key={plan.id}
                className={`bg-white rounded-2xl p-6 sm:p-7 flex flex-col justify-between border ${
                  plan.featured
                    ? 'border-[#059669] shadow-sm'
                    : 'border-[#E5E7EB]'
                }`}
              >
                <div>
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="font-display text-xl font-bold text-[#111827]">
                      {plan.name}
                    </h3>
                    {plan.featured ? (
                      <span className="text-xs font-semibold text-[#059669]">
                        Most popular
                      </span>
                    ) : isCurrent ? (
                      <span className="text-xs font-semibold text-[#4B5563]">
                        Current plan
                      </span>
                    ) : null}
                  </div>
                  <p className="text-sm text-[#6B7280] mt-1">{plan.audience}</p>

                  <div className="mt-6 flex items-baseline gap-1.5">
                    <span className="font-display text-4xl font-extrabold text-[#111827] tabular-nums">
                      {getPlanDisplayPrice(plan.id)}
                    </span>
                    <span className="text-sm text-[#6B7280]">/ month</span>
                  </div>
                  {pricingBilling === 'annual' && plan.id !== 'starter' ? (
                    <p className="text-xs text-[#059669] font-medium mt-1 tabular-nums">
                      {pricingCurrency === 'INR'
                        ? `Billed ₹${getPlanAmountDueInr(plan.id).toLocaleString('en-IN')}/yr via UPI · 20% off`
                        : 'Billed annually · 20% discount applied'}
                    </p>
                  ) : pricingCurrency === 'INR' && plan.id !== 'starter' ? (
                    <p className="text-xs text-[#059669] font-medium mt-1">
                      Instant UPI payment or 30-day free trial
                    </p>
                  ) : null}

                  <ul className="mt-6 space-y-3 border-t border-[#E5E7EB] pt-5">
                    {plan.limits.map((line) => (
                      <li key={line} className="flex items-start gap-2.5 text-sm text-[#374151]">
                        <Check className="w-4 h-4 text-[#059669] shrink-0 mt-0.5" />
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => handleOpenCheckout(plan.id)}
                  className={`mt-8 w-full py-3 rounded-xl text-sm font-semibold transition-all cursor-pointer ${
                    plan.featured
                      ? 'bg-[#059669] text-white hover:bg-[#047857]'
                      : 'bg-[#F3F4F6] text-[#111827] hover:bg-[#E5E7EB]'
                  }`}
                >
                  {isCurrent
                    ? `Active: ${plan.name}`
                    : plan.id === 'starter'
                    ? 'Start Free'
                    : `Choose ${plan.name}`}
                </button>
              </div>
            );
          })}
        </div>

        {/* Attributed Customer Stories adjacent to pricing */}
        <div className="grid md:grid-cols-2 gap-6 mt-12">
          <div className="bg-white border border-[#E5E7EB] rounded-2xl p-6">
            <div className="flex items-center gap-0.5 text-[#F59E0B] mb-3" aria-label="5 out of 5 stars">
              {Array.from({ length: 5 }).map((_, i) => (
                <Star key={i} className="w-4 h-4 fill-[#F59E0B]" />
              ))}
            </div>
            <p className="text-sm text-[#111827] leading-relaxed">
              &ldquo;We replaced paper punch cards with Stamply in ten minutes. Our Tuesday afternoon slow-hour 2x stamp campaign lifted weekday orders by 29% inside two months.&rdquo;
            </p>
            <div className="text-xs text-[#6B7280] mt-3">
              <strong className="text-[#111827]">Oliver Grant</strong> · Founder, Hearthstone Coffee (London)
            </div>
          </div>

          <div className="bg-white border border-[#E5E7EB] rounded-2xl p-6">
            <div className="flex items-center gap-0.5 text-[#F59E0B] mb-3" aria-label="5 out of 5 stars">
              {Array.from({ length: 5 }).map((_, i) => (
                <Star key={i} className="w-4 h-4 fill-[#F59E0B]" />
              ))}
            </div>
            <p className="text-sm text-[#111827] leading-relaxed">
              &ldquo;Customers love switching the wallet to Hindi or Gujarati at checkout. We sold 98 prepaid sourdough passes in our first quarter with zero extra staff training.&rdquo;
            </p>
            <div className="text-xs text-[#6B7280] mt-3">
              <strong className="text-[#111827]">Arjun Mehta</strong> · Co-Owner, Brioche &amp; Rye (Mumbai)
            </div>
          </div>
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="border-t border-[#E5E7EB] bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <StamplyLogo size={24} accentColor={store.accentColor} />
            <span className="font-display text-sm font-bold text-[#111827]">Stamply</span>
            <span className="text-xs text-[#6B7280] ml-2">
              QR Loyalty &amp; Repeat-Customer Growth
            </span>
          </div>
          <div className="flex items-center gap-5 text-xs text-[#6B7280]">
            <button type="button" onClick={() => onSelectView('merchant')} className="hover:text-[#111827] cursor-pointer">
              Merchant Studio
            </button>
            <button type="button" onClick={() => onSelectView('wallet')} className="hover:text-[#111827] cursor-pointer">
              Customer Wallet
            </button>
            <button type="button" onClick={() => onSelectView('admin')} className="hover:text-[#111827] cursor-pointer">
              Super Admin
            </button>
            <span>© 2026 Stamply</span>
          </div>
        </div>
      </footer>

      {/* Checkout / Upgrade Modal */}
      {checkoutPlan && (() => {
        const selectedPlanMeta = PLANS.find((p) => p.id === checkoutPlan);
        const planName = selectedPlanMeta?.name ?? checkoutPlan;
        const isInrPaid = pricingCurrency === 'INR' && checkoutPlan !== 'starter';
        const amountDueInr = getPlanAmountDueInr(checkoutPlan);
        const upiPayUri = `upi://pay?pa=${MERCHANT_UPI_ID}&pn=Stamply&am=${amountDueInr}&cu=INR`;
        const shopLabel = checkoutBusiness.trim() || store.businessName;
        const whatsappText = `Hi! I just paid via UPI for Stamply ${planName}. My Shop Name is: ${shopLabel}.`;
        const whatsappHref = `https://wa.me/${MERCHANT_WHATSAPP_DIGITS}?text=${encodeURIComponent(
          whatsappText
        )}`;

        return (
          <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
            <div className="bg-white rounded-2xl border border-[#E5E7EB] shadow-xl max-w-md w-full overflow-hidden animate-slide-up my-auto">
              <div className="px-6 py-4 border-b border-[#E5E7EB] flex items-center justify-between">
                <div>
                  <h3 className="font-display font-bold text-lg text-[#111827]">
                    {checkoutSuccess
                      ? checkoutMode === 'trial'
                        ? '30-Day Free Trial Started'
                        : 'Subscription Activated'
                      : `Upgrade to ${planName}`}
                  </h3>
                  <p className="text-xs text-[#6B7280] tabular-nums">
                    {isInrPaid
                      ? `₹${amountDueInr.toLocaleString('en-IN')} ${
                          pricingBilling === 'annual' ? 'billed annually (Save 20%)' : 'per month'
                        } · Instant UPI`
                      : `${getPlanDisplayPrice(checkoutPlan)} / month · ${pricingBilling} billing (${pricingCurrency})`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setCheckoutPlan(null)}
                  className="p-2 text-[#6B7280] hover:text-[#111827] rounded-lg hover:bg-[#F3F4F6] cursor-pointer"
                  aria-label="Close modal"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {checkoutSuccess ? (
                <div className="p-6 text-center space-y-4">
                  <div className="w-12 h-12 rounded-2xl bg-[#ECFDF5] text-[#059669] mx-auto flex items-center justify-center">
                    <ShieldCheck className="w-6 h-6" />
                  </div>
                  <div>
                    <h4 className="font-display font-bold text-base text-[#111827]">
                      {checkoutMode === 'trial'
                        ? `Your 30-day free trial of Stamply ${planName} is live`
                        : `Welcome to Stamply ${planName}`}
                    </h4>
                    <p className="text-sm text-[#4B5563] mt-1">
                      {checkoutMode === 'trial'
                        ? `No payment due today. ${shopLabel} has full access in Merchant Studio.`
                        : `${shopLabel} is now live and synced to your Merchant Studio and Super-Admin dashboard.`}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        setCheckoutPlan(null);
                        onSelectView('merchant');
                      }}
                      className="flex-1 py-2.5 rounded-xl bg-[#059669] text-white text-sm font-semibold hover:bg-[#047857] cursor-pointer"
                    >
                      Open Merchant Studio
                    </button>
                    <button
                      type="button"
                      onClick={() => setCheckoutPlan(null)}
                      className="px-4 py-2.5 rounded-xl bg-[#F3F4F6] text-[#111827] text-sm font-semibold hover:bg-[#E5E7EB] cursor-pointer"
                    >
                      Done
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleConfirmCheckout} className="p-6 space-y-4">
                  <div className="grid grid-cols-1 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#374151] mb-1">
                        Shop / Business name
                      </label>
                      <input
                        type="text"
                        value={checkoutBusiness}
                        onChange={(e) => setCheckoutBusiness(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#E5E7EB] text-sm focus:outline-none focus:border-[#059669]"
                        placeholder="e.g., Brioche & Rye"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#374151] mb-1">
                        Work email
                      </label>
                      <input
                        type="email"
                        value={checkoutEmail}
                        onChange={(e) => setCheckoutEmail(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#E5E7EB] text-sm focus:outline-none focus:border-[#059669]"
                        placeholder="owner@yourshop.com"
                      />
                    </div>
                  </div>

                  {isInrPaid ? (
                    <div className="space-y-3.5">
                      {/* Instant UPI Payment Card */}
                      <div className="bg-[#FAF9F6] border border-[#E5E7EB] rounded-2xl p-4 space-y-3.5">
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <div className="text-xs font-bold text-[#111827]">
                              Instant UPI Payment
                            </div>
                            <div className="text-[11px] text-[#6B7280]">
                              GPay · PhonePe · Paytm · BHIM · FamApp
                            </div>
                          </div>
                          <div className="text-right">
                            <span className="font-mono text-lg font-extrabold text-[#111827] tabular-nums block leading-tight">
                              ₹{amountDueInr.toLocaleString('en-IN')}
                            </span>
                            <span className="text-[10px] text-[#059669] font-semibold">
                              {pricingBilling === 'annual' ? 'Annual total (20% off)' : 'Monthly plan'}
                            </span>
                          </div>
                        </div>

                        {/* Dynamic Scannable UPI QR Code */}
                        <div className="flex flex-col sm:flex-row items-center gap-4">
                          <div className="bg-white p-2.5 rounded-xl border border-[#E5E7EB] shadow-2xs shrink-0">
                            <QRCodeSVG
                              value={upiPayUri}
                              size={128}
                              fgColor="#111827"
                              bgColor="#FFFFFF"
                              level="M"
                            />
                          </div>
                          <div className="flex-1 w-full space-y-2.5">
                            <div className="text-xs text-[#4B5563] leading-relaxed">
                              Scan with any UPI app to pay{' '}
                              <strong className="text-[#111827] tabular-nums">
                                ₹{amountDueInr.toLocaleString('en-IN')}
                              </strong>{' '}
                              directly, or copy our UPI ID below:
                            </div>
                            <div className="flex items-center gap-2 bg-white border border-[#E5E7EB] rounded-xl px-3 py-2">
                              <span className="font-mono text-xs font-semibold text-[#111827] truncate flex-1">
                                {MERCHANT_UPI_ID}
                              </span>
                              <button
                                type="button"
                                onClick={handleCopyUpi}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-[#ECFDF5] text-[#065F46] hover:bg-[#D1FAE5] transition-colors shrink-0 cursor-pointer"
                              >
                                {copiedUpi ? (
                                  <>
                                    <Check className="w-3 h-3" />
                                    Copied
                                  </>
                                ) : (
                                  <>
                                    <Copy className="w-3 h-3" />
                                    Copy
                                  </>
                                )}
                              </button>
                            </div>
                            <a
                              href={upiPayUri}
                              className="inline-flex sm:hidden items-center justify-center w-full py-2 rounded-lg text-xs font-semibold border border-[#E5E7EB] bg-white text-[#111827]"
                            >
                              Open UPI App on Phone
                            </a>
                          </div>
                        </div>
                      </div>

                      {checkoutError && (
                        <p className="text-xs text-[#DC2626] font-medium">{checkoutError}</p>
                      )}

                      {/* Primary WhatsApp Confirmation CTA */}
                      <a
                        href={whatsappHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => {
                          setCheckoutMode('paid');
                          onUpgradePlan(
                            checkoutPlan,
                            shopLabel,
                            checkoutEmail.trim().includes('@')
                              ? checkoutEmail.trim()
                              : 'owner@stamply.app'
                          );
                          setCheckoutSuccess(true);
                          fireRewardConfetti(store.accentColor);
                        }}
                        className="w-full py-3 px-4 rounded-xl bg-[#059669] text-white text-sm font-semibold hover:bg-[#047857] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <MessageCircle className="w-4 h-4" />
                        I&apos;ve Paid — Activate on WhatsApp
                      </a>

                      {/* Risk-Free 30-Day Trial Option */}
                      <button
                        type="button"
                        onClick={handleStartFreeTrial}
                        className="w-full py-2.5 px-4 rounded-xl bg-white border border-[#E5E7EB] text-[#111827] text-xs font-semibold hover:bg-[#F9FAFB] transition-colors cursor-pointer"
                      >
                        Start 30-Day Free Trial (No Payment Today)
                      </button>

                      <p className="text-[11px] text-[#6B7280] text-center">
                        WhatsApp activation opens +91 9409607351 with your plan and shop name pre-filled.
                      </p>
                    </div>
                  ) : (
                    <>
                      {checkoutPlan !== 'starter' && (
                        <div>
                          <span className="block text-xs font-semibold text-[#374151] mb-2">
                            Demo payment method
                          </span>
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={() => setCheckoutPaymentMethod('card')}
                              className={`py-2.5 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer ${
                                checkoutPaymentMethod === 'card'
                                  ? 'border-[#059669] bg-[#ECFDF5] text-[#065F46]'
                                  : 'border-[#E5E7EB] text-[#4B5563]'
                              }`}
                            >
                              <CreditCard className="w-3.5 h-3.5" />
                              Card
                            </button>
                            <button
                              type="button"
                              onClick={() => setCheckoutPaymentMethod('upi')}
                              className={`py-2.5 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer ${
                                checkoutPaymentMethod === 'upi'
                                  ? 'border-[#059669] bg-[#ECFDF5] text-[#065F46]'
                                  : 'border-[#E5E7EB] text-[#4B5563]'
                              }`}
                            >
                              <Smartphone className="w-3.5 h-3.5" />
                              UPI / Local Pay
                            </button>
                          </div>
                        </div>
                      )}

                      {checkoutError && (
                        <p className="text-xs text-[#DC2626] font-medium">{checkoutError}</p>
                      )}

                      <p className="text-[11px] text-[#6B7280]">
                        Demo checkout only — switch currency to INR (₹) for Instant UPI QR checkout.
                      </p>

                      <button
                        type="submit"
                        className="w-full py-3 rounded-xl bg-[#059669] text-white text-sm font-semibold hover:bg-[#047857] transition-colors cursor-pointer"
                      >
                        {checkoutPlan === 'starter'
                          ? 'Activate Starter Plan'
                          : `Complete Demo Upgrade (${getPlanDisplayPrice(checkoutPlan)}/mo)`}
                      </button>

                      {checkoutPlan !== 'starter' && (
                        <button
                          type="button"
                          onClick={handleStartFreeTrial}
                          className="w-full py-2.5 px-4 rounded-xl bg-white border border-[#E5E7EB] text-[#111827] text-xs font-semibold hover:bg-[#F9FAFB] transition-colors cursor-pointer"
                        >
                          Start 30-Day Free Trial (No Payment Today)
                        </button>
                      )}
                    </>
                  )}
                </form>
              )}
            </div>
          </div>
        );
      })()}
    </div>
  );
}
