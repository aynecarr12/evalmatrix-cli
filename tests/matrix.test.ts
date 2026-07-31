import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseFixtures, parseMatrixConfig, runMatrix, scoreResponse } from '../src/matrix.ts';
import { renderReport } from '../src/report.ts';

const CONFIG = [
  'fixtures = fixtures/rpc.jsonl',
  '[variant:baseline]',
  'prompt = Reply with jsonrpc, result, and id.',
  '[variant:strict]',
  'prompt = Reply with jsonrpc only.',
].join('\n');

const FIXTURE = JSON.stringify({
  id: 'rpc-1',
  prompt: 'call eth_blockNumber',
  expected: ['jsonrpc', 'result', 'id'],
  responses: {
    baseline: JSON.stringify({ jsonrpc: '2.0', result: '0x10', id: 1 }),
    strict: JSON.stringify({ jsonrpc: '2.0' }),
  },
});

test('parses matrix config and resolves fixture path', () => {
  const config = parseMatrixConfig(CONFIG, '/tmp/matrix.ini');
  assert.equal(config.fixturesPath, '/tmp/fixtures/rpc.jsonl');
  assert.deepEqual(config.variants.map((variant) => variant.name), ['baseline', 'strict']);
});

test('parses JSONL fixtures and normalizes expected tokens', () => {
  const fixtures = parseFixtures(FIXTURE);
  assert.equal(fixtures.length, 1);
  assert.deepEqual(fixtures[0].expected, ['jsonrpc', 'result', 'id']);
  assert.equal(fixtures[0].id, 'rpc-1');
});

test('scores partial responses', () => {
  assert.equal(scoreResponse('jsonrpc only', ['jsonrpc', 'result']), 0.5);
  assert.equal(scoreResponse('jsonrpc result', ['jsonrpc', 'result']), 1);
});

test('runs the matrix and renders a markdown table', () => {
  const config = parseMatrixConfig(CONFIG, '/tmp/matrix.ini');
  const fixtures = parseFixtures(FIXTURE);
  const results = runMatrix(config, fixtures);
  assert.equal(results[0].variant, 'baseline');
  assert.equal(results[0].passed, 1);
  assert.equal(results[0].score, 1);
  assert.equal(results[1].passed, 0);
  const report = renderReport(results, fixtures.length);
  assert.ok(report.includes('| baseline | 1/1 | 100.0% |'));
  assert.ok(report.includes('Top variant: baseline'));
});
