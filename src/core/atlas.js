// Numbers for the home page hero, worked out only from what is saved on this device.
// Pure function. A missing count is never counted as zero: it is left out and the denominator says so.

// Takes the saved library entries; returns how many genes are saved, the variants analysed across
// the ones that have a count, and how many saved genes that count covers.
export function atlasStats(entries) {
  const withCount = entries.filter((e) => typeof e.analysed === 'number');
  return {
    genes: entries.length,
    variants: withCount.reduce((sum, e) => sum + e.analysed, 0),
    genesWithCount: withCount.length,
  };
}
