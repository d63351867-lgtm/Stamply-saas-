import { useState } from 'react';
import type { RewardPrize } from '../types/stamply';

interface SpinWheelProps {
  prizes: RewardPrize[];
  spinLabel: string;
  spinningLabel: string;
  onWin: (prize: RewardPrize) => void;
  accentColor: string;
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeSlice(cx: number, cy: number, r: number, startAngle: number, endAngle: number) {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArc = endAngle - startAngle <= 180 ? 0 : 1;
  return `M ${cx} ${cy} L ${start.x} ${start.y} A ${r} ${r} 0 ${largeArc} 0 ${end.x} ${end.y} Z`;
}

export function SpinWheel({ prizes, spinLabel, spinningLabel, onWin, accentColor }: SpinWheelProps) {
  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);

  const count = prizes.length;
  const sliceAngle = 360 / Math.max(1, count);

  const pickWeightedPrize = (): number => {
    const total = prizes.reduce((acc, p) => acc + Math.max(1, p.probability), 0);
    let r = Math.random() * total;
    for (let i = 0; i < prizes.length; i += 1) {
      r -= Math.max(1, prizes[i].probability);
      if (r <= 0) return i;
    }
    return 0;
  };

  const handleSpin = () => {
    if (spinning || count === 0) return;
    setSpinning(true);
    const winningIndex = pickWeightedPrize();
    const targetSliceCenter = winningIndex * sliceAngle + sliceAngle / 2;
    const baseRotation = 360 - targetSliceCenter;
    const extraSpins = 5 * 360;
    const nextRotation = rotation + extraSpins + ((baseRotation - (rotation % 360) + 360) % 360);
    setRotation(nextRotation);

    setTimeout(() => {
      setSpinning(false);
      onWin(prizes[winningIndex]);
    }, 3400);
  };

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="relative w-[240px] h-[240px]">
        {/* Top pointer */}
        <div
          className="absolute left-1/2 -top-2 -translate-x-1/2 z-10 w-0 h-0"
          style={{
            borderLeft: '10px solid transparent',
            borderRight: '10px solid transparent',
            borderTop: '18px solid #111827',
            filter: 'drop-shadow(0 2px 3px rgba(0,0,0,0.2))',
          }}
        />

        {/* Rotating SVG Wheel */}
        <div
          className="w-full h-full rounded-full shadow-md border-4 border-white overflow-hidden"
          style={{
            transform: `rotate(${rotation}deg)`,
            transition: spinning
              ? 'transform 3.3s cubic-bezier(0.14, 0.85, 0.22, 1)'
              : 'none',
          }}
        >
          <svg viewBox="0 0 240 240" className="w-full h-full">
            {prizes.map((prize, idx) => {
              const start = idx * sliceAngle;
              const end = start + sliceAngle;
              const mid = start + sliceAngle / 2;
              const labelPos = polarToCartesian(120, 120, 74, mid);
              const shortText =
                prize.title.length > 15 ? prize.title.slice(0, 14) + '…' : prize.title;

              return (
                <g key={prize.id}>
                  <path
                    d={describeSlice(120, 120, 118, start, end)}
                    fill={prize.color}
                    stroke="#FFFFFF"
                    strokeWidth="2"
                  />
                  <text
                    x={labelPos.x}
                    y={labelPos.y}
                    fill="#FFFFFF"
                    fontSize="9.5"
                    fontWeight="700"
                    textAnchor="middle"
                    dominantBaseline="middle"
                    transform={`rotate(${mid + 90}, ${labelPos.x}, ${labelPos.y})`}
                  >
                    {shortText}
                  </text>
                </g>
              );
            })}
            <circle cx="120" cy="120" r="22" fill="#FFFFFF" />
            <circle cx="120" cy="120" r="16" fill="#111827" />
            <text
              x="120"
              y="121"
              fill="#FDE68A"
              fontSize="11"
              fontWeight="800"
              textAnchor="middle"
              dominantBaseline="middle"
            >
              ★
            </text>
          </svg>
        </div>
      </div>

      <button
        type="button"
        onClick={handleSpin}
        disabled={spinning}
        className="w-full py-3 rounded-xl text-sm font-semibold text-white transition-all cursor-pointer disabled:opacity-60 active:scale-[0.98]"
        style={{ backgroundColor: accentColor }}
      >
        {spinning ? spinningLabel : spinLabel}
      </button>
    </div>
  );
}
