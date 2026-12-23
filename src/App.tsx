import { useCallback, useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import type {
  AdminMerchantRow,
  AppView,
  GiftCardProduct,
  IndustryPresetId,
  PricingPlanId,
  SentGiftCard,
  StamplyAppState,
  StoreConfig,
  SupportedLanguage,
  VoucherRecord,
  WalletCustomerState,
} from './types/stamply';
import { loadStamplyState, saveStamplyState } from './data/presets';
import { supabase } from './lib/supabase';
import {
  ensureCustomerWallet,
  issueGiftCardToCloud,
  loadOwnerMerchant,
  markVoucherRedeemedInCloud,
  markWinBackSentInCloud,
  publishGiftCardToCloud,
  punchStampWithPinRpc,
  recordActivityInCloud,
  saveMerchantToCloud,
  saveRewardVoucherToCloud,
  signOutCloud,
} from './lib/supabaseApi';
import { TopBar } from './components/TopBar';
import { LandingView } from './components/LandingView';
import { MerchantView } from './components/MerchantView';
import { WalletView } from './components/WalletView';
import { AdminView } from './components/AdminView';
import { AuthModal } from './components/AuthModal';

export function App() {
  const [state, setState] = useState<StamplyAppState>(() => loadStamplyState());
  const [activeView, setActiveView] = useState<AppView>('landing');

  // Supabase cloud state (optional — gracefully falls back to localStorage)
  const [cloudUser, setCloudUser] = useState<User | null>(null);
  const [cloudMerchantId, setCloudMerchantId] = useState<string | null>(null);
  const [cloudCustomerId, setCloudCustomerId] = useState<string | null>(null);
  const [cloudSyncing, setCloudSyncing] = useState(false);
  const [cloudNotice, setCloudNotice] = useState('');
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authContext, setAuthContext] = useState('Merchant Cloud Sync');

  useEffect(() => {
    saveStamplyState(state);
  }, [state]);

  const flashCloudNotice = useCallback((msg: string) => {
    setCloudNotice(msg);
    setTimeout(() => setCloudNotice(''), 2600);
  }, []);

  const hydrateFromCloud = useCallback(
    async (user: User) => {
      setCloudSyncing(true);
      try {
        const res = await loadOwnerMerchant(user.id);
        if (res.ok && res.data) {
          const snap = res.data;
          setCloudMerchantId(snap.merchantId);
          const targetPreset = (snap.storePatch.presetId || 'coffee') as IndustryPresetId;

          setState((prev) => ({
            ...prev,
            activePreset: targetPreset,
            stores: {
              ...prev.stores,
              [targetPreset]: {
                ...prev.stores[targetPreset],
                ...snap.storePatch,
                prizes:
                  snap.prizes.length > 0 ? snap.prizes : prev.stores[targetPreset].prizes,
                giftCards:
                  snap.giftCards.length > 0
                    ? snap.giftCards
                    : prev.stores[targetPreset].giftCards,
                customers:
                  snap.customers.length > 0
                    ? snap.customers
                    : prev.stores[targetPreset].customers,
                activityFeed:
                  snap.activityFeed.length > 0
                    ? snap.activityFeed
                    : prev.stores[targetPreset].activityFeed,
              },
            },
          }));

          const walletRes = await ensureCustomerWallet(
            snap.merchantId,
            user,
            state.wallets[targetPreset]
          );
          if (walletRes.ok && walletRes.data) {
            setCloudCustomerId(walletRes.data.customerId);
            setState((prev) => ({
              ...prev,
              wallets: {
                ...prev.wallets,
                [targetPreset]: {
                  ...prev.wallets[targetPreset],
                  ...walletRes.data!.walletPatch,
                },
              },
            }));
          }
          flashCloudNotice('Loaded store from Supabase');
        }
      } finally {
        setCloudSyncing(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [flashCloudNotice]
  );

  // Listen to real Supabase Auth session lifecycle
  useEffect(() => {
    if (!supabase) return;
    let active = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      const user = data.session?.user ?? null;
      setCloudUser(user);
      if (user) {
        void hydrateFromCloud(user);
      }
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      const user = session?.user ?? null;
      setCloudUser(user);
      if (user) {
        void hydrateFromCloud(user);
      } else {
        setCloudMerchantId(null);
        setCloudCustomerId(null);
      }
    });

    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, [hydrateFromCloud]);

  const activeStore = state.stores[state.activePreset];
  const activeWallet = state.wallets[state.activePreset];

  const handleSelectPreset = (preset: IndustryPresetId) => {
    setState((prev) => ({ ...prev, activePreset: preset }));
  };

  const handleUpdateStore = (updater: (prev: StoreConfig) => StoreConfig) => {
    setState((prev) => {
      const preset = prev.activePreset;
      return {
        ...prev,
        stores: {
          ...prev.stores,
          [preset]: updater(prev.stores[preset]),
        },
      };
    });
  };

  const handleUpdateWallet = (updater: (prev: WalletCustomerState) => WalletCustomerState) => {
    setState((prev) => {
      const preset = prev.activePreset;
      return {
        ...prev,
        wallets: {
          ...prev.wallets,
          [preset]: updater(prev.wallets[preset]),
        },
      };
    });
  };

  const handleSyncStoreToCloud = async () => {
    if (!cloudUser) {
      setAuthContext('Merchant Cloud Sync');
      setAuthModalOpen(true);
      return;
    }
    setCloudSyncing(true);
    try {
      const res = await saveMerchantToCloud(cloudUser.id, activeStore, cloudMerchantId);
      if (!res.ok || !res.data) {
        flashCloudNotice(res.error || 'Could not sync store');
        return;
      }
      setCloudMerchantId(res.data.merchantId);
      if (!cloudCustomerId) {
        const walletRes = await ensureCustomerWallet(
          res.data.merchantId,
          cloudUser,
          activeWallet
        );
        if (walletRes.ok && walletRes.data) {
          setCloudCustomerId(walletRes.data.customerId);
        }
      }
      flashCloudNotice('Synced store to Supabase');
    } finally {
      setCloudSyncing(false);
    }
  };

  const handlePublishGiftCardCloud = (card: GiftCardProduct) => {
    if (cloudMerchantId) {
      void publishGiftCardToCloud(cloudMerchantId, card);
    }
  };

  const handleVerifyPinCloud = async (pin: string) => {
    if (!cloudMerchantId || !cloudCustomerId) return { handled: false };
    const res = await punchStampWithPinRpc(cloudMerchantId, cloudCustomerId, pin);
    if (res.fallback) return { handled: false };
    if (!res.ok || !res.data) return { handled: true, ok: false };
    return {
      handled: true,
      ok: true,
      currentStamps: res.data.current_stamps,
      totalVisits: res.data.total_visits,
      rewardUnlocked: res.data.reward_unlocked,
    };
  };

  const handleSaveVoucherCloud = (voucher: VoucherRecord, expiryDays: number) => {
    if (cloudMerchantId && cloudCustomerId) {
      void saveRewardVoucherToCloud(cloudMerchantId, cloudCustomerId, voucher, expiryDays);
    }
  };

  const handleRedeemVoucherCloud = (code: string) => {
    if (cloudMerchantId) {
      void markVoucherRedeemedInCloud(code);
    }
  };

  const handleIssueGiftCardCloud = (card: SentGiftCard) => {
    if (cloudMerchantId && cloudUser) {
      void issueGiftCardToCloud(cloudMerchantId, cloudUser.id, card);
    }
  };

  const handleRecordActivity = (action: string, pointsDelta?: string) => {
    if (cloudMerchantId) {
      void recordActivityInCloud(cloudMerchantId, activeWallet.name, action, pointsDelta);
    }
    setState((prev) => {
      const preset = prev.activePreset;
      const store = prev.stores[preset];
      const wallet = prev.wallets[preset];
      const newEvent = {
        id: `ev-${Date.now()}`,
        customerName: wallet.name,
        action,
        timestampLabel: 'Just now',
        createdAt: Date.now(),
        pointsDelta,
      };
      return {
        ...prev,
        stores: {
          ...prev.stores,
          [preset]: {
            ...store,
            activityFeed: [newEvent, ...store.activityFeed].slice(0, 24),
          },
        },
      };
    });
  };

  const handleQuickStampPunch = () => {
    setState((prev) => {
      const preset = prev.activePreset;
      const store = prev.stores[preset];
      const wallet = prev.wallets[preset];
      const nextStamps =
        wallet.currentStamps >= store.stampGoal ? 1 : wallet.currentStamps + 1;
      const completing = nextStamps >= store.stampGoal;

      const newEvent = {
        id: `ev-${Date.now()}`,
        customerName: wallet.name,
        action: completing
          ? 'Completed card via Landing QR Simulator'
          : `Collected stamp #${nextStamps} via Landing QR Simulator`,
        timestampLabel: 'Just now',
        createdAt: Date.now(),
        pointsDelta: completing ? 'Unlocked!' : '+1 stamp',
      };

      return {
        ...prev,
        wallets: {
          ...prev.wallets,
          [preset]: {
            ...wallet,
            currentStamps: nextStamps,
            totalVisits: wallet.totalVisits + 1,
            rewardUnlocked: completing,
          },
        },
        stores: {
          ...prev.stores,
          [preset]: {
            ...store,
            activityFeed: [newEvent, ...store.activityFeed].slice(0, 24),
          },
        },
      };
    });
  };

  const handleResetSimulatorStamps = () => {
    handleUpdateWallet((prev) => ({
      ...prev,
      currentStamps: 2,
      rewardUnlocked: false,
    }));
  };

  const handleSendWinBack = (
    customerIds: string[],
    channel: 'WhatsApp' | 'SMS',
    _message: string
  ) => {
    if (cloudMerchantId) {
      const uuidIds = customerIds.filter((id) => /^[0-9a-f-]{36}$/i.test(id));
      if (uuidIds.length > 0) void markWinBackSentInCloud(uuidIds);
    }
    setState((prev) => {
      const preset = prev.activePreset;
      const store = prev.stores[preset];
      const updatedCustomers = store.customers.map((c) =>
        customerIds.includes(c.id) ? { ...c, winBackStatus: 'sent' as const } : c
      );
      const newEvent = {
        id: `ev-${Date.now()}`,
        customerName: `${customerIds.length} inactive regulars`,
        action: `Sent ${channel} 30-day win-back campaign`,
        timestampLabel: 'Just now',
        createdAt: Date.now(),
        pointsDelta: channel,
      };
      return {
        ...prev,
        stores: {
          ...prev.stores,
          [preset]: {
            ...store,
            customers: updatedCustomers,
            activityFeed: [newEvent, ...store.activityFeed].slice(0, 24),
          },
        },
      };
    });
  };

  const handleUpgradePlan = (plan: PricingPlanId, businessName: string, email: string) => {
    const rawMonthly = plan === 'starter' ? 0 : plan === 'growth' ? 19 : 49;
    const mrrUsd =
      state.pricingBilling === 'annual' ? Number((rawMonthly * 0.8).toFixed(2)) : rawMonthly;

    const newRow: AdminMerchantRow = {
      id: `upgrade-${Date.now()}`,
      businessName,
      ownerName: email.split('@')[0],
      category: activeStore.categoryLabel,
      country: activeStore.country,
      countryCode: 'US',
      plan,
      billingCycle: state.pricingBilling,
      mrrUsd,
      status: 'Active',
      activeMembers: 1,
      joinedDate: 'Just now',
    };

    setState((prev) => ({
      ...prev,
      activeSubscriptionPlan: plan,
      stores: {
        ...prev.stores,
        [prev.activePreset]: {
          ...prev.stores[prev.activePreset],
          activePlan: plan,
        },
      },
      adminMerchants: [newRow, ...prev.adminMerchants],
    }));
  };

  const handleChangeLanguage = (lang: SupportedLanguage) => {
    setState((prev) => ({ ...prev, language: lang }));
  };

  const handleSelectView = (view: AppView) => {
    setActiveView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSignOutCloud = async () => {
    await signOutCloud();
    setCloudUser(null);
    setCloudMerchantId(null);
    setCloudCustomerId(null);
    flashCloudNotice('Signed out (local demo active)');
  };

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-[#111827] flex flex-col">
      <TopBar
        activeView={activeView}
        accentColor={activeStore.accentColor}
        onSelectView={handleSelectView}
      />

      <main className="flex-1">
        {activeView === 'landing' && (
          <LandingView
            store={activeStore}
            wallet={activeWallet}
            activePreset={state.activePreset}
            pricingCurrency={state.pricingCurrency}
            pricingBilling={state.pricingBilling}
            activeSubscriptionPlan={state.activeSubscriptionPlan}
            onSelectPreset={handleSelectPreset}
            onSelectView={handleSelectView}
            onQuickStampPunch={handleQuickStampPunch}
            onResetSimulatorStamps={handleResetSimulatorStamps}
            onChangeCurrency={(currency) => setState((p) => ({ ...p, pricingCurrency: currency }))}
            onChangeBilling={(billing) => setState((p) => ({ ...p, pricingBilling: billing }))}
            onUpgradePlan={handleUpgradePlan}
          />
        )}

        {activeView === 'merchant' && (
          <MerchantView
            store={activeStore}
            activePreset={state.activePreset}
            cloudUserEmail={cloudUser?.email ?? null}
            cloudSyncing={cloudSyncing}
            cloudMerchantId={cloudMerchantId}
            cloudNotice={cloudNotice}
            onSelectPreset={handleSelectPreset}
            onUpdateStore={handleUpdateStore}
            onSendWinBack={handleSendWinBack}
            onSelectView={handleSelectView}
            onOpenAuth={() => {
              setAuthContext('Merchant Cloud Sync');
              setAuthModalOpen(true);
            }}
            onSignOutCloud={() => void handleSignOutCloud()}
            onSyncStoreToCloud={() => void handleSyncStoreToCloud()}
            onPublishGiftCardCloud={handlePublishGiftCardCloud}
          />
        )}

        {activeView === 'wallet' && (
          <WalletView
            store={activeStore}
            wallet={activeWallet}
            activePreset={state.activePreset}
            language={state.language}
            cloudUserEmail={cloudUser?.email ?? null}
            cloudSynced={Boolean(cloudMerchantId && cloudCustomerId)}
            onChangeLanguage={handleChangeLanguage}
            onSelectPreset={handleSelectPreset}
            onUpdateWallet={handleUpdateWallet}
            onRecordActivity={handleRecordActivity}
            onSelectView={handleSelectView}
            onOpenAuth={() => {
              setAuthContext('Customer Wallet Sign-In');
              setAuthModalOpen(true);
            }}
            onVerifyPinCloud={handleVerifyPinCloud}
            onSaveVoucherCloud={handleSaveVoucherCloud}
            onRedeemVoucherCloud={handleRedeemVoucherCloud}
            onIssueGiftCardCloud={handleIssueGiftCardCloud}
          />
        )}

        {activeView === 'admin' && (
          <AdminView merchants={state.adminMerchants} accentColor={activeStore.accentColor} />
        )}
      </main>

      <AuthModal
        open={authModalOpen}
        contextLabel={authContext}
        accentColor={activeStore.accentColor}
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={() => {
          if (cloudUser) {
            void hydrateFromCloud(cloudUser);
          }
        }}
      />
    </div>
  );
}

export default App;
