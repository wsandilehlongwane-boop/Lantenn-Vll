/**
 * Pure onboarding progress calculation.
 * Never starts at 0% (empty) so the setup feels welcoming and quick from the first card.
 */
export function computeOnboardingProgress(currentIndex: number, totalSteps: number): number {
  const safeTotal = Math.max(1, totalSteps);
  if (safeTotal === 1) return 100;
  const clampedIndex = Math.min(Math.max(0, currentIndex), safeTotal - 1);
  const startPercent = 20;
  const span = 100 - startPercent;
  return Math.round(startPercent + (clampedIndex / (safeTotal - 1)) * span);
}
