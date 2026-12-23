import confetti from 'canvas-confetti';

export function fireRewardConfetti(accentColor = '#059669') {
  try {
    confetti({
      particleCount: 55,
      spread: 68,
      origin: { y: 0.62 },
      colors: [accentColor, '#F59E0B', '#10B981', '#FDE68A', '#111827'],
      ticks: 180,
      gravity: 1.05,
      scalar: 0.95,
    });
  } catch {
    // Gracefully skip if canvas context unavailable
  }
}

export function fireMiniStampBurst(accentColor = '#059669') {
  try {
    confetti({
      particleCount: 16,
      spread: 42,
      startVelocity: 22,
      origin: { y: 0.58 },
      colors: [accentColor, '#F59E0B', '#34D399'],
      ticks: 90,
      scalar: 0.72,
    });
  } catch {
    // Gracefully skip
  }
}
