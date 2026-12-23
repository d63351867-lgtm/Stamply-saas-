import { useEffect, useState } from 'react';
import type {
  AdminMerchantRow,
  AppView,
  IndustryPresetId,
  PricingPlanId,
  StamplyAppState,
  StoreConfig,
  SupportedLanguage,
  WalletCustomerState,
} from './types/stamply';
import { loadStamplyState, saveStamplyState } from './data/presets';
import { TopBar } from './components/TopBar';
import { LandingView } from './components/LandingView';
import { MerchantView } from './components/MerchantView';
import { WalletView } from './components/WalletView';
import { AdminView } from './components/AdminView';

export function App() {
  const [state, setState] = useState<StamplyAppState>(() => loadStamplyState());
  const [activeView, setActiveView] = useState<AppView>('landing');

  useEffect(() => {
    saveStamplyState(state);
  }, [state]);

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

  const handleRecordActivity = (action: string, pointsDelta?: string) => {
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
          ? `Completed card via Landing QR Simulator`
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
    const mrrUsd = state.pricingBilling === 'annual' ? Number((rawMonthly * 0.8).toFixed(2)) : rawMonthly;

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
            onSelectPreset={handleSelectPreset}
            onUpdateStore={handleUpdateStore}
            onSendWinBack={handleSendWinBack}
            onSelectView={handleSelectView}
          />
        )}

        {activeView === 'wallet' && (
          <WalletView
            store={activeStore}
            wallet={activeWallet}
            activePreset={state.activePreset}
            language={state.language}
            onChangeLanguage={handleChangeLanguage}
            onSelectPreset={handleSelectPreset}
            onUpdateWallet={handleUpdateWallet}
            onRecordActivity={handleRecordActivity}
            onSelectView={handleSelectView}
          />
        )}

        {activeView === 'admin' && (
          <AdminView merchants={state.adminMerchants} accentColor={activeStore.accentColor} />
        )}
      </main>
    </div>
  );
}

export default App;
