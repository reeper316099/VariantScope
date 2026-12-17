// Allele-frequency scale shared by the lollipop plot and the table's frequency bars. Pure functions.

// Height cap: absent variants are drawn at the cap; present ones at -log10(AF), at most the cap.
export const HEIGHT_CAP = 7;

// Returns how full a frequency bar should be, 0 to 100, or null when the frequency is not
// available (so the UI draws no bar at all, never an empty-looking "zero" bar).
// A rarer variant (smaller AF) gets a longer bar, matching the plot's height = -log10(AF).
// An AF of 0 (absent from gnomAD) is a full bar.
export function frequencyBarPercent(af) {
  if (af === null || af === undefined || Number.isNaN(af)) return null;
  if (af <= 0) return 100;
  return Math.round(Math.min(100, Math.max(0, (-Math.log10(af) / HEIGHT_CAP) * 100)));
}
