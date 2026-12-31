import { checkOpening } from './check-opening.mjs';
// Optional review tool. Supply Playwright via NODE_PATH without changing application dependencies.
import { createRequire } from 'node:module';
import { mkdir } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { retrieval } from '../lib/retrieval-catalog.ts';
import { training } from '../lib/training-catalog.ts';
import { compute } from '../lib/compute-catalog.ts';
import { modern } from '../lib/modern-catalog.ts';
import { systems } from '../lib/systems-catalog.ts';

const { chromium } = createRequire(import.meta.url)('playwright');
const base = process.env.BASE_URL ?? 'http://localhost:3000';
const directory = process.env.SHOTS ?? '/tmp/layerwise-review';
await mkdir(directory, { recursive: true });
const browser = await chromium.launch();
const failures = [];
function checkPage(page) {
  page.setDefaultTimeout(30000);
  page.on('pageerror', (e) => failures.push([page.url(), e.message]));
  page.on('console', (m) => {
    if (m.type() === 'error')
      failures.push([page.url(), m.text().slice(0, 220)]);
  });
}
async function checkLayout(page, tag) {
  const issues = await page.evaluate(() =>
    Array.from(
      document.querySelectorAll(
        '.reader,header,main,.panel,.sys-lab *,.sys-notes *,.story-figure *',
      ),
    )
      .filter(
        (el) =>
          el.clientWidth > 0 &&
          el.scrollWidth > el.clientWidth + 3 &&
          el instanceof HTMLElement &&
          // KaTeX clips a parallel MathML copy to 1px for assistive technology.
          !el.closest('.katex-mathml') &&
          !['SELECT', 'INPUT'].includes(el.tagName) &&
          getComputedStyle(el).overflowX !== 'auto',
      )
      .map((el) => [el.tagName, el.className, el.scrollWidth - el.clientWidth])
      .slice(0, 6),
  );
  if (issues.length) {
    console.log('Overflow', tag, issues);
    failures.push([tag, issues]);
  }
}
async function exercise(page, tag) {
  const lab = page.locator('.sys-lab');
  for (const more of await lab.locator('.sys-investigate > summary').all())
    await more.click();
  for (const b of await lab
    .locator(
      '.sys-choice button,button:not(.sys-choice button,.sys-play button)',
    )
    .all()) {
    // GQA alone exposes a second, conditional group of choices.
    if (tag.endsWith('-cache-groups') && !(await b.isVisible())) continue;
    await b.click();
    if ((await b.getAttribute('aria-pressed')) !== null)
      assert.equal(await b.getAttribute('aria-pressed'), 'true');
  }
  for (const range of await lab.locator('.sys-range input').all()) {
    for (const key of ['Home', 'End']) {
      await range.press(key);
      assert.equal(
        await range.inputValue(),
        await range.getAttribute(key === 'Home' ? 'min' : 'max'),
      );
    }
  }
  const play = lab.locator('.sys-play');
  if (await play.count()) {
    const action = play.locator('.action');
    const slider = play.locator('input');
    if (await play.locator('[title="Reset"]').isEnabled())
      await play.locator('[title="Reset"]').click();
    if (await action.isEnabled()) {
      await action.click();
      await page.waitForFunction(
        () => document.querySelector('.sys-play input').valueAsNumber > 0,
      );
      if ((await action.textContent()) === 'Pause') await action.click();
      await play.locator('[title="Step back"]').click();
      await play.locator('[title="Step forward"]').click();
      await slider.press('End');
      assert.equal(await action.textContent(), 'Replay');
      await action.click();
      assert.equal(await slider.inputValue(), '0');
      await action.click();
      await slider.press('End');
      await play.locator('[title="Reset"]').click();
      assert.equal(await slider.inputValue(), '0');
    }
  }
  await page.getByRole('button', { name: 'Playbook', exact: true }).click();
  for (const summary of await page
    .locator('details:not(.sys-investigate) > summary')
    .all())
    await summary.click();
  await checkLayout(page, tag + ' extreme');
  assert.doesNotMatch(
    await page.locator('main').innerText(),
    /(?<!invalid number \()NaN|undefined/,
  );
  await page.getByRole('button', { name: 'Journal', exact: true }).click();
}
async function retrievalChecks(page, step) {
  const lab = page.locator('.sys-lab');
  for (const select of await lab.locator('select').all()) {
    const n = await select.locator('option').count();
    await select.selectOption({ index: n - 1 });
    await select.selectOption({ index: 0 });
  }
  if (step === 'trace') {
    const input = lab.getByRole('searchbox');
    await input.fill('xyz');
    assert.match(await lab.innerText(), /No evidence found/);
    await input.fill('evening boat');
    assert.doesNotMatch(await lab.innerText(), /No evidence found/);
    await input.fill('night ferry bike');
  }
  if (step === 'chunks') {
    const [size, overlap] = await lab.locator('.sys-range input').all();
    await size.press('End');
    await overlap.press('End');
    await size.press('Home');
    assert.equal(await overlap.inputValue(), await overlap.getAttribute('max'));
    await size.press('ArrowRight');
  }
  if (step === 'gain') {
    await lab.getByRole('button', { name: 'A B C', exact: true }).click();
    assert.match(
      await lab.locator('.sys-result').innerText(),
      /NDCG@3.*= 1(?:\.0+)?/,
    );
    await lab.getByRole('button', { name: 'B C A', exact: true }).click();
  }
}
async function trainingChecks(page, step) {
  const lab = page.locator('.sys-lab');
  const result = lab.locator('.sys-result');
  const end = () => lab.locator('.sys-play input').press('End');
  if (step === 'prediction')
    assert.equal(await result.locator('strong').innerText(), '0.693');
  if (step === 'backward') {
    await end();
    assert.equal(await result.locator('strong').innerText(), '0.474');
  }
  const choose = (name) =>
    lab.getByRole('button', { name, exact: true }).click();
  if (step === 'hidden') {
    await choose('2 + 3 =');
    assert.match(await result.innerText(), /26\.9%/);
    await choose('4');
    assert.match(await result.innerText(), /move this score by 0\.2/);
  }
  if (step === 'paths') {
    await end();
    const dh = lab.locator('.tg-node b');
    assert.equal(await dh.innerText(), '−0.5');
    await choose('2');
    assert.equal(await dh.innerText(), '0');
    assert.match(await result.innerText(), /move equally/);
    await choose('3');
    assert.equal(await dh.innerText(), '0.8808');
    assert.match(await result.innerText(), /small decrease/);
  }
  if (step === 'relu') {
    const bias = lab.getByRole('slider');
    await bias.press('Home');
    assert.match(await result.innerText(), /zero gradient/);
    await bias.press('ArrowRight');
    await bias.press('ArrowRight');
    assert.match(await result.innerText(), /corner/);
    await bias.press('End');
    await choose('2 + 3 =');
    const slopes = await lab.locator('.tg-reverse b').allTextContents();
    assert.match(slopes.at(-2), /≈ −0\.5$/);
    assert.match(slopes.at(-1), /≈ 0\.5$/);
  }
  if (step === 'update') {
    await choose('After');
    assert.match(await result.innerText(), /0\.1602/);
    assert.match(await lab.innerText(), /85\.2%/);
    await choose('Output only');
    assert.match(await result.innerText(), /0\.3133/);
    assert.match(await lab.innerText(), /73\.1%/);
    await choose('Before');
    await choose('Tutor A');
    assert.match(await lab.innerText(), /56\.2%/);
    await choose('Tutor B');
    assert.match(await lab.innerText(), /98\.2%/);
    assert.match(await lab.innerText(), /4\.74%/);
    await choose('After');
    assert.match(await lab.innerText(), /4\.66%/);
  }
  if (step === 'masking') {
    await lab.getByRole('button', { name: 'Answer only' }).click();
    assert.match(await result.innerText(), /1 target/);
  }
  if (step === 'correction') {
    await lab.locator('[title="Step forward"]').click();
    assert.match(await lab.innerText(), /62\.2%/);
    await lab.getByRole('button', { name: 'Bypassed' }).click();
    assert.match(await result.innerText(), /1 adapter update · loss 0\.693/);
    assert.match(await lab.innerText(), /50\.0%/);
    await lab.getByRole('button', { name: 'Connected' }).click();
    assert.match(await lab.innerText(), /62\.2%/);
  }
  if (step === 'lora') {
    await lab.locator('[title="Step forward"]').click();
    assert.match(await result.innerText(), /62.2%/);
  }
  if (step === 'comparison') {
    await lab.getByRole('button', { name: 'Train the writer' }).click();
    assert.match(await lab.innerText(), /56\.218%/);
    await lab.getByRole('button', { name: '5', exact: true }).click();
    assert.match(await lab.innerText(), /43\.782%/);
  }
  if (step === 'direction') {
    assert.match(await result.innerText(), /0\.193 nats/);
    await lab.getByRole('button', { name: 'Reference', exact: true }).click();
    assert.match(await result.innerText(), /0\.223 nats/);
  }
  if (step === 'dpo') {
    assert.match(await result.innerText(), /50.00% → 56.22%/);
    await lab.getByRole('slider', { name: /Policy gap/ }).press('End');
    await lab.getByRole('slider', { name: /Reference gap/ }).press('Home');
    await lab.getByRole('slider', { name: /Scale β/ }).press('End');
    assert.match(await lab.innerText(), /6\.14e-6 · gradient -1\.23e-5/);
    assert.match(await lab.innerText(), /3\.0000061/);
  }
  if (step === 'qlora') {
    await lab.getByRole('button', { name: '2', exact: true }).click();
    assert.match(await result.innerText(), /decode exactly/);
    assert.equal(await lab.locator('.ad-codes button[aria-label]').count(), 8);
  }
  if (step === 'rollout') {
    await end();
    assert.match(await result.innerText(), /0.562/);
    await lab.getByRole('slider', { name: 'Random draw' }).press('End');
    assert.match(await result.innerText(), /0.562/);
    await lab.getByRole('slider', { name: /baseline/ }).press('Home');
    assert.match(await result.innerText(), /0.5 to 0.5/);
  }
  if (step === 'clipping') {
    await lab.getByRole('slider', { name: 'Current P(4)' }).press('End');
    assert.match(await result.innerText(), /plateau/);
    await lab.getByRole('button', { name: '5', exact: true }).click();
    assert.match(await result.innerText(), /plateau/);
    await lab.getByRole('slider', { name: 'Current P(4)' }).press('Home');
    assert.match(await result.innerText(), /slope/);
  }
  if (step === 'group') {
    await lab.getByRole('slider', { name: /Correct replies/ }).press('End');
    assert.match(await result.innerText(), /No group signal/);
  }
  if (step === 'audit') {
    await end();
    assert.match(await result.innerText(), /Step 30/);
  }
}
async function computeChecks(page, step) {
  const lab = page.locator('.sys-lab');
  const result = lab.locator('.sys-result');
  const lastFrame = () => lab.locator('.sys-play input').press('End');
  if (step === 'bits') {
    await lab.getByRole('button', { name: '2049' }).click();
    assert.match(await result.innerText(), /halfway/);
    await lab.getByRole('button', { name: 'BF16', exact: true }).click();
    assert.match(await result.innerText(), /lower tick/);
    const label = await result.locator('.precision-ticks b').boundingBox();
    assert.ok(label && label.width > label.height, '2049 must fit on one line');
  }
  if (step === 'microscaling') {
    const peak = lab.getByRole('slider', { name: 'Last weight' });
    assert.match(await result.innerText(), /recover 0\.5/);
    await peak.press('ArrowRight');
    assert.match(await result.innerText(), /recover 0\./);
    await lab.getByRole('button', { name: 'MXFP8' }).click();
    assert.match(await result.innerText(), /recover 0\.5/);
  }
  if (step === 'product') {
    await lastFrame();
    assert.equal(await result.locator('strong').innerText(), '13');
    await lab.getByRole('button', { name: 'C row 1, column 2' }).click();
    await lastFrame();
    assert.equal(await result.locator('strong').innerText(), '1');
  }
  if (step === 'tiles') {
    await lab.getByRole('button', { name: '2', exact: true }).click();
    assert.match(await result.innerText(), /64 input reads · 192 bytes total/);
  }
  if (step === 'edges') assert.match(await result.innerText(), /350 of 768/);
  if (step === 'scan') {
    await lastFrame();
    assert.match(await result.innerText(), /14 − 5 = 9/);
  }
  if (step === 'lab') {
    const tiles = lab.locator('.mm-search button');
    assert.equal(await tiles.count(), 9);
    await tiles.last().click();
    assert.match(await result.innerText(), /37.75 µs/);
    await lab.getByRole('button', { name: '128', exact: true }).click();
    assert.match(await result.innerText(), /Over the shared memory limit/);
  }
}
async function modernChecks(page, step) {
  const lab = page.locator('.ml-lab');
  const result = lab.locator('.sys-result');
  const change = (label, key) =>
    lab.getByRole('slider', { name: label, exact: true }).press(key);
  const pick = (name) => lab.getByRole('button', { name, exact: true }).click();
  if (step === 'absolute') {
    await change('Position', 'End');
    assert.match(await result.innerText(), /table ends/);
    await pick('Sinusoidal');
    assert.equal(await result.locator('strong').count(), 1);
  }
  if (step === 'relative') {
    for (let i = 0; i < 4; ++i) await change('Penalty per step', 'ArrowRight');
    const row = lab.locator('.ord-bias tbody tr');
    assert.match(await row.nth(0).innerText(), /29\.5%/);
    assert.match(await row.nth(3).innerText(), /36(\.0)?%/);
  }
  if (step === 'stretch') {
    await change('Extension', 'ArrowLeft');
    for (let i = 0; i < 4; i++) await change('Token gap', 'ArrowRight');
    assert.match(await lab.innerText(), /1\.283/);
    assert.match(await lab.innerText(), /1\.667/);
  }
  if (step === 'bands') {
    assert.match(
      await lab.innerText(),
      /0\.17803 × 0\.01 \+ 0\.82197 × 0\.0025 ≈ 0\.0038352 rad per step/,
    );
    await pick('Pair 0');
    assert.match(await lab.innerText(), /Original share γ = 1/);
    await pick('Pair 3');
    assert.match(await lab.innerText(), /Original share γ = 0/);
    assert.match(await lab.innerText(), /0\.00025 rad per step/);
  }
  if (step === 'latent') {
    assert.match(await lab.innerText(), /Store c = \[1, 1\]/);
    await change('Second coordinate', 'End');
    assert.match(await lab.innerText(), /Store c = \[4, 1\]/);
    assert.match(await lab.innerText(), /4 \+ 2 × 1 = 6/);
  }
  if (step === 'absorption') {
    assert.match(await lab.innerText(), /Both scores equal 6/);
    await change('Latent x', 'Home');
    await change('Query y', 'End');
    assert.match(await lab.innerText(), /Both scores equal -10/);
  }
  if (step === 'paths') {
    assert.match(await lab.innerText(), /42 \+ 42 \+ 42 = 126/);
    await pick('Hybrid');
    assert.match(await lab.innerText(), /42 \+ 42 \+ 78 = 162/);
    assert.match(await lab.innerText(), /12 of 12/);
    await pick('Local');
  }
  if (step === 'residual') {
    const output = result.locator('strong');
    const initial = await output.innerText();
    await change('Update 2 · x', 'End');
    assert.notEqual(await output.innerText(), initial);
  }
  if (step === 'rotation') {
    const score = await result.locator('strong').first().innerText();
    await change('Slide both · key position', 'End');
    assert.equal(await result.locator('strong').first().innerText(), score);
    await change('Gap', 'Home');
    assert.equal(await result.locator('strong').first().innerText(), '1');
  }
  if (step === 'groups') {
    await pick('GQA');
    await pick('4');
    assert.match(await result.innerText(), /50%/);
    await pick('MQA');
    assert.match(await result.innerText(), /12.5%/);
  }
  if (step === 'window') {
    await pick('Full');
    assert.match(await result.innerText(), /55 of 55/);
    await pick('Window');
  }
  if (step === 'linear') {
    await lab.locator('[title="Reset"]').click();
    await change('Weight per A reading', 'Home');
    assert.match(await result.innerText(), /no matching key/);
  }
  if (step === 'balance') {
    await lab.locator('input').fill('0.46');
    assert.match(await result.innerText(), /0 assignments/);
    await pick('Equal');
    assert.match(await result.innerText(), /3 assignments/);
  }
  if (step === 'streams') {
    await pick('Constrained');
    await change('Repeated mixes', 'End');
    assert.equal(await result.locator('strong').innerText(), '1.5');
  }
}
async function run(width) {
  if (!process.env.ONLY || process.env.ONLY.split(',').includes('sandbox'))
    await sandbox(width);
  const page = await browser.newPage({
    viewport: { width, height: width > 800 ? 1000 : 844 },
  });
  checkPage(page);
  for (const item of [
    ...retrieval,
    ...training,
    ...compute,
    ...modern,
    ...systems,
  ]) {
    const prefix = retrieval.some((m) => m.id === item.id)
      ? '/retrieval/'
      : training.some((m) => m.id === item.id)
        ? '/training/'
        : compute.some((m) => m.id === item.id)
          ? '/compute/'
          : modern.some((m) => m.id === item.id)
            ? '/modern/'
            : '/systems/';
    if (process.env.ONLY && !process.env.ONLY.split(',').includes(item.id))
      continue;
    let tag = item.id;
    try {
      await page.goto(base + prefix + item.id, {
        timeout: 45000,
        waitUntil: 'domcontentloaded',
      });
      const chapter = page.locator('[data-chapter]');
      await chapter.waitFor({ timeout: 30000 });
      await page.waitForFunction(
        () => document.activeElement?.tagName === 'H2',
      );
      const hasStory = await checkOpening(
        page,
        item.concepts[0][1],
        async () => {
          await checkLayout(page, tag + ' story');
          await page.locator('.reader').evaluate((e) => e.scrollTo(0, 0));
          await page.screenshot({
            path: directory + '/' + width + '-' + item.id + '-story.png',
          });
        },
      );
      assert.equal(
        await page.locator('.tools option').count(),
        item.concepts.length + Number(hasStory),
      );
      for (const [index, [, step]] of item.concepts.entries()) {
        tag = width + '-' + item.id + '-' + step;
        if (index) await page.locator('button.continue').click();
        await page.locator('[data-chapter="' + step + '"]').waitFor();
        await page.evaluate(() => document.fonts.ready);
        await checkLayout(page, tag);
        if (width > 800)
          await page.screenshot({ path: directory + '/' + tag + '.png' });
        else {
          // A tall figure can be cut off by the reader’s internal scrollport.
          // Grow only the capture viewport, then restore before interactions.
          const panel = page.locator('.panel');
          const original = page.viewportSize();
          const height = Math.ceil((await panel.boundingBox()).height) + 120;
          if (height > original.height)
            await page.setViewportSize({ width, height });
          await panel.screenshot({ path: directory + '/' + tag + '.png' });
          if (height > original.height) await page.setViewportSize(original);
        }
        if (!process.env.QUICK) {
          for (const prediction of await page.locator('.predict').all()) {
            const predictions = prediction.locator('.answers button');
            for (const choice of await predictions.all()) {
              await choice.click();
              assert.equal(await choice.getAttribute('aria-pressed'), 'true');
              assert.ok(await prediction.locator('.explain').isVisible());
              assert.equal(await prediction.locator('.good').count(), 1);
            }
            await checkLayout(page, tag + ' prediction');
          }
          if (prefix === '/retrieval/') await retrievalChecks(page, step);
          if (prefix === '/training/') await trainingChecks(page, step);
          if (prefix === '/compute/') await computeChecks(page, step);
          if (prefix === '/modern/') await modernChecks(page, step);
          if (step === 'traffic') {
            const lab = page.locator('.sys-lab');
            const result = lab.locator('.sys-result').first();
            await lab.getByRole('button', { name: '128', exact: true }).click();
            assert.match(
              await result.innerText(),
              /97 KiB, beyond the 64 KiB budget/,
            );
            const planner = lab.locator('summary').first();
            await planner.click();
            await lab
              .getByRole('button', { name: /128 queries, 16 keys/ })
              .click();
            assert.match(await result.innerText(), /The fused loop requests/);
            await planner.click();
          }
          await exercise(page, tag);
        }
        console.log('checked', tag);
      }
      if (prefix === '/retrieval/') {
        const next =
          retrieval[retrieval.findIndex((m) => m.id === item.id) + 1];
        assert.equal(
          await page.locator('a.continue').getAttribute('href'),
          next ? '/retrieval/' + next.id : '/#retrieval',
        );
      }
      if (prefix === '/training/') {
        const next = training[training.findIndex((m) => m.id === item.id) + 1];
        assert.equal(
          await page.locator('a.continue').getAttribute('href'),
          next ? '/training/' + next.id : '/#training',
        );
      }
      if (prefix === '/compute/') {
        const next = compute[compute.findIndex((m) => m.id === item.id) + 1];
        assert.equal(
          await page.locator('a.continue').getAttribute('href'),
          next ? '/compute/' + next.id : '/#compute',
        );
      }
      if (prefix === '/modern/') {
        const next = modern[modern.findIndex((m) => m.id === item.id) + 1];
        assert.equal(
          await page.locator('a.continue').getAttribute('href'),
          next ? '/modern/' + next.id : '/systems/inference',
        );
      }
      await page.locator('.under .inspect').click();
      assert.equal(
        await chapter.getAttribute('data-chapter'),
        hasStory ? 'story' : item.concepts[0][1],
      );
      await page.locator('.tools select').selectOption('1');
      await page.locator('.back').click();
      assert.equal(
        await chapter.getAttribute('data-chapter'),
        item.concepts[0][1],
      );
    } catch (e) {
      console.log('ERROR', tag, e.message.slice(0, 300));
      failures.push([tag, e.message.slice(0, 300)]);
    }
  }
  await page.close();
}

async function sandbox(width) {
  const page = await browser.newPage({
    viewport: { width, height: width > 800 ? 1100 : 844 },
  });
  checkPage(page);
  const button = (name) => page.getByRole('button', { name, exact: true });
  const knob = (name) => page.getByRole('slider', { name, exact: true });
  const guided = page.locator('.sys-lab:not(.hw-lab)');
  const lab = guided.locator('.serve-inspect');
  const step = knob('Simulation step');
  const table = guided.locator('.serve-chart .serve-table').first();
  try {
    await page.goto(base, { waitUntil: 'networkidle' });
    await page.getByRole('searchbox').fill('sandbox');
    await page.locator('a[href="/systems/sandbox"]').click();
    await page.waitForLoadState('networkidle');
    await button(width > 800 ? 'Journal' : 'Playbook').click();
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: directory + '/' + width + '-sandbox.png' });
    await checkLayout(page, 'sandbox ' + width);
    assert.match(await table.innerText(), /209\.9/);
    assert.equal(await step.inputValue(), '2');
    await page.locator('.serve-tokens button').nth(3).click();
    assert.equal(await step.inputValue(), '3');
    await guided
      .locator('.serve-inspect button')
      .filter({ hasText: 'in replay' })
      .click();
    await page.locator('[title="Step forward"]:visible').click();
    await page.locator('[title="Step back"]:visible').click();
    await page.locator('[title="Reset"]:visible').click();
    await button('Play').click();
    await page.waitForFunction(
      () => document.querySelector('.sys-play input').valueAsNumber > 0,
    );
    await button('Pause').click();
    await step.press('End');
    await button('Replay').click();
    await page.locator('[title="Reset"]:visible').click();
    await knob('Tokens per call').press('ArrowLeft');
    assert.equal(await knob('Tokens per call').inputValue(), '5');
    await button('Whole').click();
    assert.equal(await button('Save as baseline').isEnabled(), false);
    await button('Chunked').click();
    await button('Static').click();
    await button('Save as baseline').click();
    assert.match(await guided.locator('.serve-chart').innerText(), /Static/);
    await button('Reset').click();
    await button('Rush hour').click();
    await knob('Batch slots').press('ArrowLeft');
    assert.match(await table.innerText(), /376\.3/);
    await button('Tight cache').click();
    assert.match(await lab.innerText(), /59 ms in queue/);
    await page.locator('.serve-rows button').nth(2).click();
    assert.match(await lab.innerText(), /Inside C/);
    for (const summary of await guided
      .locator('.serve-chart summary, .sys-notes summary')
      .all())
      await summary.click();
    await checkLayout(page, 'expanded sandbox ' + width);
    await guided
      .locator('.serve-chart')
      .screenshot({ path: directory + '/' + width + '-memory.png' });
    const edit = page.locator('.serve-editor summary');
    await edit.click();
    await knob('Requests').press('End');
    await page.getByLabel('A prompt tokens').fill('64');
    await page.getByLabel('A reply tokens').fill('32');
    await page.getByLabel('H arrival in milliseconds').fill('500');
    await checkLayout(page, 'editing sandbox ' + width);
    await button('Apply to both').click();
    await page.waitForFunction(
      () =>
        document.activeElement ===
        document.querySelector('.serve-editor summary'),
    );
    assert.equal(await page.locator('.serve-rows button').count(), 8);
    const blocks = knob('KV blocks · 4 positions each');
    assert.equal(await blocks.inputValue(), '24');
    await blocks.press('End');
    await step.press('End');
    await checkLayout(page, 'large sandbox ' + width);
    await edit.click();
    await knob('Requests').press('Home');
    await page.getByLabel('A prompt tokens').fill('1');
    await page.getByLabel('A reply tokens').fill('1');
    await button('Apply to both').click();
    assert.equal(await blocks.inputValue(), '64');
    assert.equal(await step.inputValue(), '0');
    assert.equal(await step.getAttribute('max'), '0');
    assert.match(await table.innerText(), /200\.0/);
    assert.doesNotMatch(
      await page.locator('main').innerText(),
      /NaN|undefined|tokensand/,
    );
    await button('Reset').click();
    await page.locator('a[href="/systems/paging#table"]').click();
    await page.locator('[data-chapter="table"]').waitFor();
    await page.locator('button.continue').click();
    await page.locator('a[href="/systems/sandbox#memory"]').click();
    await page
      .locator('.serve-tabs [aria-pressed="true"]')
      .filter({ hasText: 'Tight cache' })
      .waitFor();
    await hardware(page, width);
    console.log(
      'Sandbox levels, custom traces, replay and lesson links passed',
      width,
    );
  } finally {
    await page.close();
  }
}

async function hardware(page, width) {
  const button = (name) => page.getByRole('button', { name, exact: true });
  const knob = (name) => page.getByRole('slider', { name, exact: true });
  const step = knob('Simulation step');
  const lab = page.locator('.hw-lab');
  const compare = lab.locator('.hw-compare table').first();
  const call = lab.locator('.hw-call');
  const open = (name) =>
    lab.locator('summary').filter({ hasText: name }).click();
  const shot = async (name, el = page) => {
    const path = directory + '/' + width + '-hardware-' + name + '.png';
    if (el === page) return page.screenshot({ path });
    // The lesson scrolls inside a viewport-height reader. Fit the entire
    // selected panel for the capture, then restore the tested viewport.
    const viewport = page.viewportSize();
    const height = Math.max(
      viewport.height,
      Math.ceil((await el.boundingBox()).height) + 220,
    );
    await page.setViewportSize({ width, height });
    await el.evaluate((node) =>
      node.scrollIntoView({ block: 'center', behavior: 'instant' }),
    );
    await el.screenshot({ path });
    await page.setViewportSize(viewport);
  };
  await button('2 · Hardware').click();
  assert.match(page.url(), /#hardware$/);
  await checkLayout(page, 'hardware ' + width);
  await shot('intro');
  assert.match(await call.innerText(), /4\.86 ms/);
  assert.match(await call.innerText(), /2\.55 ms/);
  assert.match(await call.innerText(), /4\.79 ms/);
  await button('Decode').click();
  assert.equal(await step.inputValue(), '2');
  assert.match(await call.innerText(), /1\.64 ms/);
  assert.match(await call.innerText(), /0\.85 ms/);
  await shot('decode', call);
  await button('Step forward').click();
  assert.equal(await step.inputValue(), '3');
  await button('Step back').click();
  assert.equal(await step.inputValue(), '2');
  await button('Play').click();
  await page.waitForFunction(
    () => document.querySelector('.hw-lab .sys-play input').valueAsNumber > 2,
  );
  await button('Pause').click();
  await step.press('End');
  await button('Replay').click();
  await button('Reset simulation').click();
  assert.equal(await step.inputValue(), '0');
  await knob('Memory bandwidth').press('ArrowRight');
  await knob('Compute').press('End');
  assert.notEqual(
    await call.locator('.hw-bar b').first().innerText(),
    '4.86 ms',
  );
  await button('Save as baseline').click();
  assert.ok(await button('Save as baseline').isDisabled());
  await button('Reset').click();
  await open('Model and KV memory');
  await button('Large').click();
  await button('8 bit').click();
  await knob('KV pool').press('Home');
  assert.equal(await knob('KV pool').inputValue(), '80');
  await open('Batching and scheduling');
  await button('Reserve').click();
  await button('Whole').click();
  await button('Static').click();
  await open('Workload for both runs');
  await knob('Reply tokens').press('Home');
  assert.equal(await step.count(), 0);
  await knob('Requests').press('End');
  await knob('Prompt tokens').press('End');
  await button('Varied').click();
  await button('Random').click();
  await knob('Random seed').press('ArrowLeft');
  await knob('Arrival rate').press('End');
  await knob('Identical opening tokens').press('End');
  await button('On').click();
  await button('Backfill').click();
  await button('Chunked').click();
  await knob('Tokens per call').press('Home');
  await knob('Reply limit').press('End');
  await knob('Batch slots').press('End');
  await step.press('End');
  for (const s of (
    await lab.locator('details:not([open]) > summary').all()
  ).reverse())
    await s.click();
  await checkLayout(page, 'expanded hardware ' + width);
  assert.doesNotMatch(await lab.innerText(), /NaN|undefined|Infinity/);
  await button('Rush hour').click();
  await button('Mixed').click();
  await button('1 · Guided').click();
  assert.match(page.url(), /#memory$/);
  assert.equal(
    await button('Tight cache').getAttribute('aria-pressed'),
    'true',
  );
  await button('2 · Hardware').click();
  assert.equal(await button('Rush hour').getAttribute('aria-pressed'), 'true');
  assert.equal(await button('Mixed').getAttribute('aria-pressed'), 'true');
  await button('Save as baseline').click();
  await open('Batching and scheduling');
  await knob('Tokens per call').press('ArrowLeft');
  await knob('Tokens per call').press('ArrowLeft');
  assert.match(await compare.innerText(), /2070\.9\s+2260\.6/);
  assert.match(await compare.innerText(), /5\.1 ms\s+2\.7 ms/);
  await button('Shared prompts').click();
  assert.match(await compare.innerText(), /6944/);
  await button('Reuse').click();
  assert.match(await call.innerText(), /Reused 224/);
  await button('Off').click();
  await button('Eviction').click();
  assert.match(await call.innerText(), /Evicted/);
  await shot('pressure', call);
  await button('On').click();
  await checkLayout(page, 'sharing hardware ' + width);
  await shot('comparison', lab.locator('.hw-compare'));
  const old = await compare.innerText();
  await knob('Every gap within').press('Home');
  await knob('First token within').press('Home');
  assert.notEqual(old, await compare.innerText());
  await open('Latency percentiles');
  await open('Follow one request');
  await lab.locator('.hw-compare button').first().click();
  await knob('Request').press('End');
  await checkLayout(page, 'request details ' + width);
  await page.reload({ waitUntil: 'networkidle' });
  assert.equal(
    await button('2 · Hardware').getAttribute('aria-pressed'),
    'true',
  );
  await button('1 · Guided').click();
  assert.equal(
    await button('Long prompt').getAttribute('aria-pressed'),
    'true',
  );
}

async function library() {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 960 },
  });
  checkPage(page);
  await page.goto(base, { waitUntil: 'networkidle' });
  for (const [theme, track, path] of [
    ['Playbook', 'models', '/transformer'],
    ['Journal', 'systems', '/systems/inference'],
  ]) {
    await page.getByRole('button', { name: theme, exact: true }).click();
    const active = 'button[aria-label="' + theme + '"][aria-pressed="true"]';
    await page.locator(active).waitFor();
    await page.evaluate(() => document.fonts.ready);
    const entries = page.locator('.library-tracks a');
    assert.ok((await entries.count()) >= 6);
    assert.equal(
      await entries
        .locator('h2')
        .filter({ hasText: 'Robotics & Embodied AI' })
        .count(),
      1,
    );
    for (const width of [375, 1440]) {
      const height = width === 375 ? 812 : 960;
      await page.setViewportSize({ width, height });
      await page.evaluate(() => window.scrollTo(0, 0));
      await checkLayout(page, theme + ' home ' + width);
      const boxes = await entries.evaluateAll((nodes) =>
        nodes.map((el) => el.getBoundingClientRect().toJSON()),
      );
      assert.equal(
        await page.locator('.library-tracks a[href="#retrieval"]').count(),
        1,
      );
      for (const [index, rect] of boxes.entries()) {
        assert.ok(Math.abs(rect.width - boxes[0].width) < 1);
        const columns = width === 375 ? 1 : 4;
        assert.equal(rect.top, boxes[index - (index % columns)].top);
        if (index >= columns)
          assert.ok(rect.top >= boxes[index - columns].bottom);
      }
      const prefix = width === 375 ? '/mobile-home-' : '/home-';
      await page.screenshot({ path: directory + prefix + theme + '.png' });
    }
    await page.locator('.library-tracks a[href="#' + track + '"]').click();
    await page.waitForURL('**/#' + track);
    await page
      .locator('#' + track + ' .library-start[href="' + path + '"]')
      .click();
    await page.waitForLoadState('networkidle');
    await page.locator(active).waitFor();
    if (path === '/systems/inference') {
      await checkOpening(page, 'generation');
      const lab = page.locator('.sys-lab');
      await lab.locator('[title="Step forward"]').click();
      assert.equal(
        await lab.locator('[data-latest="true"]').innerText(),
        'bank',
      );
      assert.equal(await lab.locator('.inference-pick b').innerText(), 'and');
      await page.locator('button.continue').click();
      await page.locator('[data-chapter="cache"]').waitFor();
      const result = lab.locator('.sys-result strong');
      assert.match(await result.innerText(), /^13 positions/);
      await lab.getByRole('button', { name: 'Reuse KV' }).click();
      assert.match(await result.innerText(), /^7 positions/);
    }
    await page.locator('header .logo').click();
    await page.waitForLoadState('networkidle');
    await page.locator(active).waitFor();
    console.log('Theme and entry', theme, path);
  }
  for (const id of ['transformer', 'cnn', 'clip', 'diffusion', 'mamba']) {
    await page.locator('.library-start[href="/' + id + '"]').click();
    await page.waitForLoadState('networkidle');
    await page.locator('.chapbar button').nth(1).click();
    await page.locator('.chapbar button[aria-current="step"]').nth(0).waitFor();
    await page.waitForFunction(
      () =>
        document
          .querySelectorAll('.chapbar button')[1]
          .getAttribute('aria-current') === 'step',
    );
    await page.locator('header .logo').click();
    await page.locator('.library-tracks').waitFor();
    console.log('Existing lesson', id);
  }
  await page.waitForLoadState('networkidle');
  const search = page.getByRole('searchbox');
  await search.fill('Kimi');
  await page.locator('a[href="/modern/state#kda"]').click();
  await page.locator('[data-chapter="kda"]').waitFor();
  await page.locator('a[href="/#modern"]').click();
  await page.locator('#modern').waitFor();
  await page.getByRole('searchbox').fill('autotuning');
  await page.locator('#compute a[href="/compute/tuning#lab"]').last().click();
  await page.locator('[data-chapter="lab"]').waitFor();
  await page.locator('a.continue[href="/#compute"]').click();
  await page.locator('#compute').waitFor();
  await page.waitForLoadState('networkidle');
  await search.fill('GRPO');
  await page.locator('#training a[href="/training/relative#group"]').click();
  await page.locator('[data-chapter="group"]').waitFor();
  await page.locator('.sys-index a[href="/#training"]').click();
  await page.locator('#training').waitFor();
  await page.waitForLoadState('networkidle');
  await search.fill('HNSW');
  await page.locator('a[href="/retrieval/graph#traversal"]').click();
  await page.locator('[data-chapter="traversal"]').waitFor();
  await page.locator('.sys-index a[href="/#retrieval"]').click();
  await page.locator('#retrieval').waitFor();
  await page.waitForLoadState('networkidle');
  await search.fill('TTFT');
  await page.waitForFunction(
    () => document.querySelectorAll('.lesson-library article').length === 1,
  );
  // A search can remove the destination section from the DOM.
  assert.equal(await page.locator('#models').count(), 0);
  await page.locator('a[href="#models"]').click();
  await page.waitForURL('**/#models');
  assert.equal(await search.inputValue(), '');
  await page.waitForFunction(
    () =>
      Math.abs(document.querySelector('#models').getBoundingClientRect().top) <
      2,
  );
  await page.locator('a[href="#systems"]').click();
  await page.waitForURL('**/#systems');
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: directory + '/library.png' });
  const links = await page
    .locator('#systems .library-concepts a')
    .evaluateAll((nodes) => nodes.map((n) => n.getAttribute('href')));
  assert.deepEqual(
    links,
    systems.flatMap((item) =>
      item.concepts.map(([, step]) => '/systems/' + item.id + '#' + step),
    ),
  );
  await page.locator('a[href="/systems/inference#latency"]').click();
  await page.locator('[data-chapter="latency"]').waitFor();
  await page.locator('a.continue').click();
  await page.locator('.sys-picker').waitFor();
  await checkOpening(page, 'slots');
  await page.locator('[data-chapter="slots"]').waitFor();
  await page.locator('a[href="/#systems"]').click();
  await page.locator('#systems').waitFor();
  await page.setViewportSize({ width: 375, height: 812 });
  await page.locator('a[href="#systems"]').click();
  assert.equal(
    await page.evaluate(() => document.documentElement.scrollWidth),
    375,
  );
  await page.screenshot({ path: directory + '/mobile-library.png' });
  await page.locator('a[href="/systems/flash#online"]').click();
  await page.locator('[data-chapter="online"]').waitFor();
  await page.locator('.sys-lab').scrollIntoViewIfNeeded();
  await page.screenshot({ path: directory + '/mobile-flash.png' });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(base, { waitUntil: 'networkidle' });
  await search.fill('models and methods');
  assert.deepEqual(
    await page
      .locator('#models .library-start')
      .evaluateAll((links) => links.map((link) => link.getAttribute('href'))),
    [
      '/neural-network',
      '/cnn',
      '/rnn',
      '/transformer',
      '/vit',
      '/clip',
      '/autoencoder',
      '/diffusion',
      '/mamba',
    ],
  );
  await page.getByRole('link', { name: 'Start with two pixels' }).click();
  await page.locator('[data-current][data-chapter="story"]').waitFor();
  // Enter at a chapter, adjust with the keyboard and revisit the underlying idea.
  await page.goto(base + '/modern/position#rotation');
  await page.locator('[data-chapter="rotation"] h2:focus').waitFor();
  const gap = page.getByRole('slider', { name: 'Gap', exact: true });
  await gap.press('End');
  const value = await gap.inputValue();
  for (const theme of ['Playbook', 'Journal']) {
    await page.getByRole('button', { name: theme, exact: true }).click();
    await page.locator('.lesson-reader.' + theme.toLowerCase()).waitFor();
    assert.equal(await gap.inputValue(), value);
  }
  await page.locator('a[href="/transformer#projections"]').click();
  await page.locator('[data-current][data-chapter="projections"]').waitFor();
  console.log('Library, search, chapters and next lesson passed');
  await page.close();
}

try {
  if (!process.env.ONLY) await library();
  await Promise.all(
    (process.env.WIDTHS ?? '1440,375').split(',').map(Number).map(run),
  );
} finally {
  await browser.close();
}
if (failures.length) {
  console.error(JSON.stringify(failures));
  process.exitCode = 1;
}
