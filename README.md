# evalmatrix-cli

A small offline evaluator for prompt-variant matrices over JSONL fixture files. It parses a matrix config, scores recorded responses against expected tokens, and writes a Markdown report.

```sh
node --experimental-strip-types src/main.ts matrix.ini --out report.md
```

The config points at a JSONL fixture file and declares one `[variant:name]` section per prompt variant. Each fixture line carries recorded responses keyed by variant.

Tests: `node --experimental-strip-types --test tests/*.test.ts`.
