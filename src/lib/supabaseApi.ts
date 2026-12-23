import type { Session, User } from '@supabase/supabase-js';
import type {
  CheckInEvent,
  CustomerRecord,
  GiftCardProduct,
  IndustryPresetId,
  RewardPrize,
  SentGiftCard,
  StoreConfig,
  VoucherRecord,
  WalletCustomerState,
} from '../types/stamply';
import { isSupabaseConfigured, supabase } from './supabase';

export interface CloudMerchantSnapshot {
  merchantId: string;
  slug: string;
  storePatch: Partial<StoreConfig>;
  prizes: RewardPrize[];
  giftCards: GiftCardProduct[];
  customers: CustomerRecord[];
  activityFeed: CheckInEvent[];
}

export interface ApiResult<T> {
  ok: boolean;
  data?: T;
  error?: string;
  fallback?: boolean;
}

function slugifyStore(name: string, presetId: IndustryPresetId): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 32);
  const suffix = Math.random().toString(36).slice(2, 6);
  return `${base || presetId}-${suffix}`;
}

export async function getCurrentSession(): Promise<Session | null> {
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data.session;
}

export async function signUpWithEmail(
  email: string,
  password: string,
  fullName?: string
): Promise<ApiResult<User>> {
  if (!supabase) return { ok: false, fallback: true, error: 'Supabase is not configured.' };
  const { data, error } = await supabase.auth.signUp({
    email: email.trim(),
    password,
    options: fullName?.trim() ? { data: { full_name: fullName.trim() } } : undefined,
  });
  if (error || !data.user) {
    return { ok: false, error: error?.message || 'Unable to create account.' };
  }
  return { ok: true, data: data.user };
}

export async function signInWithEmail(email: string, password: string): Promise<ApiResult<User>> {
  if (!supabase) return { ok: false, fallback: true, error: 'Supabase is not configured.' };
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim(),
    password,
  });
  if (error || !data.user) {
    return { ok: false, error: error?.message || 'Invalid email or password.' };
  }
  return { ok: true, data: data.user };
}

export async function sendMagicLink(email: string): Promise<ApiResult<null>> {
  if (!supabase) return { ok: false, fallback: true, error: 'Supabase is not configured.' };
  const { error } = await supabase.auth.signInWithOtp({
    email: email.trim(),
    options: { emailRedirectTo: window.location.origin },
  });
  if (error) return { ok: false, error: error.message };
  return { ok: true, data: null };
}

export async function signOutCloud(): Promise<void> {
  if (!supabase) return;
  await supabase.auth.signOut();
}

export async function loadOwnerMerchant(userId: string): Promise<ApiResult<CloudMerchantSnapshot | null>> {
  if (!supabase) return { ok: false, fallback: true };
  try {
    const { data: merchant, error } = await supabase
      .from('merchants')
      .select(
        'id, slug, preset_id, business_name, tagline, category_label, city, country, accent_color, logo_emoji, stamp_label, stamp_goal, reward_name, game_mode, active_plan, automations, poster'
      )
      .eq('owner_id', userId)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) return { ok: false, error: error.message };
    if (!merchant) return { ok: true, data: null };

    const [prizesRes, gcRes, custRes, actRes] = await Promise.all([
      supabase
        .from('merchant_prizes')
        .select('id, title, probability, expiry_days, color, is_jackpot')
        .eq('merchant_id', merchant.id)
        .order('sort_order', { ascending: true }),
      supabase
        .from('gift_cards')
        .select('id, title, type, price, currency, balance_value, uses_total, description, validity_days, accent_color, sold_count')
        .eq('merchant_id', merchant.id)
        .order('created_at', { ascending: false }),
      supabase
        .from('customers')
        .select('id, name, contact, country, total_visits, current_stamps, tier, last_visit_at, lifetime_spend, streak_weeks, win_back_status')
        .eq('merchant_id', merchant.id)
        .order('last_visit_at', { ascending: false })
        .limit(50),
      supabase
        .from('activity_events')
        .select('id, customer_name, action, points_delta, created_at')
        .eq('merchant_id', merchant.id)
        .order('created_at', { ascending: false })
        .limit(24),
    ]);

    const prizes: RewardPrize[] = (prizesRes.data ?? []).map((p) => ({
      id: p.id,
      title: p.title,
      probability: p.probability,
      expiryDays: p.expiry_days,
      color: p.color,
      isJackpot: p.is_jackpot,
    }));

    const giftCards: GiftCardProduct[] = (gcRes.data ?? []).map((g) => ({
      id: g.id,
      title: g.title,
      type: g.type,
      price: Number(g.price),
      currency: g.currency === 'INR' ? 'INR' : 'USD',
      balanceValue: Number(g.balance_value),
      usesTotal: g.uses_total ?? undefined,
      usesRemaining: g.uses_total ?? undefined,
      description: g.description,
      validityDays: g.validity_days,
      accentColor: g.accent_color,
      soldCount: g.sold_count,
    }));

    const now = Date.now();
    const customers: CustomerRecord[] = (custRes.data ?? []).map((c) => ({
      id: c.id,
      name: c.name,
      contact: c.contact,
      country: c.country || '',
      visits: c.total_visits,
      stamps: c.current_stamps,
      tier: c.tier,
      daysSinceLastVisit: Math.max(
        0,
        Math.floor((now - new Date(c.last_visit_at).getTime()) / 86400000)
      ),
      lifetimeSpend: Number(c.lifetime_spend),
      streakWeeks: c.streak_weeks,
      winBackStatus: c.win_back_status,
    }));

    const activityFeed: CheckInEvent[] = (actRes.data ?? []).map((ev) => {
      const createdAt = new Date(ev.created_at).getTime();
      const mins = Math.max(0, Math.floor((now - createdAt) / 60000));
      const label =
        mins < 1
          ? 'Just now'
          : mins < 60
          ? `${mins} mins ago`
          : `${Math.floor(mins / 60)} hrs ago`;
      return {
        id: ev.id,
        customerName: ev.customer_name,
        action: ev.action,
        pointsDelta: ev.points_delta ?? undefined,
        timestampLabel: label,
        createdAt,
      };
    });

    return {
      ok: true,
      data: {
        merchantId: merchant.id,
        slug: merchant.slug,
        storePatch: {
          presetId: merchant.preset_id as IndustryPresetId,
          businessName: merchant.business_name,
          tagline: merchant.tagline,
          categoryLabel: merchant.category_label,
          city: merchant.city,
          country: merchant.country,
          accentColor: merchant.accent_color,
          logoEmoji: merchant.logo_emoji,
          stampLabel: merchant.stamp_label,
          stampGoal: merchant.stamp_goal,
          rewardName: merchant.reward_name,
          gameMode: merchant.game_mode,
          activePlan: merchant.active_plan,
          automations: merchant.automations,
          poster: merchant.poster,
        },
        prizes,
        giftCards,
        customers,
        activityFeed,
      },
    };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Failed to load merchant' };
  }
}

export async function saveMerchantToCloud(
  userId: string,
  store: StoreConfig,
  existingMerchantId: string | null
): Promise<ApiResult<{ merchantId: string; slug: string }>> {
  if (!supabase) return { ok: false, fallback: true };
  try {
    const slug = existingMerchantId ? undefined : slugifyStore(store.businessName, store.presetId);
    const payload: Record<string, unknown> = {
      owner_id: userId,
      preset_id: store.presetId,
      business_name: store.businessName,
      tagline: store.tagline,
      category_label: store.categoryLabel,
      city: store.city,
      country: store.country,
      accent_color: store.accentColor,
      logo_emoji: store.logoEmoji,
      stamp_label: store.stampLabel,
      stamp_goal: store.stampGoal,
      reward_name: store.rewardName,
      game_mode: store.gameMode,
      active_plan: store.activePlan,
      automations: store.automations,
      poster: store.poster,
    };
    if (slug) payload.slug = slug;

    const query = existingMerchantId
      ? supabase.from('merchants').update(payload).eq('id', existingMerchantId).select('id, slug').single()
      : supabase.from('merchants').insert(payload).select('id, slug').single();

    const { data, error } = await query;
    if (error || !data) return { ok: false, error: error?.message || 'Failed to save merchant' };

    const merchantId = data.id as string;

    // Hash and save 4-digit Staff PIN via server-side SECURITY DEFINER RPC
    if (/^[0-9]{4}$/.test(store.staffPin)) {
      await supabase.rpc('set_merchant_staff_pin', {
        p_merchant_id: merchantId,
        p_pin: store.staffPin,
      });
    }

    // Replace merchant prize pool
    await supabase.from('merchant_prizes').delete().eq('merchant_id', merchantId);
    if (store.prizes.length > 0) {
      await supabase.from('merchant_prizes').insert(
        store.prizes.map((p, idx) => ({
          merchant_id: merchantId,
          title: p.title,
          probability: Math.max(1, Math.min(100, Math.round(p.probability))),
          expiry_days: Math.max(1, Math.round(p.expiryDays)),
          color: /^#[0-9A-Fa-f]{6}$/.test(p.color) ? p.color : '#059669',
          is_jackpot: Boolean(p.isJackpot),
          sort_order: idx,
        }))
      );
    }

    return { ok: true, data: { merchantId, slug: data.slug as string } };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Cloud save failed' };
  }
}

export async function publishGiftCardToCloud(
  merchantId: string,
  card: GiftCardProduct
): Promise<ApiResult<string>> {
  if (!supabase) return { ok: false, fallback: true };
  const { data, error } = await supabase
    .from('gift_cards')
    .insert({
      merchant_id: merchantId,
      title: card.title,
      type: card.type,
      price: card.price,
      currency: card.currency,
      balance_value: card.balanceValue,
      uses_total: card.usesTotal ?? null,
      description: card.description,
      validity_days: card.validityDays,
      accent_color: /^#[0-9A-Fa-f]{6}$/.test(card.accentColor) ? card.accentColor : '#059669',
    })
    .select('id')
    .single();
  if (error || !data) return { ok: false, error: error?.message || 'Could not publish gift card' };
  return { ok: true, data: data.id as string };
}

export async function ensureCustomerWallet(
  merchantId: string,
  user: User,
  fallbackWallet: WalletCustomerState
): Promise<ApiResult<{ customerId: string; walletPatch: Partial<WalletCustomerState> }>> {
  if (!supabase) return { ok: false, fallback: true };
  try {
    const { data: existing, error: fetchErr } = await supabase
      .from('customers')
      .select('id, name, contact, current_stamps, total_visits, lifetime_rewards, streak_weeks, gift_balance_usd, referral_count, referral_code, reward_unlocked')
      .eq('merchant_id', merchantId)
      .eq('user_id', user.id)
      .maybeSingle();

    if (fetchErr) return { ok: false, error: fetchErr.message };

    let customer = existing;
    if (!customer) {
      const refCode = `STMP-${user.id.slice(0, 6).toUpperCase()}-${Math.floor(10 + Math.random() * 89)}`;
      const { data: inserted, error: insertErr } = await supabase
        .from('customers')
        .insert({
          merchant_id: merchantId,
          user_id: user.id,
          name: (user.user_metadata?.full_name as string) || fallbackWallet.name || user.email?.split('@')[0] || 'Member',
          contact: user.email || fallbackWallet.contact,
          current_stamps: 0,
          total_visits: 0,
          lifetime_rewards: 0,
          streak_weeks: 0,
          gift_balance_usd: fallbackWallet.giftBalanceUsd,
          referral_code: refCode,
        })
        .select('id, name, contact, current_stamps, total_visits, lifetime_rewards, streak_weeks, gift_balance_usd, referral_count, referral_code, reward_unlocked')
        .single();
      if (insertErr || !inserted) return { ok: false, error: insertErr?.message || 'Could not create wallet' };
      customer = inserted;
    }

    const [vouchersRes, sentRes] = await Promise.all([
      supabase
        .from('rewards')
        .select('id, code, title, source, expires_at, redeemed')
        .eq('customer_id', customer.id)
        .order('created_at', { ascending: false }),
      supabase
        .from('gift_card_issuances')
        .select('id, code, recipient_name, recipient_contact, amount, currency, message, created_at')
        .eq('merchant_id', merchantId)
        .eq('sender_user_id', user.id)
        .order('created_at', { ascending: false }),
    ]);

    const vouchers: VoucherRecord[] = (vouchersRes.data ?? []).map((v) => ({
      id: v.id,
      code: v.code,
      title: v.title,
      source: v.source,
      expiresAt: new Date(v.expires_at).toLocaleDateString('en-US', {
        month: 'short',
        day: '2-digit',
        year: 'numeric',
      }),
      redeemed: v.redeemed,
    }));

    const sentGiftCards: SentGiftCard[] = (sentRes.data ?? []).map((g) => ({
      id: g.id,
      code: g.code,
      recipientName: g.recipient_name,
      recipientContact: g.recipient_contact,
      amount: Number(g.amount),
      currency: g.currency === 'INR' ? 'INR' : 'USD',
      message: g.message,
      sentAt: new Date(g.created_at).toLocaleDateString('en-US', { month: 'short', day: '2-digit' }),
    }));

    return {
      ok: true,
      data: {
        customerId: customer.id,
        walletPatch: {
          signedIn: true,
          name: customer.name,
          contact: customer.contact,
          currentStamps: customer.current_stamps,
          totalVisits: customer.total_visits,
          lifetimeRewards: customer.lifetime_rewards,
          streakWeeks: customer.streak_weeks,
          giftBalanceUsd: Number(customer.gift_balance_usd),
          referralCount: customer.referral_count,
          referralCode: customer.referral_code,
          rewardUnlocked: customer.reward_unlocked,
          vouchers,
          sentGiftCards,
        },
      },
    };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Wallet sync failed' };
  }
}

export async function punchStampWithPinRpc(
  merchantId: string,
  customerId: string,
  pin: string
): Promise<
  ApiResult<{
    current_stamps: number;
    total_visits: number;
    tier: 'Bronze' | 'Silver' | 'Gold';
    reward_unlocked: boolean;
  }>
> {
  if (!supabase) return { ok: false, fallback: true };
  const { data, error } = await supabase.rpc('verify_and_punch_stamp', {
    p_merchant_id: merchantId,
    p_customer_id: customerId,
    p_pin: pin,
  });
  if (error) return { ok: false, error: error.message };
  const res = data as {
    ok: boolean;
    error?: string;
    current_stamps?: number;
    total_visits?: number;
    tier?: 'Bronze' | 'Silver' | 'Gold';
    reward_unlocked?: boolean;
  };
  if (!res?.ok) return { ok: false, error: res?.error || 'INVALID_PIN' };
  return {
    ok: true,
    data: {
      current_stamps: res.current_stamps ?? 0,
      total_visits: res.total_visits ?? 0,
      tier: res.tier ?? 'Bronze',
      reward_unlocked: Boolean(res.reward_unlocked),
    },
  };
}

export async function saveRewardVoucherToCloud(
  merchantId: string,
  customerId: string,
  voucher: VoucherRecord,
  expiryDays: number
): Promise<ApiResult<null>> {
  if (!supabase) return { ok: false, fallback: true };
  const expiresIso = new Date(Date.now() + expiryDays * 86400000).toISOString();
  const { error: insertErr } = await supabase.from('rewards').insert({
    merchant_id: merchantId,
    customer_id: customerId,
    code: voucher.code,
    title: voucher.title,
    source: voucher.source,
    expires_at: expiresIso,
  });
  if (insertErr) return { ok: false, error: insertErr.message };

  await supabase
    .from('customers')
    .update({ current_stamps: 0, reward_unlocked: false })
    .eq('id', customerId);

  return { ok: true, data: null };
}

export async function markVoucherRedeemedInCloud(code: string): Promise<ApiResult<null>> {
  if (!supabase) return { ok: false, fallback: true };
  const { error } = await supabase
    .from('rewards')
    .update({ redeemed: true, redeemed_at: new Date().toISOString() })
    .eq('code', code);
  if (error) return { ok: false, error: error.message };
  return { ok: true, data: null };
}

export async function issueGiftCardToCloud(
  merchantId: string,
  userId: string,
  card: SentGiftCard
): Promise<ApiResult<null>> {
  if (!supabase) return { ok: false, fallback: true };
  const { error } = await supabase.from('gift_card_issuances').insert({
    merchant_id: merchantId,
    sender_user_id: userId,
    code: card.code,
    recipient_name: card.recipientName,
    recipient_contact: card.recipientContact,
    amount: card.amount,
    remaining_balance: card.amount,
    currency: card.currency,
    message: card.message,
  });
  if (error) return { ok: false, error: error.message };
  return { ok: true, data: null };
}

export async function recordActivityInCloud(
  merchantId: string,
  customerName: string,
  action: string,
  pointsDelta?: string
): Promise<void> {
  if (!supabase) return;
  await supabase.from('activity_events').insert({
    merchant_id: merchantId,
    customer_name: customerName,
    action,
    points_delta: pointsDelta ?? null,
  });
}

export async function markWinBackSentInCloud(customerIds: string[]): Promise<void> {
  if (!supabase || customerIds.length === 0) return;
  await supabase
    .from('customers')
    .update({ win_back_status: 'sent' })
    .in('id', customerIds);
}

export { isSupabaseConfigured };
