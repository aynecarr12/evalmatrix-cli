import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

export interface Variant {
  name: string;
  prompt: string;
}

export interface MatrixConfig {
  fixturesPath: string;
  variants: Variant[];
}

export interface Fixture {
  id: string;
  prompt: string;
  expected: string[];
  responses: Record<string, string>;
}

export interface VariantResult {
  variant: string;
  passed: number;
  total: number;
  score: number;
}

function normalize(value: string): string {
  return value.toLowerCase().replace(/\s+/g, ' ').trim();
}

function requireValue(value: string | undefined, label: string): string {
  if (!value || value.trim() === '') {
    throw new Error(`missing ${label}`);
  }
  return value.trim();
}

export function parseMatrixConfig(text: string, configPath: string): MatrixConfig {
  let fixturesPath = '';
  let current: Variant | null = null;
  const variants: Variant[] = [];

  for (const rawLine of text.split('\n')) {
    const line = rawLine.trim();
    if (line === '' || line.startsWith('#') || line.startsWith(';')) continue;

    if (line.startsWith('[') && line.endsWith(']')) {
      const section = line.slice(1, -1).trim();
      if (!section.startsWith('variant:')) {
        throw new Error(`unsupported section: ${section}`);
      }
      current = {
        name: requireValue(section.slice('variant:'.length), 'variant name'),
        prompt: '',
      };
      variants.push(current);
      continue;
    }

    const equals = line.indexOf('=');
    if (equals < 0) throw new Error(`invalid config line: ${line}`);
    const key = line.slice(0, equals).trim();
    const value = line.slice(equals + 1).trim();

    if (key === 'fixtures' && current === null) {
      fixturesPath = value;
    } else if (key === 'prompt' && current !== null) {
      current.prompt = value;
    } else {
      throw new Error(`unexpected key: ${key}`);
    }
  }

  fixturesPath = requireValue(fixturesPath, 'fixtures path');
  if (variants.length === 0) throw new Error('no variants configured');
  for (const variant of variants) {
    requireValue(variant.prompt, `prompt for ${variant.name}`);
  }
  return {
    fixturesPath: resolve(dirname(configPath), fixturesPath),
    variants,
  };
}

export function parseFixtures(text: string): Fixture[] {
  const fixtures: Fixture[] = [];

  for (const [index, rawLine] of text.split('\n').entries()) {
    const line = rawLine.trim();
    if (line === '') continue;

    let data: unknown;
    try {
      data = JSON.parse(line);
    } catch {
      throw new Error(`fixture line ${index + 1} is not JSON`);
    }
    if (typeof data !== 'object' || data === null) {
      throw new Error(`fixture line ${index + 1} must be an object`);
    }

    const record = data as Record<string, unknown>;
    const id = record.id;
    const prompt = record.prompt;
    const expected = record.expected;
    const responses = record.responses;
    if (
      typeof id !== 'string' ||
      typeof prompt !== 'string' ||
      !Array.isArray(expected) ||
      typeof responses !== 'object' ||
      responses === null
    ) {
      throw new Error(`fixture line ${index + 1} has invalid fields`);
    }

    const expectedTokens = expected
      .filter((item): item is string => typeof item === 'string')
      .map(normalize)
      .filter((item) => item !== '');
    if (expectedTokens.length === 0) {
      throw new Error(`fixture line ${index + 1} has no expected tokens`);
    }

    const responseMap: Record<string, string> = {};
    for (const [name, value] of Object.entries(responses as Record<string, unknown>)) {
      if (typeof value !== 'string') {
        throw new Error(`fixture line ${index + 1} has a non-string response`);
      }
      responseMap[name] = value;
    }

    fixtures.push({ id, prompt, expected: expectedTokens, responses: responseMap });
  }

  if (fixtures.length === 0) throw new Error('no fixtures found');
  return fixtures;
}

export function scoreResponse(response: string, expected: string[]): number {
  const normalized = normalize(response);
  const matched = expected.filter((token) => normalized.includes(token)).length;
  return matched / expected.length;
}

export function runMatrix(config: MatrixConfig, fixtures: Fixture[]): VariantResult[] {
  return config.variants.map((variant) => {
    let passed = 0;
    let scoreTotal = 0;

    for (const fixture of fixtures) {
      const response = fixture.responses[variant.name] ?? '';
      const score = scoreResponse(response, fixture.expected);
      scoreTotal += score;
      if (score >= 0.5) passed += 1;
    }

    return {
      variant: variant.name,
      passed,
      total: fixtures.length,
      score: fixtures.length === 0 ? 0 : scoreTotal / fixtures.length,
    };
  });
}

export async function loadFixtures(path: string): Promise<Fixture[]> {
  const text = await readFile(path, 'utf8');
  return parseFixtures(text);
}
