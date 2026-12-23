export type AppView = 'landing' | 'merchant' | 'wallet' | 'admin';

export type IndustryPresetId = 'coffee' | 'salon' | 'bakery' | 'fitness';

export type SupportedLanguage = 'en' | 'hi' | 'gu' | 'es' | 'fr' | 'ar';

export type RoiCurrency = 'USD' | 'INR' | 'EUR' | 'GBP' | 'AED';

export type PricingPlanId = 'starter' | 'growth' | 'pro';

export interface RewardPrize {
  id: string;
  title: string;
  probability: number;
  expiryDays: number;
  color: string;
  isJackpot?: boolean;
}

export interface GiftCardProduct {
  id: string;
  title: string;
  type: 'gift_card' | 'prepaid_pass';
  price: number;
  currency: 'USD' | 'INR';
  balanceValue: number;
  usesTotal?: number;
  usesRemaining?: number;
  description: string;
  validityDays: number;
  accentColor: string;
  soldCount: number;
}

export interface AutomationSettings {
  slowHourBooster: boolean;
  slowHourWindow: string;
  visitStreakMultiplier: boolean;
  streakWeeksRequired: number;
  streakBonusStamps: number;
  birthdayFreebie: boolean;
  birthdayRewardText: string;
  autoReviewPrompt: boolean;
  reviewPlatform: 'Google' | 'Yelp';
  reviewUrl: string;
}

export interface CustomerRecord {
  id: string;
  name: string;
  contact: string;
  country: string;
  visits: number;
  stamps: number;
  tier: 'Bronze' | 'Silver' | 'Gold';
  daysSinceLastVisit: number;
  lifetimeSpend: number;
  streakWeeks: number;
  winBackStatus?: 'pending' | 'sent';
}

export interface CheckInEvent {
  id: string;
  customerName: string;
  action: string;
  timestampLabel: string;
  createdAt: number;
  pointsDelta?: string;
}

export interface VoucherRecord {
  id: string;
  code: string;
  title: string;
  source: 'Spin-the-Wheel' | 'Scratch Card' | 'Stamp Reward' | 'Gift Card' | 'Referral';
  expiresAt: string;
  redeemed: boolean;
}

export interface SentGiftCard {
  id: string;
  code: string;
  recipientName: string;
  recipientContact: string;
  amount: number;
  currency: 'USD' | 'INR';
  message: string;
  sentAt: string;
}

export interface AnalyticsPoint {
  label: string;
  repeatVisits: number;
  newMembers: number;
  redemptions: number;
  revenue: number;
}

export interface PosterSettings {
  headline: string;
  subline: string;
  counterLabel: string;
  wifiNote: string;
}

export interface StoreConfig {
  presetId: IndustryPresetId;
  businessName: string;
  tagline: string;
  categoryLabel: string;
  city: string;
  country: string;
  heroImage: string;
  accentColor: string;
  logoEmoji: string;
  stampLabel: string;
  stampGoal: number;
  rewardName: string;
  staffPin: string;
  gameMode: 'wheel' | 'scratch';
  prizes: RewardPrize[];
  giftCards: GiftCardProduct[];
  automations: AutomationSettings;
  poster: PosterSettings;
  customers: CustomerRecord[];
  activityFeed: CheckInEvent[];
  analytics: AnalyticsPoint[];
  avgOrderValueUsd: number;
  repeatRatePct: number;
  activePlan: PricingPlanId;
}

export interface WalletCustomerState {
  signedIn: boolean;
  name: string;
  contact: string;
  currentStamps: number;
  totalVisits: number;
  lifetimeRewards: number;
  streakWeeks: number;
  giftBalanceUsd: number;
  referralCount: number;
  referralCode: string;
  rewardUnlocked: boolean;
  vouchers: VoucherRecord[];
  sentGiftCards: SentGiftCard[];
}

export interface AdminMerchantRow {
  id: string;
  businessName: string;
  ownerName: string;
  category: string;
  country: string;
  countryCode: string;
  plan: PricingPlanId;
  billingCycle: 'monthly' | 'annual';
  mrrUsd: number;
  status: 'Active' | 'Trial' | 'Past Due';
  activeMembers: number;
  joinedDate: string;
}

export interface StamplyAppState {
  activePreset: IndustryPresetId;
  stores: Record<IndustryPresetId, StoreConfig>;
  wallets: Record<IndustryPresetId, WalletCustomerState>;
  language: SupportedLanguage;
  adminMerchants: AdminMerchantRow[];
  pricingCurrency: 'USD' | 'INR';
  pricingBilling: 'monthly' | 'annual';
  activeSubscriptionPlan: PricingPlanId;
}
