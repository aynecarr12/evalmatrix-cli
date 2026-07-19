import { readFile, writeFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { loadFixtures, parseMatrixConfig, runMatrix } from './matrix.ts';
import { renderReport } from './report.ts';

async function main(argv: string[]): Promise<number> {
  const parsed = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      out: { type: 'string' },
    },
  });

  if (parsed.positionals.length !== 1) {
    console.error('usage: evalmatrix matrix.ini --out report.md');
    return 2;
  }

  const outPath = parsed.values.out;
  if (!outPath) {
    console.error('missing --out');
    return 2;
  }

  try {
    const configPath = parsed.positionals[0];
    const configText = await readFile(configPath, 'utf8');
    const config = parseMatrixConfig(configText, configPath);
    const fixtures = await loadFixtures(config.fixturesPath);
    const results = runMatrix(config, fixtures);
    await writeFile(outPath, renderReport(results, fixtures.length), 'utf8');
    for (const result of results) {
      console.log(`${result.variant}: ${result.passed}/${result.total} (${(result.score * 100).toFixed(1)}%)`);
    }
    return 0;
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    return 2;
  }
}

main(process.argv.slice(2)).then((code) => {
  process.exitCode = code;
});
