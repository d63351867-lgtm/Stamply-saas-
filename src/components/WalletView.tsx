import { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  Check,
  Cloud,
  Copy,
  CreditCard,
  Flame,
  Gift,
  Globe,
  KeyRound,
  LogOut,
  Share2,
  Sparkles,
  Star,
  Ticket,
  X,
} from 'lucide-react';
import type {
  AppView,
  IndustryPresetId,
  RewardPrize,
  SentGiftCard,
  StoreConfig,
  SupportedLanguage,
  VoucherRecord,
  WalletCustomerState,
} from '../types/stamply';
import { LANGUAGE_OPTIONS, WALLET_TRANSLATIONS } from '../data/translations';
import { fireMiniStampBurst, fireRewardConfetti } from '../lib/confetti';
import { PresetStrip } from './PresetStrip';
import { SpinWheel } from './SpinWheel';
import { ScratchCardCanvas } from './ScratchCardCanvas';

type WalletTab = 'card' | 'rewards' | 'passes' | 'refer';

interface WalletViewProps {
  store: StoreConfig;
  wallet: WalletCustomerState;
  activePreset: IndustryPresetId;
  language: SupportedLanguage;
  cloudUserEmail: string | null;
  cloudSynced: boolean;
  onChangeLanguage: (lang: SupportedLanguage) => void;
  onSelectPreset: (preset: IndustryPresetId) => void;
  onUpdateWallet: (updater: (prev: WalletCustomerState) => WalletCustomerState) => void;
  onRecordActivity: (action: string, pointsDelta?: string) => void;
  onSelectView: (view: AppView) => void;
  onOpenAuth: () => void;
  onVerifyPinCloud?: (pin: string) => Promise<{
    handled: boolean;
    ok?: boolean;
    currentStamps?: number;
    totalVisits?: number;
    rewardUnlocked?: boolean;
  }>;
  onSaveVoucherCloud?: (voucher: VoucherRecord, expiryDays: number) => void;
  onRedeemVoucherCloud?: (code: string) => void;
  onIssueGiftCardCloud?: (card: SentGiftCard) => void;
}

export function WalletView({
  store,
  wallet,
  activePreset,
  language,
  cloudUserEmail,
  cloudSynced,
  onChangeLanguage,
  onSelectPreset,
  onUpdateWallet,
  onRecordActivity,
  onSelectView,
  onOpenAuth,
  onVerifyPinCloud,
  onSaveVoucherCloud,
  onRedeemVoucherCloud,
  onIssueGiftCardCloud,
}: WalletViewProps) {
  const t = WALLET_TRANSLATIONS[language];
  const [tab, setTab] = useState<WalletTab>('card');
  const [contactInput, setContactInput] = useState('');
  const [lastStampIdx, setLastStampIdx] = useState<number | null>(null);

  // Staff PIN modal state
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState(false);

  // Voucher QR viewer modal
  const [activeVoucher, setActiveVoucher] = useState<VoucherRecord | null>(null);

  // Send gift card form
  const [friendName, setFriendName] = useState('');
  const [giftAmount, setGiftAmount] = useState(15);
  const [giftNote, setGiftNote] = useState('Coffee is on me today!');
  const [giftSentNotice, setGiftSentNotice] = useState('');

  // Referral copied state
  const [copiedRef, setCopiedRef] = useState(false);

  // Review booster popup
  const [reviewOpen, setReviewOpen] = useState(false);
  const [rating, setRating] = useState(5);
  const [feedbackSent, setFeedbackSent] = useState(false);
  const [privateNote, setPrivateNote] = useState('');

  const stampsLeft = Math.max(0, store.stampGoal - wallet.currentStamps);
  const progressPct = Math.min(100, Math.round((wallet.currentStamps / store.stampGoal) * 100));
  const vipTierKey: 'Bronze' | 'Silver' | 'Gold' =
    wallet.totalVisits >= 18 ? 'Gold' : wallet.totalVisits >= 8 ? 'Silver' : 'Bronze';

  const tierColors = {
    Bronze: { bg: '#FEF3C7', text: '#92400E', border: '#FCD34D' },
    Silver: { bg: '#F3F4F6', text: '#374151', border: '#D1D5DB' },
    Gold: { bg: '#FFFBEB', text: '#B45309', border: '#F59E0B' },
  };

  const handleSignIn = (asDemo = false) => {
    const contact = asDemo ? '+44 7700 900112' : contactInput.trim() || 'guest@stamply.app';
    onUpdateWallet((prev) => ({
      ...prev,
      signedIn: true,
      contact,
      name: asDemo ? prev.name : contact.split('@')[0].slice(0, 18),
    }));
  };

  const handlePinVerify = async () => {
    // Prefer server-side bcrypt PIN check via Supabase RPC when connected
    if (cloudSynced && onVerifyPinCloud) {
      const rpcResult = await onVerifyPinCloud(pinInput);
      if (rpcResult.handled) {
        if (!rpcResult.ok) {
          setPinError(true);
          return;
        }
        const nextStamps = rpcResult.currentStamps ?? wallet.currentStamps + 1;
        const completing = Boolean(rpcResult.rewardUnlocked);
        setPinError(false);
        setPinModalOpen(false);
        setPinInput('');
        setLastStampIdx(Math.max(0, nextStamps - 1));
        onUpdateWallet((prev) => ({
          ...prev,
          currentStamps: nextStamps,
          totalVisits: rpcResult.totalVisits ?? prev.totalVisits + 1,
          streakWeeks: prev.streakWeeks === 0 ? 1 : prev.streakWeeks,
          rewardUnlocked: completing || prev.rewardUnlocked,
        }));
        if (completing) {
          fireRewardConfetti(store.accentColor);
          setTimeout(() => setTab('rewards'), 650);
        } else {
          fireMiniStampBurst(store.accentColor);
        }
        return;
      }
    }

    if (pinInput === store.staffPin) {
      const nextCount = wallet.currentStamps + 1;
      const completing = nextCount >= store.stampGoal;
      setPinError(false);
      setPinModalOpen(false);
      setPinInput('');
      setLastStampIdx(Math.min(store.stampGoal - 1, wallet.currentStamps));

      onUpdateWallet((prev) => ({
        ...prev,
        currentStamps: Math.min(store.stampGoal, prev.currentStamps + 1),
        totalVisits: prev.totalVisits + 1,
        streakWeeks: prev.streakWeeks === 0 ? 1 : prev.streakWeeks,
        rewardUnlocked: completing || prev.rewardUnlocked,
      }));
      onRecordActivity(
        completing
          ? `Completed stamp card #${store.stampGoal} (PIN verified)`
          : `Collected stamp #${Math.min(store.stampGoal, nextCount)} (PIN verified)`,
        completing ? 'Unlocked!' : '+1 stamp'
      );

      if (completing) {
        fireRewardConfetti(store.accentColor);
        setTimeout(() => setTab('rewards'), 650);
      } else {
        fireMiniStampBurst(store.accentColor);
      }
    } else {
      setPinError(true);
    }
  };

  const handlePrizeWon = (prize: RewardPrize, source: 'Spin-the-Wheel' | 'Scratch Card') => {
    const code = `STMP-${Math.random().toString(36).slice(2, 6).toUpperCase()}-${Math.floor(
      1000 + Math.random() * 8999
    )}`;
    const expiry = new Date(Date.now() + prize.expiryDays * 86400000).toLocaleDateString('en-US', {
      month: 'short',
      day: '2-digit',
      year: 'numeric',
    });
    const newVoucher: VoucherRecord = {
      id: `v-${Date.now()}`,
      code,
      title: prize.title,
      source,
      expiresAt: expiry,
      redeemed: false,
    };
    onUpdateWallet((prev) => ({
      ...prev,
      currentStamps: 0,
      rewardUnlocked: false,
      lifetimeRewards: prev.lifetimeRewards + 1,
      vouchers: [newVoucher, ...prev.vouchers],
    }));
    onSaveVoucherCloud?.(newVoucher, prize.expiryDays);
    onRecordActivity(`Won "${prize.title}" via ${source}`, code);
    fireRewardConfetti(store.accentColor);
    setActiveVoucher(newVoucher);
  };

  const handleMarkVoucherUsed = (v: VoucherRecord) => {
    onUpdateWallet((prev) => ({
      ...prev,
      vouchers: prev.vouchers.map((item) =>
        item.id === v.id ? { ...item, redeemed: true } : item
      ),
    }));
    onRedeemVoucherCloud?.(v.code);
    onRecordActivity(`Redeemed voucher "${v.title}"`, 'Redeemed');
    setActiveVoucher(null);
    if (store.automations.autoReviewPrompt) {
      setTimeout(() => {
        setFeedbackSent(false);
        setRating(5);
        setReviewOpen(true);
      }, 280);
    }
  };

  const handleSendGiftCard = (e: React.FormEvent) => {
    e.preventDefault();
    if (!friendName.trim() || giftAmount <= 0 || giftAmount > wallet.giftBalanceUsd) return;
    const card: SentGiftCard = {
      id: `sg-${Date.now()}`,
      code: `GIFT-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
      recipientName: friendName.trim(),
      recipientContact: '',
      amount: giftAmount,
      currency: 'USD',
      message: giftNote.trim(),
      sentAt: 'Just now',
    };
    onUpdateWallet((prev) => ({
      ...prev,
      giftBalanceUsd: Math.max(0, prev.giftBalanceUsd - giftAmount),
      sentGiftCards: [card, ...prev.sentGiftCards],
    }));
    onIssueGiftCardCloud?.(card);
    onRecordActivity(`Sent $${giftAmount} gift card to ${card.recipientName}`, card.code);
    setFriendName('');
    setGiftSentNotice(`Gift voucher ${card.code} created for ${card.recipientName}`);
    setTimeout(() => setGiftSentNotice(''), 3200);
    fireMiniStampBurst(store.accentColor);
  };

  const referralUrl = `https://stamply.app/r/${store.presetId}/${wallet.referralCode}`;

  const handleCopyReferral = async () => {
    try {
      await navigator.clipboard.writeText(referralUrl);
    } catch {
      // Clipboard fallback ignored
    }
    setCopiedRef(true);
    setTimeout(() => setCopiedRef(false), 2000);
  };

  return (
    <div className="bg-[#FAF9F6] min-h-[calc(100vh-4rem)] pb-16">
      <PresetStrip
        activePreset={activePreset}
        onSelectPreset={onSelectPreset}
        rightLabel={`Demo Staff PIN: ${store.staffPin} · Switch languages inside phone`}
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-8">
        <div className="grid lg:grid-cols-12 gap-8 items-start">
          {/* Left Desktop Helper Panel (Prevents desert-island look) */}
          <div className="lg:col-span-4 space-y-5 order-2 lg:order-1">
            <div className="bg-white border border-[#E5E7EB] rounded-2xl p-6 space-y-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#6B7280]">
                <Globe className="w-3.5 h-3.5" />
                <span>Customer Wallet Language</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {LANGUAGE_OPTIONS.map((opt) => (
                  <button
                    key={opt.code}
                    type="button"
                    onClick={() => onChangeLanguage(opt.code)}
                    className={`py-2 px-3 rounded-xl text-xs font-semibold border cursor-pointer transition-colors ${
                      language === opt.code
                        ? 'bg-[#111827] text-white border-[#111827]'
                        : 'bg-[#FAF9F6] text-[#374151] border-[#E5E7EB] hover:border-[#9CA3AF]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-white border border-[#E5E7EB] rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display font-bold text-base text-[#111827]">
                  {cloudUserEmail ? 'Cloud wallet connected' : 'Live demo controls'}
                </h2>
                <Cloud className={`w-4 h-4 ${cloudSynced ? 'text-[#059669]' : 'text-[#9CA3AF]'}`} />
              </div>
              <p className="text-xs text-[#6B7280] leading-relaxed">
                {cloudUserEmail
                  ? `Signed in as ${cloudUserEmail}. Stamps, vouchers, and gift cards sync to Supabase.`
                  : 'Test the full loyalty cycle locally. Connect Supabase anytime to persist real customer accounts.'}
              </p>
              {!cloudUserEmail && (
                <button
                  type="button"
                  onClick={onOpenAuth}
                  className="w-full py-2.5 rounded-xl bg-white border border-[#E5E7EB] text-[#111827] text-xs font-semibold cursor-pointer hover:bg-[#F9FAFB] inline-flex items-center justify-center gap-1.5"
                >
                  <Cloud className="w-3.5 h-3.5 text-[#059669]" />
                  Sign In with Supabase
                </button>
              )}
              <div className="p-3 rounded-xl bg-[#FAF9F6] border border-[#E5E7EB] flex items-center justify-between">
                <span className="text-xs text-[#4B5563]">Staff Verification PIN</span>
                <span className="font-mono text-sm font-bold text-[#111827] tracking-[0.2em]">
                  {store.staffPin}
                </span>
              </div>
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => {
                    onUpdateWallet((prev) => ({
                      ...prev,
                      currentStamps: store.stampGoal,
                      rewardUnlocked: true,
                    }));
                    setTab('rewards');
                    fireRewardConfetti(store.accentColor);
                  }}
                  className="w-full py-2.5 rounded-xl bg-[#FFFBEB] border border-[#FCD34D] text-[#92400E] text-xs font-semibold cursor-pointer hover:bg-[#FEF3C7]"
                >
                  Fill Card &amp; Unlock Bonus Game
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onUpdateWallet((prev) => ({
                      ...prev,
                      currentStamps: Math.max(1, store.stampGoal - 2),
                      rewardUnlocked: false,
                    }));
                    setTab('card');
                  }}
                  className="w-full py-2.5 rounded-xl bg-[#F3F4F6] text-[#111827] text-xs font-semibold cursor-pointer hover:bg-[#E5E7EB]"
                >
                  Reset Stamps to Demo Start
                </button>
                <button
                  type="button"
                  onClick={() => onSelectView('merchant')}
                  className="w-full py-2.5 rounded-xl border border-[#E5E7EB] bg-white text-[#111827] text-xs font-semibold cursor-pointer hover:bg-[#F9FAFB]"
                >
                  Customize Store in Merchant Studio
                </button>
              </div>
            </div>
          </div>

          {/* Center Realistic Smartphone Frame */}
          <div className="lg:col-span-4 flex justify-center order-1 lg:order-2">
            <div
              dir={t.dir}
              className="w-full max-w-[390px] bg-[#111827] rounded-[2.75rem] p-3 shadow-2xl"
            >
              <div className="bg-[#FAF9F6] rounded-[2.15rem] overflow-hidden flex flex-col h-[700px] relative">
                {/* Status Bar / Notch */}
                <div className="px-6 pt-3.5 pb-2 flex items-center justify-between text-[11px] font-semibold text-[#111827] bg-white/80 shrink-0">
                  <span className="font-mono tabular-nums">9:41</span>
                  <div className="w-24 h-5 bg-[#111827] rounded-full" />
                  <select
                    aria-label="Wallet language"
                    value={language}
                    onChange={(e) => onChangeLanguage(e.target.value as SupportedLanguage)}
                    className="text-[11px] font-semibold bg-transparent text-[#374151] focus:outline-none cursor-pointer"
                  >
                    {LANGUAGE_OPTIONS.map((l) => (
                      <option key={l.code} value={l.code}>
                        {l.label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Signed Out View */}
                {!wallet.signedIn ? (
                  <div className="flex-1 flex flex-col justify-center p-6 space-y-5 bg-[#FAF9F6]">
                    <div
                      className="w-14 h-14 rounded-2xl flex items-center justify-center text-3xl text-white mx-auto shadow-sm"
                      style={{ backgroundColor: store.accentColor }}
                    >
                      {store.logoEmoji}
                    </div>
                    <div className="text-center space-y-1.5">
                      <h2 className="font-display text-xl font-bold text-[#111827]">
                        {store.businessName}
                      </h2>
                      <p className="text-sm font-semibold text-[#111827]">{t.signInTitle}</p>
                      <p className="text-xs text-[#6B7280] leading-relaxed">{t.signInSubtitle}</p>
                    </div>
                    <input
                      type="text"
                      value={contactInput}
                      onChange={(e) => setContactInput(e.target.value)}
                      placeholder={t.contactPlaceholder}
                      className="w-full px-4 py-3 rounded-xl border border-[#E5E7EB] bg-white text-sm focus:outline-none focus:border-[#059669]"
                    />
                    <button
                      type="button"
                      onClick={() => handleSignIn(false)}
                      className="w-full py-3 rounded-xl text-sm font-semibold text-white cursor-pointer"
                      style={{ backgroundColor: store.accentColor }}
                    >
                      {t.continueBtn}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSignIn(true)}
                      className="w-full py-2.5 rounded-xl text-xs font-semibold text-[#374151] bg-white border border-[#E5E7EB] cursor-pointer"
                    >
                      {t.demoGuestBtn}
                    </button>
                  </div>
                ) : (
                  <>
                    {/* Scrollable Wallet Body */}
                    <div className="flex-1 overflow-y-auto wallet-scroll px-4 pt-3 pb-20 space-y-4">
                      {/* Store Header inside phone */}
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div
                            className="w-10 h-10 rounded-2xl flex items-center justify-center text-xl text-white shrink-0"
                            style={{ backgroundColor: store.accentColor }}
                          >
                            {store.logoEmoji}
                          </div>
                          <div className="min-w-0">
                            <div className="font-display font-bold text-sm text-[#111827] truncate">
                              {store.businessName}
                            </div>
                            <div className="text-[11px] text-[#6B7280] truncate">
                              {wallet.name} · {t[vipTierKey]} {t.tierLabel}
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onUpdateWallet((prev) => ({ ...prev, signedIn: false }))}
                          title={t.signOut}
                          className="p-2 rounded-xl text-[#6B7280] hover:bg-white cursor-pointer shrink-0"
                        >
                          <LogOut className="w-4 h-4" />
                        </button>
                      </div>

                      {/* WALLET TAB 1: STAMP CARD */}
                      {tab === 'card' && (
                        <div className="space-y-4 animate-slide-up">
                          {/* VIP Tier & Streak Banner */}
                          <div
                            className="rounded-2xl p-3 flex items-center justify-between border"
                            style={{
                              backgroundColor: tierColors[vipTierKey].bg,
                              borderColor: tierColors[vipTierKey].border,
                              color: tierColors[vipTierKey].text,
                            }}
                          >
                            <div className="text-xs font-bold">
                              {t[vipTierKey]} {t.tierLabel}
                            </div>
                            <div className="inline-flex items-center gap-1 text-xs font-bold tabular-nums">
                              <Flame className="w-3.5 h-3.5 fill-[#F59E0B] text-[#F59E0B]" />
                              {wallet.streakWeeks} {t.streakWeeks}
                            </div>
                          </div>

                          {/* Tactile Stamp Card */}
                          <div className="bg-white border border-[#E5E7EB] rounded-2xl p-4 shadow-xs space-y-4">
                            <div className="flex items-baseline justify-between">
                              <span className="text-xs font-semibold text-[#6B7280]">
                                {store.rewardName}
                              </span>
                              <span className="font-mono text-sm font-bold text-[#111827] tabular-nums">
                                {Math.min(wallet.currentStamps, store.stampGoal)}/{store.stampGoal}
                              </span>
                            </div>

                            <div className="grid grid-cols-4 gap-2.5">
                              {Array.from({ length: store.stampGoal }).map((_, idx) => {
                                const filled = idx < wallet.currentStamps;
                                const isPop = lastStampIdx === idx && filled;
                                return (
                                  <div
                                    key={idx}
                                    className={`aspect-square rounded-2xl flex items-center justify-center border transition-all ${
                                      filled
                                        ? 'border-transparent text-white shadow-xs'
                                        : 'border-dashed border-[#D1D5DB] bg-[#FAF9F6] text-[#9CA3AF]'
                                    } ${isPop ? 'animate-stamp-punch' : ''}`}
                                    style={filled ? { backgroundColor: store.accentColor } : undefined}
                                  >
                                    {filled ? (
                                      <Check className="w-5 h-5 stroke-[2.7]" />
                                    ) : idx === store.stampGoal - 1 ? (
                                      <Gift className="w-4 h-4 text-[#F59E0B]" />
                                    ) : (
                                      <span className="text-xs font-mono tabular-nums">
                                        {idx + 1}
                                      </span>
                                    )}
                                  </div>
                                );
                              })}
                            </div>

                            <div className="w-full h-2 bg-[#F3F4F6] rounded-full overflow-hidden">
                              <div
                                className="h-full rounded-full transition-all duration-300"
                                style={{
                                  width: `${progressPct}%`,
                                  backgroundColor: store.accentColor,
                                }}
                              />
                            </div>

                            <p className="text-xs font-medium text-[#374151]">
                              {stampsLeft === 0 ? (
                                <span className="text-[#059669] font-bold">{t.goalReached}</span>
                              ) : (
                                <>
                                  <strong className="tabular-nums">{stampsLeft}</strong>{' '}
                                  {t.stampsLeft}
                                </>
                              )}
                            </p>
                          </div>

                          {/* Primary Action */}
                          {stampsLeft === 0 ? (
                            <button
                              type="button"
                              onClick={() => setTab('rewards')}
                              className="w-full py-3.5 rounded-2xl text-sm font-bold text-[#111827] bg-[#F59E0B] hover:bg-[#FBBF24] flex items-center justify-center gap-2 cursor-pointer shadow-xs"
                            >
                              <Sparkles className="w-4 h-4" />
                              {t.playBonusBtn}
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setPinInput('');
                                setPinError(false);
                                setPinModalOpen(true);
                              }}
                              className="w-full py-3.5 rounded-2xl text-sm font-bold text-white flex items-center justify-center gap-2 cursor-pointer shadow-xs active:scale-[0.98] transition-transform"
                              style={{ backgroundColor: store.accentColor }}
                            >
                              <KeyRound className="w-4 h-4" />
                              {t.collectStampBtn}
                            </button>
                          )}

                          {/* Slow-Hour Booster Callout */}
                          {store.automations.slowHourBooster && (
                            <div className="bg-white border border-[#E5E7EB] rounded-2xl p-3.5 flex items-center justify-between gap-3">
                              <div>
                                <div className="text-xs font-bold text-[#111827]">
                                  2x Slow-Hour Stamps Active
                                </div>
                                <div className="text-[11px] text-[#6B7280]">
                                  {store.automations.slowHourWindow}
                                </div>
                              </div>
                              <span className="font-mono text-xs font-bold text-[#B45309]">2x</span>
                            </div>
                          )}

                          <div className="text-center text-[10px] text-[#9CA3AF] pt-1">
                            {t.poweredBy}
                          </div>
                        </div>
                      )}

                      {/* WALLET TAB 2: GAMIFIED REWARDS & VOUCHERS */}
                      {tab === 'rewards' && (
                        <div className="space-y-4 animate-slide-up">
                          <div className="bg-white border border-[#E5E7EB] rounded-2xl p-4 space-y-3">
                            <div className="flex items-center justify-between">
                              <h3 className="font-display font-bold text-sm text-[#111827]">
                                {store.gameMode === 'wheel' ? t.wheelTitle : t.scratchTitle}
                              </h3>
                              <span className="text-[11px] font-semibold text-[#B45309]">
                                {wallet.currentStamps >= store.stampGoal ? 'Ready!' : 'Demo Play'}
                              </span>
                            </div>

                            {store.gameMode === 'wheel' ? (
                              <SpinWheel
                                prizes={store.prizes}
                                spinLabel={t.spinBtn}
                                spinningLabel={t.spinning}
                                accentColor={store.accentColor}
                                onWin={(p) => handlePrizeWon(p, 'Spin-the-Wheel')}
                              />
                            ) : (
                              <ScratchCardCanvas
                                prizes={store.prizes}
                                hintText={t.scratchHint}
                                accentColor={store.accentColor}
                                onReveal={(p) => handlePrizeWon(p, 'Scratch Card')}
                              />
                            )}
                          </div>

                          {/* Saved Redeemable QR Vouchers */}
                          <div className="space-y-2.5">
                            <h4 className="text-xs font-bold text-[#374151] px-0.5">
                              {t.yourVouchers} ({wallet.vouchers.length})
                            </h4>
                            {wallet.vouchers.length === 0 ? (
                              <div className="bg-white border border-[#E5E7EB] rounded-2xl p-5 text-center text-xs text-[#6B7280]">
                                {t.noVouchers}
                              </div>
                            ) : (
                              wallet.vouchers.map((v) => (
                                <button
                                  key={v.id}
                                  type="button"
                                  onClick={() => setActiveVoucher(v)}
                                  className="w-full text-left bg-white border border-[#E5E7EB] rounded-2xl p-3.5 flex items-center justify-between gap-3 cursor-pointer hover:border-[#9CA3AF]"
                                >
                                  <div className="min-w-0">
                                    <div className="text-xs font-bold text-[#111827] truncate">
                                      {v.title}
                                    </div>
                                    <div className="text-[11px] text-[#6B7280] font-mono">
                                      {v.code} · {v.expiresAt}
                                    </div>
                                  </div>
                                  <span
                                    className={`text-[11px] font-semibold shrink-0 ${
                                      v.redeemed ? 'text-[#9CA3AF]' : 'text-[#059669]'
                                    }`}
                                  >
                                    {v.redeemed ? t.redeemed : 'QR →'}
                                  </span>
                                </button>
                              ))
                            )}
                          </div>
                        </div>
                      )}

                      {/* WALLET TAB 3: DIGITAL GIFT CARDS & PREPAID PASSES */}
                      {tab === 'passes' && (
                        <div className="space-y-4 animate-slide-up">
                          <div
                            className="rounded-2xl p-5 text-white shadow-xs"
                            style={{ backgroundColor: store.accentColor }}
                          >
                            <div className="text-xs opacity-85">{t.giftBalance}</div>
                            <div className="font-display text-3xl font-extrabold tabular-nums mt-1">
                              ${wallet.giftBalanceUsd.toFixed(2)}
                            </div>
                            <div className="text-[11px] opacity-85 mt-3">
                              {store.businessName} · Reloadable balance
                            </div>
                          </div>

                          {/* Active Store Prepaid Passes */}
                          <div className="space-y-2.5">
                            {store.giftCards.map((gc) => (
                              <div
                                key={gc.id}
                                className="bg-white border border-[#E5E7EB] rounded-2xl p-4"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <div className="font-display font-bold text-sm text-[#111827]">
                                    {gc.title}
                                  </div>
                                  <span className="text-xs font-mono font-bold text-[#059669] tabular-nums">
                                    ${gc.balanceValue}
                                  </span>
                                </div>
                                <p className="text-[11px] text-[#6B7280] mt-1">{gc.description}</p>
                                {gc.usesTotal && (
                                  <div className="flex items-center gap-1.5 mt-3">
                                    {Array.from({ length: gc.usesTotal }).map((_, i) => {
                                      const used = i < gc.usesTotal! - (gc.usesRemaining ?? gc.usesTotal!);
                                      return (
                                        <span
                                          key={i}
                                          className={`h-2 flex-1 rounded-full ${
                                            used ? 'bg-[#E5E7EB]' : ''
                                          }`}
                                          style={!used ? { backgroundColor: store.accentColor } : undefined}
                                        />
                                      );
                                    })}
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>

                          {/* Send Gift Card to Friend */}
                          <form
                            onSubmit={handleSendGiftCard}
                            className="bg-white border border-[#E5E7EB] rounded-2xl p-4 space-y-3"
                          >
                            <h4 className="font-display font-bold text-xs text-[#111827]">
                              {t.sendGiftTitle}
                            </h4>
                            <input
                              type="text"
                              value={friendName}
                              onChange={(e) => setFriendName(e.target.value)}
                              placeholder={t.recipientPlaceholder}
                              className="w-full px-3 py-2 rounded-xl border border-[#E5E7EB] text-xs"
                            />
                            <div className="grid grid-cols-3 gap-1.5">
                              {[10, 15, 25].map((amt) => (
                                <button
                                  key={amt}
                                  type="button"
                                  onClick={() => setGiftAmount(amt)}
                                  className={`py-1.5 rounded-lg text-xs font-mono font-semibold border cursor-pointer ${
                                    giftAmount === amt
                                      ? 'bg-[#111827] text-white border-[#111827]'
                                      : 'bg-[#FAF9F6] text-[#374151] border-[#E5E7EB]'
                                  }`}
                                >
                                  ${amt}
                                </button>
                              ))}
                            </div>
                            <input
                              type="text"
                              value={giftNote}
                              onChange={(e) => setGiftNote(e.target.value)}
                              className="w-full px-3 py-2 rounded-xl border border-[#E5E7EB] text-xs"
                            />
                            <button
                              type="submit"
                              disabled={!friendName.trim() || giftAmount > wallet.giftBalanceUsd}
                              className="w-full py-2.5 rounded-xl text-xs font-semibold text-white disabled:opacity-40 cursor-pointer"
                              style={{ backgroundColor: store.accentColor }}
                            >
                              {t.sendGiftBtn} (${giftAmount})
                            </button>
                            {giftSentNotice && (
                              <p className="text-[11px] font-semibold text-[#059669]">
                                {giftSentNotice}
                              </p>
                            )}
                          </form>
                        </div>
                      )}

                      {/* WALLET TAB 4: BRING-A-FRIEND REFERRAL */}
                      {tab === 'refer' && (
                        <div className="space-y-4 animate-slide-up">
                          <div className="bg-white border border-[#E5E7EB] rounded-2xl p-5 text-center space-y-3">
                            <div className="w-12 h-12 rounded-2xl bg-[#FFFBEB] text-[#B45309] mx-auto flex items-center justify-center">
                              <Share2 className="w-6 h-6" />
                            </div>
                            <h3 className="font-display font-bold text-lg text-[#111827]">
                              {t.referTitle}
                            </h3>
                            <p className="text-xs text-[#4B5563] leading-relaxed">
                              {t.referSubtitle}
                            </p>

                            <div className="p-3 rounded-xl bg-[#FAF9F6] border border-[#E5E7EB] font-mono text-[11px] text-[#111827] break-all">
                              {referralUrl}
                            </div>

                            <button
                              type="button"
                              onClick={handleCopyReferral}
                              className="w-full py-3 rounded-xl text-xs font-semibold text-white inline-flex items-center justify-center gap-2 cursor-pointer"
                              style={{ backgroundColor: store.accentColor }}
                            >
                              {copiedRef ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                              {copiedRef ? t.copied : t.copyLink}
                            </button>
                          </div>

                          <div className="bg-white border border-[#E5E7EB] rounded-2xl p-4 flex items-center justify-between">
                            <div>
                              <div className="text-xs text-[#6B7280]">Friends joined</div>
                              <div className="font-display text-2xl font-bold text-[#111827] tabular-nums">
                                {wallet.referralCount}
                              </div>
                            </div>
                            <div className="text-right">
                              <div className="text-xs text-[#6B7280]">Bonus earned</div>
                              <div className="font-display text-2xl font-bold text-[#059669] tabular-nums">
                                +{wallet.referralCount * 2}
                              </div>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Fixed Bottom Mobile Navigation Bar */}
                    <div className="absolute bottom-0 inset-x-0 bg-white/95 backdrop-blur-md border-t border-[#E5E7EB] grid grid-cols-4 h-16 px-2">
                      {(
                        [
                          { id: 'card' as const, label: t.tabCard, icon: CreditCard },
                          { id: 'rewards' as const, label: t.tabRewards, icon: Ticket },
                          { id: 'passes' as const, label: t.tabPasses, icon: Gift },
                          { id: 'refer' as const, label: t.tabRefer, icon: Share2 },
                        ]
                      ).map((item) => {
                        const Icon = item.icon;
                        const active = tab === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => setTab(item.id)}
                            className="flex flex-col items-center justify-center gap-0.5 cursor-pointer"
                            style={{ color: active ? store.accentColor : '#6B7280' }}
                          >
                            <Icon className="w-5 h-5" />
                            <span className="text-[10px] font-semibold">{item.label}</span>
                          </button>
                        );
                      })}
                    </div>

                    {/* 4-Digit Staff Verification PIN Modal (inside phone frame) */}
                    {pinModalOpen && (
                      <div className="absolute inset-0 z-30 bg-black/50 backdrop-blur-xs flex items-end">
                        <div className="w-full bg-white rounded-t-3xl p-5 space-y-4 animate-slide-up">
                          <div className="flex items-start justify-between">
                            <div>
                              <h4 className="font-display font-bold text-base text-[#111827]">
                                {t.enterPinTitle}
                              </h4>
                              <p className="text-xs text-[#6B7280] mt-0.5">{t.enterPinDesc}</p>
                            </div>
                            <button
                              type="button"
                              onClick={() => setPinModalOpen(false)}
                              className="p-1.5 text-[#6B7280] cursor-pointer"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>

                          {/* 4 PIN dots */}
                          <div
                            className={`flex items-center justify-center gap-3 py-2 ${
                              pinError ? 'animate-shake-x' : ''
                            }`}
                          >
                            {[0, 1, 2, 3].map((i) => (
                              <div
                                key={i}
                                className={`w-11 h-12 rounded-xl border flex items-center justify-center font-mono text-xl font-bold ${
                                  pinInput[i]
                                    ? 'border-[#111827] bg-[#FAF9F6] text-[#111827]'
                                    : 'border-[#E5E7EB] text-[#9CA3AF]'
                                }`}
                              >
                                {pinInput[i] ? '•' : ''}
                              </div>
                            ))}
                          </div>

                          {pinError && (
                            <p className="text-xs font-semibold text-[#DC2626] text-center">
                              {t.wrongPin}
                            </p>
                          )}

                          {/* Discreet Demo Auto-Fill Helper Chip */}
                          <div className="flex justify-center">
                            <button
                              type="button"
                              onClick={() => {
                                setPinInput(store.staffPin);
                                setPinError(false);
                              }}
                              className="px-3 py-1 rounded-full bg-[#ECFDF5] text-[#065F46] text-[11px] font-semibold cursor-pointer hover:bg-[#D1FAE5]"
                            >
                              {t.autoFillPin} ({store.staffPin})
                            </button>
                          </div>

                          {/* Numeric Keypad */}
                          <div className="grid grid-cols-3 gap-2">
                            {['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', '⌫'].map((key) => (
                              <button
                                key={key}
                                type="button"
                                onClick={() => {
                                  setPinError(false);
                                  if (key === 'C') setPinInput('');
                                  else if (key === '⌫') setPinInput((p) => p.slice(0, -1));
                                  else if (pinInput.length < 4) setPinInput((p) => p + key);
                                }}
                                className="h-11 rounded-xl bg-[#FAF9F6] border border-[#E5E7EB] font-mono text-base font-semibold text-[#111827] active:scale-95 cursor-pointer"
                              >
                                {key}
                              </button>
                            ))}
                          </div>

                          <button
                            type="button"
                            onClick={handlePinVerify}
                            disabled={pinInput.length !== 4}
                            className="w-full py-3 rounded-xl text-sm font-semibold text-white disabled:opacity-40 cursor-pointer"
                            style={{ backgroundColor: store.accentColor }}
                          >
                            {t.confirm}
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Voucher QR Code Modal */}
                    {activeVoucher && (
                      <div className="absolute inset-0 z-30 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
                        <div className="w-full bg-white rounded-3xl p-5 text-center space-y-4 animate-slide-up">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold text-[#059669]">
                              {activeVoucher.source}
                            </span>
                            <button
                              type="button"
                              onClick={() => setActiveVoucher(null)}
                              className="p-1 text-[#6B7280] cursor-pointer"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                          <h4 className="font-display font-bold text-lg text-[#111827]">
                            {activeVoucher.title}
                          </h4>
                          <div className="mx-auto w-fit p-4 rounded-2xl bg-[#FAF9F6] border border-[#E5E7EB]">
                            <QRCodeSVG value={activeVoucher.code} size={140} />
                          </div>
                          <div className="font-mono text-sm font-bold tracking-wider text-[#111827]">
                            {activeVoucher.code}
                          </div>
                          <p className="text-xs text-[#6B7280]">
                            Expires {activeVoucher.expiresAt}
                          </p>
                          {!activeVoucher.redeemed ? (
                            <button
                              type="button"
                              onClick={() => handleMarkVoucherUsed(activeVoucher)}
                              className="w-full py-2.5 rounded-xl text-sm font-semibold text-white cursor-pointer"
                              style={{ backgroundColor: store.accentColor }}
                            >
                              {t.markRedeemed}
                            </button>
                          ) : (
                            <div className="py-2 text-xs font-semibold text-[#9CA3AF]">
                              {t.redeemed}
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Post-Reward Google / Yelp 5-Star Review Booster Popup */}
                    {reviewOpen && (
                      <div className="absolute inset-0 z-40 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
                        <div className="w-full bg-white rounded-3xl p-5 text-center space-y-4 animate-slide-up">
                          <div className="flex justify-end">
                            <button
                              type="button"
                              onClick={() => setReviewOpen(false)}
                              className="p-1 text-[#6B7280] cursor-pointer"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                          {feedbackSent ? (
                            <div className="py-4 space-y-3">
                              <div className="w-12 h-12 rounded-2xl bg-[#ECFDF5] text-[#059669] mx-auto flex items-center justify-center">
                                <Check className="w-6 h-6" />
                              </div>
                              <h4 className="font-display font-bold text-base text-[#111827]">
                                Thank you for the feedback
                              </h4>
                              <p className="text-xs text-[#6B7280]">
                                {rating >= 4
                                  ? `Your ${store.automations.reviewPlatform} review link opened for ${store.businessName}.`
                                  : 'Your private message was sent directly to the store manager.'}
                              </p>
                              <button
                                type="button"
                                onClick={() => setReviewOpen(false)}
                                className="w-full py-2.5 rounded-xl bg-[#111827] text-white text-xs font-semibold cursor-pointer"
                              >
                                Back to Wallet
                              </button>
                            </div>
                          ) : (
                            <>
                              <h4 className="font-display font-bold text-lg text-[#111827]">
                                {t.reviewTitle}
                              </h4>
                              <p className="text-xs text-[#6B7280]">{t.reviewSubtitle}</p>
                              <div className="flex items-center justify-center gap-1.5 py-2">
                                {[1, 2, 3, 4, 5].map((s) => (
                                  <button
                                    key={s}
                                    type="button"
                                    onClick={() => setRating(s)}
                                    className="p-1 cursor-pointer transition-transform hover:scale-110"
                                  >
                                    <Star
                                      className={`w-7 h-7 ${
                                        s <= rating
                                          ? 'fill-[#F59E0B] text-[#F59E0B]'
                                          : 'text-[#D1D5DB]'
                                      }`}
                                    />
                                  </button>
                                ))}
                              </div>
                              {rating <= 3 && (
                                <textarea
                                  rows={2}
                                  value={privateNote}
                                  onChange={(e) => setPrivateNote(e.target.value)}
                                  placeholder="Tell the manager how we can improve..."
                                  className="w-full px-3 py-2 rounded-xl border border-[#E5E7EB] text-xs"
                                />
                              )}
                              <button
                                type="button"
                                onClick={() => setFeedbackSent(true)}
                                className="w-full py-2.5 rounded-xl text-xs font-semibold text-white cursor-pointer"
                                style={{ backgroundColor: store.accentColor }}
                              >
                                {rating >= 4
                                  ? `Post 5-Star ${store.automations.reviewPlatform} Review`
                                  : 'Send Private Feedback'}
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Right Live Synced Summary Panel */}
          <div className="lg:col-span-4 space-y-5 order-3">
            <div className="bg-white border border-[#E5E7EB] rounded-2xl p-6 space-y-4">
              <h2 className="font-display font-bold text-base text-[#111827]">
                Member snapshot
              </h2>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="text-xs text-[#6B7280]">Total visits</div>
                  <div className="font-display text-2xl font-bold text-[#111827] tabular-nums">
                    {wallet.totalVisits}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[#6B7280]">Rewards earned</div>
                  <div className="font-display text-2xl font-bold text-[#111827] tabular-nums">
                    {wallet.lifetimeRewards}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[#6B7280]">Active vouchers</div>
                  <div className="font-display text-2xl font-bold text-[#059669] tabular-nums">
                    {wallet.vouchers.filter((v) => !v.redeemed).length}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[#6B7280]">Gift balance</div>
                  <div className="font-display text-2xl font-bold text-[#111827] tabular-nums">
                    ${wallet.giftBalanceUsd.toFixed(0)}
                  </div>
                </div>
              </div>
            </div>

            {wallet.sentGiftCards.length > 0 && (
              <div className="bg-white border border-[#E5E7EB] rounded-2xl p-6 space-y-3">
                <h3 className="font-display font-bold text-sm text-[#111827]">
                  Recently sent gift cards
                </h3>
                <div className="space-y-2">
                  {wallet.sentGiftCards.slice(0, 3).map((sg) => (
                    <div
                      key={sg.id}
                      className="p-3 rounded-xl bg-[#FAF9F6] border border-[#E5E7EB] flex items-center justify-between text-xs"
                    >
                      <div>
                        <div className="font-semibold text-[#111827]">To {sg.recipientName}</div>
                        <div className="font-mono text-[#6B7280]">{sg.code}</div>
                      </div>
                      <span className="font-mono font-bold text-[#059669]">${sg.amount}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
