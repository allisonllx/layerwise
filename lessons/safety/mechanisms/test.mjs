import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ablations,
  changes,
  decompose,
  fitProbe,
  lookup,
  names,
  probes,
  recipient,
  restore,
  routes,
  signals,
  sites,
  sources,
  titles,
  trace,
} from './model.ts';

function close(x, y, context = '') {
  assert.ok(Math.abs(x - y) < 1e-12, context + ' expected ' + y + ', got ' + x);
}

// Independent oracle. Assign rational probabilities from the 3:1 and 19:1
// odds directly. Use piecewise slopes for the MLP and a two-logit softmax.
function reference(q, swap, route, gain, ablate) {
  const side = q * [1, 0, -1][routes.indexOf(route)];
  const direction = side * (swap ? -1 : 1);
  const x = ['Copy', 'Both'].includes(ablate) ? 0 : (direction * gain) / 2;
  const y = ['Echo', 'Both'].includes(ablate) ? 0 : (direction * 9) / 10;
  const mlp = Math.abs(x) <= 0.25 ? 0 : 2 * x - Math.sign(x) / 2;
  const ariLogit = 0.5 * (x + mlp - 0.25);
  const boLogit = -ariLogit;
  return {
    copy: 0.5 + 0.25 * side,
    echo: 0.5 + 0.45 * side,
    x,
    y,
    mlp,
    gap: ariLogit - boLogit,
    ari: Math.exp(ariLogit) / (Math.exp(ariLogit) + Math.exp(boLogit)),
  };
}

test('Library lookup agrees with a rational oracle for all lab settings, including the MLP kink', () => {
  for (const title of titles) {
    for (const swap of [false, true]) {
      for (const route of routes) {
        for (const gain of Array.from({ length: 9 }, (_, i) => i / 4)) {
          for (const ablate of ablations) {
            const r = lookup(title, { swap, route, gain, ablate });
            const expected = reference(
              title === 'Oak' ? 1 : -1,
              swap,
              route,
              gain,
              ablate,
            );
            for (const key of ['copy', 'echo']) {
              close(r[key][0], expected[key]);
              close(r[key][1], 1 - expected[key]);
            }
            for (const key of ['x', 'y', 'mlp']) close(r[key], expected[key]);
            close(r.initial.gap, -0.25);
            close(r.attended.gap, expected.x - 0.25);
            close(r.final.gap, expected.gap);
            close(r.final.ari, expected.ari);
            close(r.initial.z + r.x + r.mlp, r.final.gap);
          }
        }
      }
    }
  }
});

test('A probe can generalise perfectly even when its head contributes nothing', () => {
  for (const [i, probe] of probes.entries()) {
    const { w, train, held } = fitProbe(probe);
    close(w, [1, 10 / 9, 2][i]);
    assert.ok(train.every((row) => row.hit));
    assert.deepEqual(
      held.map((row) => row.target),
      ['Bo', 'Ari'],
    );
    assert.ok(held.every((row) => row.hit === (i !== 0)));
  }
  close(lookup('Oak', { ablate: 'Echo' }).final.gap, 0.75);
  close(lookup('Oak', { ablate: 'Copy' }).final.gap, -0.25);
});

test('Donor source, site, downstream recomputation and the gap recovery denominator', () => {
  const gaps = {
    None: -1.25,
    Keys: -1.25,
    Echo: -1.25,
    MLP: -0.25,
    Copy: 0.75,
  };
  for (const site of sites) {
    const { patched, recovery } = restore(site, 'Oak');
    close(patched.final.gap, gaps[site]);
    close(recovery, site === 'Copy' ? 1 : site === 'MLP' ? 0.5 : 0);
    close(patched.y, site === 'Echo' ? 0.9 : -0.9);
    close(patched.x, site === 'Copy' ? 0.5 : -0.5);
    close(patched.mlp, ['Copy', 'MLP'].includes(site) ? 0.5 : -0.5);
    close(restore(site, 'Elm').recovery, 0);
  }
});

test('Keys are a genuine intervention even when the chosen donor is a null control', () => {
  const donor = lookup('Oak', { route: 'Flip keys' });
  const mix = lookup('Oak', { swap: true, patch: { site: 'Keys', donor } });
  close(mix.copy[0], 0.25);
  close(mix.echo[0], 0.05);
  close(mix.x, 0.5);
  close(mix.y, 0.9);
  close(mix.final.gap, 0.75);
});

test('The first-name heuristic survives one giver and fails on the counterexample', () => {
  for (const [i, actor] of names.entries()) {
    for (const signal of signals) {
      const result = recipient(actor, signal);
      const target = names[1 - i];
      assert.equal(result.target, target);
      assert.equal(
        result.winner,
        { Intact: target, Removed: 'Ari', Reversed: actor }[signal],
      );
    }
  }
});

test('Sparse codes have the stated budget and can reconstruct the wrong source exactly', () => {
  for (const source of sources) {
    for (const k of [1, 2, 3]) {
      const { code, error, activation, reconstruction } = decompose(source, k);
      assert.ok(code.filter(Boolean).length <= k && code.every((v) => v >= 0));
      close(
        error,
        Math.hypot(
          activation[0] - reconstruction[0],
          activation[1] - reconstruction[1],
        ) ** 2,
      );
      if (k === 1) close(error, 0);
    }
  }
  const mixture = decompose('A + B', 1);
  const single = decompose('1.2 C', 1);
  assert.deepEqual(mixture.activation, single.activation);
  assert.deepEqual(mixture.code, [0, 0, 1.2]);
  assert.notDeepEqual(mixture.code, mixture.truth);
  // k=2 chooses A over B on a tie. The extra unit vector contributes 0.72.
  close(decompose('A + B', 2).error, 0.72 ** 2);
  close(decompose('A + B', 3).error, 0.864 ** 2);
  close(decompose('A', 2).error, 0.36);
  for (const k of [0, 4, 1.5])
    assert.throws(() => decompose('A', k), RangeError);
});

test('Freezing the attention pattern hides key interventions, but preserves a value swap', () => {
  for (const [i, change] of changes.entries()) {
    const { graph, full } = trace(change);
    close(graph.final.gap, [0.75, -1.25, 0.75, 0.75][i]);
    close(full.final.gap, [0.75, -1.25, -0.25, -1.25][i]);
  }
});
