// Complements check-reader-browser.mjs with numerical and interaction checks.
// Playwright is a review tool installed outside the application.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { foundationSteps, lessons } from '../lib/lesson-catalog.ts';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = process.env.BASE_URL ?? 'http://localhost:3000';
const browser = await chromium.launch();
const errors = [];

function controls(page) {
  const chapter = (id) => page.locator('section[data-chapter="' + id + '"]');
  const click = (id, name) =>
    chapter(id)
      .getByRole('button', { name, exact: typeof name === 'string' })
      .click();
  const key = (id, stroke, n = 0) =>
    chapter(id).getByRole('slider').nth(n).press(stroke);
  const check = async (id, re) => {
    const text = (await chapter(id).locator('.figure').innerText()).replace(
      /\s+/g,
      ' ',
    );
    assert.match(
      text,
      re,
      page.url() + ' ' + id + ' needed ' + re + ' in ' + text,
    );
  };
  return { chapter, click, key, check };
}

async function network({ click, check, key, chapter }) {
  await click('overview', /East/);
  await check('neuron', /−1.5/);
  await key('neuron', 'End');
  await check('limit', /2 of 4/);
  await click('limit', 'Reset weights');
  await check('limit', /3 of 4/);
  await click('hidden', 'Skip ReLU');
  await check('hidden', /Sum = 0/);
  await click('hidden', 'With ReLU');
  await check('hidden', /Sum = 1/);
  await check('output', /88.1%/);
  await click('output', /Sky/);
  await check('output', /11.9%/);
  await key('output', 'End', 1);
  await check('loss', /73\.1%/);
  await key('output', 'End');
  await click('loss', /West/);
  await check('loss', />99\.9%/);
  await click('loss', 'Try Sky at 4 and −2');
  await check('loss', /Mean loss · 0\.127/);
  const lossFormula = chapter('loss').locator('.nn-inspector summary');
  await check('loss', /Loss for Sky 0\.127/);
  assert.doesNotMatch(await chapter('loss').innerText(), /−ln/);
  await lossFormula.click();
  await check('loss', /88\.08%.*−ln\(0\.8808\) ≈ 0\.127/);
  await key('loss', 'ArrowLeft');
  await key('loss', 'ArrowLeft');
  await check('loss', /Loss for Sky .*0\.049/);
  await check('loss', /Mean loss · 0\.181/);
  await click('loss', /West/);
  await check('loss', /Loss for West .*0\.313/);
  await check('loss', /−ln\(0\.7311\) ≈ 0\.313/);
  await lossFormula.click();
  await check('output', /73\.1%/);
  const training = chapter('training');
  const inspector = training.locator('.nn-inspector');
  const predictions = async () =>
    training
      .locator('tbody tr')
      .evaluateAll((rows) => rows.map((row) => row.cells[3].innerText));
  assert.equal(
    await inspector.getByRole('button', { name: 'Bias' }).isVisible(),
    false,
  );
  assert.equal(
    await training
      .getByRole('link', { name: 'Learning from errors' })
      .getAttribute('href'),
    '/training/gradients#backward',
  );
  assert.deepEqual(await predictions(), Array(4).fill('50.0%'));
  await inspector.locator('summary').click();
  await check('training', /Mean = −0\.25/);
  await click('training', 'Bias');
  await check('training', /Mean = 0\./);
  await click('training', 'Train one step');
  assert.deepEqual(await predictions(), ['73.1%', '73.1%', '50.0%', '50.0%']);
  await check('training', /Output weight 1 Bias 0/);
  await check('training', /Next bias .*≈ −0\.462/);
  await inspector.locator('summary').click();
  await click('training', 'Train one step');
  assert.deepEqual(await predictions(), ['74.6%', '74.6%', '38.6%', '38.6%']);
  await check('training', /Output weight 1\.538 Bias −0\.462/);
  await click('training', 'Finish');
  assert.deepEqual(await predictions(), ['95.1%', '95.1%', '7.5%', '7.5%']);
  await check('training', /Mean loss 0\.064/);
  await click('training', 'Reset');
  await check('training', /Mean loss 0.693/);
  await click('test', 'Sharp edge');
  const odds = chapter('test').locator('.nn-odds');
  const p = await odds.innerText();
  await click('test', 'Swap sides');
  assert.equal(await odds.innerText(), p);
  await click('test', 'Faint edge');
  await check('test', /Flat\./);
  await click('recap', /Tower/);
  await check('recap', /7.5%/);
}
async function recurrent({ click, check, key, chapter }) {
  await click('state', 'All three days');
  await check('state', /one extra day/);
  await key('update', 'Home');
  await check('update', /negative/);
  await chapter('unroll').locator('.rnn-lab > button').click();
  await check('unroll', /Thursday/);
  await key('unroll', 'Home');
  await check('unroll', /Nothing/);
  await click('readout', 'Tuesday pot');
  await key('readout', 'End');
  await check('readout', /8 marks/);
  await key('order', 'ArrowLeft');
  await key('order', 'ArrowLeft');
  await check('order', /Same state/);
  const update = chapter('train').locator('.fd-action');
  await update.click();
  await check('train', /0\.0144/);
  await click('train', '1 mark');
  await update.click();
  await check('train', /0\.0784/);
  await key('gradients', 'End');
  await check('gradients', /256/);
  await key('gradients', 'End', 1);
  await check('gradients', /1024/);
  await key('gradients', 'Home');
  await check('gradients', /1\/1024/);
  // The small, early gradients must remain visible below long decimal labels.
  const path = chapter('gradients').locator('.rnn-path');
  assert.ok(
    await path.evaluate((el) => {
      const bars = Array.from(el.children);
      const highest = Math.min(
        ...bars.map((b) => b.getBoundingClientRect().top),
      );
      return [...el.querySelectorAll('b')].every(
        (label) => label.getBoundingClientRect().bottom <= highest,
      );
    }),
  );
  await key('gates', 'End');
  await check('gates', /copies/);
  await key('recap', 'ArrowRight');
  await check('recap', /3 marks/);
}
async function vision({ click, check, key, chapter }) {
  await click('patches', /Patch D,/);
  await check('projection', /−1\.5, 0/);
  await click('projection', 'A');
  await check('projection', /1\.5, 0/);
  await click('position', 'Swap balloons');
  await check('readout', /Blue higher/);
  assert.match(
    await chapter('readout').locator('.lead').innerText(),
    /0\.476 × \(−1\) = −0\.476/,
  );
  await click('position', 'Height on');
  await check('readout', /Tie/);
  assert.match(
    await chapter('readout').locator('.lead').innerText(),
    /0\.476 × \(0\) = 0\.000/,
  );
  await click('attention', 'B');
  await check('attention', /20\.0%/);
  await click('attention', 'Class');
  await check('attention', /47\.6%/);
  await click('readout', 'Height off');
  await click('readout', 'Swap balloons');
  await check('readout', /Red higher/);
  await key('shortcut', 'End');
  await check('shortcut', /Blue higher/);
  await click('cost', '8 px');
  await check('cost', /616,225/);
  await click('cost', '3 × 3 filter');
  await check('cost', /9 patches/);
  await click('recap', 'Move red to C');
  await check('recap', /Blue higher/);
}
async function autoencoder({ click, check, key, chapter }) {
  await click('overview', 'Decode');
  await check('overview', /both glow at 6/);
  await click('overview', 'Check');
  await check('overview', /2 too bright/);
  await key('encoder', 'End');
  await check('decoder', /8 × 1 \+ 4 × 0 = 8/);
  await key('decoder', 'Home', 1);
  await key('decoder', 'ArrowRight', 1);
  await key('decoder', 'ArrowRight', 1);
  await check('decoder', /exact match/);
  await click('decoder', '4, 8');
  await check('loss', /36\) ÷ 2 = 18/);
  await click('loss', 'Average for both');
  await check('loss', /÷ 2 = 4/);
  await click('training', 'Train one step');
  await check('training', /Mean loss 11\.07/);
  await click('training', 'Finish');
  await check('training', /Mean loss 1\b/);
  await click('training', 'Right at half');
  await click('training', 'Finish');
  await check('training', /Mean loss 0\b/);
  await click('training', 'Reset');
  await check('training', /Mean loss 7\.5/);
  await click('bottleneck', 'Swap lights');
  await check('bottleneck', /Loss 4/);
  await click('bottleneck', 'Two numbers');
  await check('bottleneck', /Loss 0/);
  await key('bottleneck', 'Home');
  await key('bottleneck', 'End', 1);
  await check('bottleneck', /Loss 0/);
  await key('sampling', 'Home');
  await check('sampling', /outside the range/);
  await chapter('sampling').locator('.ae-landmarks button').first().click();
  await check('sampling', /2 of 4 nights/);
  await click('sampling', 'Draw a code');
  await click('sampling', 'Draw a code');
  await check('sampling', /of 2 draws/);
  await click('recap', '10, 5');
  await check('recap', /Loss 0/);
}
const flows = {
  'neural-network': network,
  rnn: recurrent,
  vit: vision,
  autoencoder,
};
async function visit(width) {
  const page = await browser.newPage({
    viewport: { width, height: width < 900 ? 844 : 950 },
    reducedMotion: 'reduce',
  });
  page.setDefaultTimeout(10000);
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 180));
  });
  const c = controls(page);
  for (const [slug, run] of Object.entries(flows)) {
    const lesson = lessons.find((l) => l.id === slug);
    const ids = foundationSteps[slug];
    const anchor = ids[3];
    await page.goto(root + lesson.href + '#' + anchor, {
      waitUntil: 'networkidle',
    });
    await c.chapter(anchor).locator('h2:focus').waitFor();
    assert.deepEqual(
      await page
        .locator('section[data-chapter]')
        .evaluateAll((els) => els.map((el) => el.dataset.chapter)),
      ids,
    );
    for (const item of lesson.concepts) assert.ok(ids.includes(item.step));
    for (const theme of ['Journal', 'Playbook']) {
      await page.getByRole('button', { name: theme, exact: true }).click();
      await page.locator('.lesson-reader.' + theme.toLowerCase()).waitFor();
      const opening = c.chapter('story');
      const before = await page.locator('.figure').allInnerTexts();
      for (const choice of await opening.locator('.matchlist button').all()) {
        await choice.click();
        assert.equal(await choice.getAttribute('aria-pressed'), 'true');
        assert.ok((await opening.locator('.note').innerText()).length > 25);
      }
      await opening.locator('.continue').click();
      await c.chapter(ids[1]).locator('h2:focus').waitFor();
      await run(c);
      const over = await page.locator('.foundations').evaluate((root) =>
        [
          ...root.querySelectorAll(
            '.panel,.figure,.figure *,.matchlist,.continue,.caption,.tip',
          ),
        ]
          .filter(
            (n) =>
              n.clientWidth &&
              n.scrollWidth > n.clientWidth + 3 &&
              !n.closest('svg,.sr-only') &&
              !n.matches('input,select'),
          )
          .map((n) => [n.className, n.scrollWidth - n.clientWidth])
          .slice(0, 10),
      );
      assert.deepEqual(
        over,
        [],
        slug + ' ' + theme + ' overflow ' + JSON.stringify(over),
      );
      await c.chapter('recap').locator('button.continue').click();
      await page.locator('[data-chapter="story"][data-current]').waitFor();
      assert.equal(await opening.locator('.note').count(), 0);
      assert.deepEqual(await page.locator('.figure').allInnerTexts(), before);
      console.log(width, slug, theme, 'passed');
    }
  }
  await page.close();
}
try {
  await Promise.all(
    (process.env.WIDTHS ?? '1440,390').split(',').map(Number).map(visit),
  );
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
