const fs = require('node:fs');
const ts = require('typescript');
const Module = require('node:module');
const assert = require('node:assert/strict');
const path = require('node:path');
const filename = path.resolve(__dirname, '../lessons/mamba/recall.ts');
const mod = new Module(filename, module);
mod._compile(
  ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  }).outputText,
  filename,
);
const { recallExamples, recallState, recallVector, encodeCards } = mod.exports;
const first = encodeCards(recallExamples[0].tokens);
assert.deepEqual(first.values, [0.5, 0.2, 1, 0.2]);
assert.deepEqual(first.marks, [1, 0, 1, 0]);
const other = encodeCards(recallExamples[1].tokens);
assert.deepEqual(first.values, other.values);
assert.deepEqual(other.marks, [1, 0, 0, 0]);
for (const [i, e] of recallExamples.entries()) {
  assert.equal(recallState(e.tokens, 0, true), null);
  assert.equal(
    recallState(e.tokens, e.tokens.length, true),
    ['B', 'A', 'B'][i],
  );
  assert.equal(recallState(e.tokens, e.tokens.length, false), 'C');
  for (let n = 0; n <= e.tokens.length; n++) {
    const prefix = e.tokens.slice(0, n);
    const expected =
      prefix.filter((t) => t.marked && t.letter !== '?').at(-1)?.letter ?? null;
    assert.equal(recallState(e.tokens, n, true), expected);
    assert.equal(
      recallState([...e.tokens, { letter: 'A', marked: true }], n, true),
      expected,
    );
    assert.deepEqual(
      recallVector(expected),
      ['A', 'B', 'C'].map((v) => (v === expected ? 1 : 0)),
    );
  }
}
assert.equal(
  recallState(
    [
      { letter: 'C', marked: false },
      { letter: '?', marked: false },
    ],
    2,
    true,
  ),
  null,
);
console.log(
  'Recall checks passed: prefix causality, marker changes, gap retention, baseline failures and empty-state coding.',
);
