import type { VariantResult } from './matrix.ts';

export function renderReport(results: VariantResult[], fixtureCount: number): string {
  const lines = [
    '# Eval Matrix Report',
    '',
    `Fixtures: ${fixtureCount}`,
    '',
    '| Variant | Passed | Score |',
    '| --- | ---: | ---: |',
  ];

  for (const result of results) {
    lines.push(`| ${result.variant} | ${result.passed}/${result.total} | ${(result.score * 100).toFixed(1)}% |`);
  }

  lines.push('');
  const best = [...results].sort((a, b) => b.score - a.score || a.variant.localeCompare(b.variant))[0];
  if (best) lines.push(`Top variant: ${best.variant}`);
  lines.push('');
  return lines.join('\n');
}
