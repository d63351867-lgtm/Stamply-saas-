import type { AppView } from '../types/stamply';
import { StamplyLogo } from './StamplyLogo';

interface TopBarProps {
  activeView: AppView;
  accentColor: string;
  onSelectView: (view: AppView) => void;
}

const NAV_ITEMS: { id: AppView; label: string }[] = [
  { id: 'landing', label: 'Overview' },
  { id: 'merchant', label: 'Merchant Studio' },
  { id: 'wallet', label: 'Customer Wallet' },
  { id: 'admin', label: 'Super Admin' },
];

export function TopBar({ activeView, accentColor, onSelectView }: TopBarProps) {
  return (
    <header className="sticky top-0 z-40 bg-[#FAF9F6]/92 backdrop-blur-md border-b border-[#E5E7EB]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4 md:gap-8">
        {/* Zone 1: Clean single-line brand mark */}
        <button
          type="button"
          onClick={() => onSelectView('landing')}
          className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#059669] rounded-lg"
        >
          <StamplyLogo size={30} accentColor={accentColor} />
          <span className="font-display text-lg font-extrabold tracking-tight text-[#111827]">
            Stamply
          </span>
        </button>

        {/* Zone 2: Single-line navigation links */}
        <nav aria-label="Primary" className="hidden md:flex items-center gap-6">
          {NAV_ITEMS.map((item) => {
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectView(item.id)}
                className={`relative py-2 text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'text-[#111827] font-semibold'
                    : 'text-[#4B5563] hover:text-[#111827]'
                }`}
              >
                {item.label}
                {active && (
                  <span
                    className="absolute left-0 right-0 -bottom-[1px] h-0.5 rounded-full"
                    style={{ backgroundColor: accentColor }}
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={() => onSelectView(activeView === 'wallet' ? 'merchant' : 'wallet')}
            className="px-4 py-2 text-sm font-semibold text-white rounded-xl transition-transform active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer shadow-xs"
            style={{ backgroundColor: accentColor }}
          >
            {activeView === 'wallet' ? 'Merchant Studio' : 'Try Live Demo'}
          </button>
        </div>
      </div>

      {/* Mobile compact view switcher row */}
      <div className="md:hidden border-t border-[#E5E7EB]/80 bg-[#FAF9F6] px-2 py-1.5 flex items-center gap-1 overflow-x-auto">
        {NAV_ITEMS.map((item) => {
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectView(item.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors ${
                active ? 'bg-[#111827] text-white' : 'text-[#4B5563] hover:bg-[#E5E7EB]/60'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>
    </header>
  );
}
