import { INDUSTRY_META } from '../data/presets';
import type { IndustryPresetId } from '../types/stamply';

interface PresetStripProps {
  activePreset: IndustryPresetId;
  onSelectPreset: (preset: IndustryPresetId) => void;
  rightLabel?: string;
}

const PRESET_ORDER: IndustryPresetId[] = ['coffee', 'salon', 'bakery', 'fitness'];

export function PresetStrip({ activePreset, onSelectPreset, rightLabel }: PresetStripProps) {
  return (
    <div className="border-b border-[#E5E7EB]/80 bg-white/70">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 overflow-x-auto">
          <span className="text-xs font-medium text-[#6B7280] whitespace-nowrap shrink-0 mr-1">
            Live industry preset:
          </span>
          <div className="flex items-center gap-1 p-1 bg-[#F3F4F6] rounded-xl">
            {PRESET_ORDER.map((id) => {
              const meta = INDUSTRY_META[id];
              const isActive = activePreset === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onSelectPreset(id)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 transition-all cursor-pointer flex items-center gap-1.5 ${
                    isActive
                      ? 'bg-white text-[#111827] shadow-xs'
                      : 'text-[#4B5563] hover:text-[#111827]'
                  }`}
                >
                  <span aria-hidden="true">{meta.emoji}</span>
                  <span>{meta.shortLabel}</span>
                </button>
              );
            })}
          </div>
        </div>
        {rightLabel && (
          <p className="text-xs text-[#6B7280] hidden lg:block whitespace-nowrap shrink-0">
            {rightLabel}
          </p>
        )}
      </div>
    </div>
  );
}
