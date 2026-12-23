import { useEffect, useRef, useState } from 'react';
import { Gift, RotateCcw } from 'lucide-react';
import type { RewardPrize } from '../types/stamply';

interface ScratchCardCanvasProps {
  prizes: RewardPrize[];
  hintText: string;
  onReveal: (prize: RewardPrize) => void;
  accentColor: string;
}

export function ScratchCardCanvas({
  prizes,
  hintText,
  onReveal,
  accentColor,
}: ScratchCardCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawingRef = useRef(false);
  const revealedRef = useRef(false);

  const pickPrize = () => {
    const total = prizes.reduce((acc, p) => acc + Math.max(1, p.probability), 0);
    let r = Math.random() * total;
    for (const p of prizes) {
      r -= Math.max(1, p.probability);
      if (r <= 0) return p;
    }
    return prizes[0];
  };

  const [prize, setPrize] = useState<RewardPrize>(() => pickPrize());
  const [revealed, setRevealed] = useState(false);

  const paintFoil = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.globalCompositeOperation = 'source-over';
    const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
    grad.addColorStop(0, '#D4AF37');
    grad.addColorStop(0.5, '#F5D061');
    grad.addColorStop(1, '#B45309');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Subtle tactile diagonal shimmer lines
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 2;
    for (let i = -canvas.height; i < canvas.width + canvas.height; i += 18) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + canvas.height, canvas.height);
      ctx.stroke();
    }

    ctx.fillStyle = '#451A03';
    ctx.font = '700 15px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SCRATCH HERE', canvas.width / 2, canvas.height / 2);
  };

  useEffect(() => {
    revealedRef.current = false;
    setRevealed(false);
    paintFoil();
  }, [prize.id]);

  const checkProgress = () => {
    if (revealedRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    let cleared = 0;
    const totalPixels = canvas.width * canvas.height;
    for (let i = 3; i < data.length; i += 16) {
      if (data[i] === 0) cleared += 1;
    }
    const sampled = totalPixels / 4;
    if (cleared / sampled > 0.36) {
      revealedRef.current = true;
      setRevealed(true);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      onReveal(prize);
    }
  };

  const scratchAt = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas || revealedRef.current) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * canvas.width;
    const y = ((clientY - rect.top) / rect.height) * canvas.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(x, y, 22, 0, Math.PI * 2);
    ctx.fill();
    checkProgress();
  };

  const handleNewCard = () => {
    const next = pickPrize();
    setPrize(next);
    revealedRef.current = false;
    setRevealed(false);
    requestAnimationFrame(() => paintFoil());
  };

  return (
    <div className="space-y-3">
      <div className="relative w-full h-[148px] rounded-2xl overflow-hidden border border-[#E5E7EB] bg-[#FAF9F6] select-none touch-none">
        {/* Hidden prize layer */}
        <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center text-white mb-2"
            style={{ backgroundColor: accentColor }}
          >
            <Gift className="w-5 h-5" />
          </div>
          <div className="font-display font-extrabold text-base text-[#111827]">
            {prize.title}
          </div>
          <div className="text-[11px] text-[#6B7280] mt-0.5">
            Valid for {prize.expiryDays} days
          </div>
        </div>

        {/* Foil Canvas Layer */}
        <canvas
          ref={canvasRef}
          width={320}
          height={148}
          className={`absolute inset-0 w-full h-full cursor-pointer transition-opacity duration-300 ${
            revealed ? 'opacity-0 pointer-events-none' : 'opacity-100'
          }`}
          onPointerDown={(e) => {
            drawingRef.current = true;
            e.currentTarget.setPointerCapture(e.pointerId);
            scratchAt(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (!drawingRef.current) return;
            scratchAt(e.clientX, e.clientY);
          }}
          onPointerUp={() => {
            drawingRef.current = false;
          }}
          onPointerCancel={() => {
            drawingRef.current = false;
          }}
        />
      </div>

      <div className="flex items-center justify-between text-xs text-[#6B7280]">
        <span>{revealed ? 'Voucher unlocked & saved' : hintText}</span>
        {revealed && (
          <button
            type="button"
            onClick={handleNewCard}
            className="inline-flex items-center gap-1 font-semibold text-[#111827] cursor-pointer hover:underline"
          >
            <RotateCcw className="w-3 h-3" />
            Try another
          </button>
        )}
      </div>
    </div>
  );
}
