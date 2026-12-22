import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import Module from 'node:module';
import ts from 'typescript';
const filename = path.resolve(import.meta.dirname, '../lessons/mamba/model.ts');
const loaded = new Module(filename);
loaded.filename = filename;
loaded._compile(
  ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
    },
  }).outputText,
  filename,
);
const { run, examples, A, D, survivingWrites } = loaded.exports;
let count = 0;
function near(a, b) {
  assert.ok(Math.abs(a - b) < 1e-10, `${a} != ${b}`);
  count++;
}
// Independently unroll the recurrence into a sum of each past input contribution.
for (const e of examples) {
  const rows = run(e.values, e.marks);
  rows.forEach((r, t) => {
    for (let d = 0; d < 4; d++)
      for (let n = 0; n < 2; n++) {
        const parts = survivingWrites(rows, t, d, n);
        let total = 0;
        for (let k = 0; k <= t; k++) {
          const survival = Math.exp(
            A[d][n] *
              rows.slice(k + 1, t + 1).reduce((s, v) => s + v.delta[d], 0),
          );
          const left =
            rows[k].delta[d] * rows[k].B[n] * rows[k].u[d] * survival;
          near(left, parts[k]);
          total += left;
        }
        near(total, r.state[d][n]);
        assert.ok(r.retain[d][n] > 0 && r.retain[d][n] < 1);
      }
    // Removing the future must not change any result in the prefix.
    assert.deepEqual(
      run(e.values.slice(0, t + 1), e.marks.slice(0, t + 1)),
      rows.slice(0, t + 1),
    );
    for (let d = 0; d < 4; d++)
      near(
        r.gated[d],
        ((r.state[d][0] * r.C[0] + r.state[d][1] * r.C[1] + D[d] * r.u[d]) *
          r.z[d]) /
          (1 + Math.exp(-r.z[d])),
      );
  });
}
const zero = run([0, 0, 0], [0, 0, 0]);
for (const r of zero) {
  assert.deepEqual(r.output, [0, 0]);
  assert.deepEqual(r.state, [
    [0, 0],
    [0, 0],
    [0, 0],
    [0, 0],
  ]);
}
const first = run([1], [1])[0];
assert.deepEqual(first.x, [1.7, 1.5, 0.4, 0.7]);
first.conv.forEach((v, i) => near(v, first.x[i] * 0.8));
assert.notDeepEqual(
  run(examples[0].values, examples[0].marks).at(-1).state,
  run(examples[1].values, examples[1].marks).at(-1).state,
);
// Fixtures independently computed with float64 PyTorch matrix projections and conv1d.
import fixtures from './fixtures/mamba-reference.json' with { type: 'json' };
fixtures.forEach((fixture, i) => {
  const result = run(examples[i].values, examples[i].marks);
  result.forEach((r, t) => {
    r.output.forEach((v, j) => near(v, fixture.output[t][j]));
    r.state.flat().forEach((v, j) => near(v, fixture.state[t][j]));
  });
});
console.log(
  `Mamba checks passed: ${count} numeric comparisons, independently unrolled states, causal prefixes, zero-input fixture and PyTorch reference outputs.`,
);
