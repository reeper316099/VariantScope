// Prints a contrast table for both themes from the real CSS tokens: node scripts/contrast-report.mjs
import { contrast, pairs } from './lib/contrast.mjs';

for (const theme of ['dark', 'light']) {
  console.log(`\n## ${theme}\n| Pair | Ratio | Needs | Result |\n| --- | --- | --- | --- |`);
  for (const [label, fg, bg, min] of pairs(theme)) {
    const ratio = contrast(fg, bg);
    console.log(
      `| ${label} | ${ratio.toFixed(2)} | ${min} | ${ratio >= min ? 'pass' : '**FAIL**'} |`,
    );
  }
}
