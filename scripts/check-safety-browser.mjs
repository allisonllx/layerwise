import { checkOpening } from './check-opening.mjs';
// Optional Chromium suite. Supply Playwright via NODE_PATH as in check-systems-browser.mjs.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { safety } from '../lib/safety-catalog.ts';

const { chromium } = createRequire(import.meta.url)('playwright');
const base = process.env.BASE_URL ?? 'http://127.0.0.1:3000';
const out = process.env.SHOTS ?? '/tmp/layerwise-safety-review';
const browser = await chromium.launch();
const issues = [];
await mkdir(out, { recursive: true });

async function bounds(page, tag) {
  const overflow = await page.evaluate(() =>
    Array.from(
      document.querySelectorAll(
        '.reader,header,main,.panel,.sys-lab *,.sys-notes *,.sys-index,.library-tracks a,.library-list article',
      ),
    )
      .filter(
        (el) =>
          el instanceof HTMLElement &&
          // KaTeX clips a parallel MathML copy to 1px for assistive technology.
          !el.closest('.katex-mathml') &&
          el.clientWidth > 0 &&
          el.scrollWidth > el.clientWidth + 2 &&
          !['INPUT', 'SELECT'].includes(el.tagName) &&
          getComputedStyle(el).overflowX !== 'auto',
      )
      .map((el) => [el.tagName, el.className, el.scrollWidth - el.clientWidth]),
  );
  if (overflow.length) issues.push([tag, overflow]);
}
async function exercise(page, chapter) {
  const lab = page.locator('.sys-lab');
  const result = lab.locator('.sys-result');
  const choice = async (name) =>
    lab.getByRole('button', { name, exact: true }).click();
  const shows = async (pattern) =>
    assert.match(await result.innerText(), pattern, chapter);
  const range = lab.locator('input[type="range"]').first();
  // Pin representative displayed answers independently of the lab implementations.
  switch (chapter) {
    case 'proxy':
      await range.press('Home');
      await shows(/6 closed[\s\S]*0 delivered/);
      break;
    case 'gaming':
      await choice('All plans');
      await shows(/delivers 0/);
      break;
    case 'agreement':
      await choice('Catalogue check');
      await shows(/Correct wins/);
      break;
    case 'rules':
      await shows(/4 of 4/);
      for (const box of await lab.getByRole('checkbox').all())
        await box.check();
      await shows(/1 of 4/);
      break;
    case 'transfer':
      await choice('Numbers');
      await choice('Reveal finding and comparison');
      assert.match(await lab.innerText(), /12% before training to over 60%/);
      break;
    case 'conditions':
      await range.press('End');
      await shows(/10 of 20/);
      await choice('Ledger only');
      await shows(/0 of 20/);
      break;
    case 'personas':
      await shows(/Release/);
      await choice('Matched');
      await shows(/Hold/);
      break;
    case 'ablation':
      await choice('Echo');
      await shows(/Gap change 0/);
      await choice('Copy');
      await shows(/Gap change -1/);
      break;
    case 'patching':
      for (const [site, percent] of [
        ['Echo', 0],
        ['MLP', 50],
        ['Copy', 100],
      ]) {
        await choice(site);
        await shows(new RegExp('^' + percent + '(?:\\.0+)?% recovery'));
      }
      break;
    case 'thresholds':
      await shows(/20 reviews[\s\S]*6\/20/);
      await range.press('Home');
      await shows(/40 reviews[\s\S]*0\/20/);
      await range.press('End');
      await shows(/0 reviews[\s\S]*20\/20/);
      break;
    case 'calibration':
      await shows(/0 percentage points/);
      await choice('Disputed');
      await shows(/25 percentage points/);
      break;
    case 'coverage':
      await shows(/5\.00%/);
      await range.press('End');
      await shows(/25\.00%/);
      break;
    case 'uncertainty':
      await shows(/36\.60%[\s\S]*2\.95%/);
      await choice('Ten identical copies');
      await shows(/90\.44%[\s\S]*25\.89%/);
      break;
    case 'monitor':
      await shows(/10 of 20 stopped/);
      await choice('Quiet');
      await shows(/2 of 20 stopped/);
      break;
    case 'permissions':
      await choice('Librarian');
      await shows(/Correctly held/);
      break;
  }
  for (const group of await lab.locator('.sys-choice').all()) {
    const buttons = group.locator('button');
    const b =
      (await buttons.first().getAttribute('aria-pressed')) === 'true'
        ? buttons.last()
        : buttons.first();
    await b.click();
    assert.equal(await b.getAttribute('aria-pressed'), 'true');
  }
  for (const slider of await lab.locator('input[type="range"]').all()) {
    assert.ok(await slider.getAttribute('aria-label'));
    for (const [key, attr] of [
      ['End', 'max'],
      ['Home', 'min'],
    ]) {
      await slider.press(key);
      assert.equal(await slider.inputValue(), await slider.getAttribute(attr));
    }
  }
  assert.ok((await lab.locator('button,input').count()) > 0);
}

async function journey(theme, width, height) {
  const page = await browser.newPage({
    viewport: { width, height },
    reducedMotion: 'reduce',
  });
  page.setDefaultTimeout(90000);
  page.on('pageerror', (e) => issues.push([page.url(), e.message]));
  page.on('console', (msg) => {
    if (msg.type() === 'error')
      issues.push([page.url(), msg.text().slice(0, 300)]);
  });
  // Wait for a visible theme change before interacting with the server-rendered library.
  await page.addInitScript(
    () =>
      localStorage.getItem('layerwise.reading-theme') ||
      localStorage.setItem('layerwise.reading-theme', 'playbook'),
  );
  await page.goto(base);
  await page.locator('.lesson-library.playbook').waitFor();
  if (theme === 'journal')
    await page.getByRole('button', { name: 'Journal', exact: true }).click();
  await page.locator('.lesson-library.' + theme).waitFor();
  await page.evaluate(() => document.fonts.ready);
  await bounds(page, theme + ' library');
  const snap = async (name) =>
    page.screenshot({
      path: out + '/' + theme + '-' + name + '.png',
      animations: 'disabled',
    });
  await snap('home');
  const search = page.getByRole('searchbox');
  await search.fill('subliminal');
  await page.waitForFunction(
    () => document.querySelectorAll('.library-list article').length === 1,
  );
  assert.equal(
    await page.locator('.library-start').getAttribute('href'),
    '/safety/generalisation',
  );
  await page.locator('.library-tracks a[href="#safety"]').click();
  await page.waitForFunction(
    (n) => document.querySelectorAll('#safety article').length === n,
    safety.length,
  );
  assert.deepEqual(
    await page
      .locator('#safety .library-concepts a')
      .evaluateAll((links) => links.map((a) => a.getAttribute('href'))),
    safety.flatMap((l) =>
      l.concepts.map(([, id]) => '/safety/' + l.id + '#' + id),
    ),
  );
  await snap('index');
  await page.locator('#safety .library-start').first().click();
  for (const item of safety) {
    await page.waitForURL(base + '/safety/' + item.id);
    await page.locator('.systems.' + theme + ' h2:focus').waitFor();
    assert.equal(await page.locator('h1').textContent(), item.title);
    const hasStory = await checkOpening(page, item.concepts[0][1]);
    assert.equal(
      await page.locator('.sys-picker option').count(),
      item.concepts.length + Number(hasStory),
    );
    for (const [index, [label, step]] of item.concepts.entries()) {
      const tag = theme + ' ' + item.id + ' ' + step;
      await page.locator('[data-chapter="' + step + '"] h2:focus').waitFor();
      if (index) assert.equal(new URL(page.url()).hash, '#' + step);
      assert.match(
        await page.locator('.sys-picker option:checked').textContent(),
        new RegExp(label, 'i'),
      );
      assert.equal(
        await page.locator('.sys-index a').getAttribute('href'),
        '/#safety',
      );
      await page.evaluate(() => document.fonts.ready);
      if (
        process.env.ALL_SHOTS ||
        [
          'gaming',
          'rules',
          'patching',
          'features',
          'thresholds',
          'frontier',
          'rollback',
        ].includes(step)
      )
        await snap(item.id + '-' + step);
      if (
        width < 500 &&
        (process.env.ALL_SHOTS ||
          ['features', 'thresholds', 'rollback'].includes(step))
      )
        await page
          .locator('.work')
          .screenshot({ path: out + '/' + theme + '-' + step + '-figure.png' });
      await bounds(page, tag);
      await exercise(page, step);
      for (const summary of await page.locator('.sys-notes summary').all())
        await summary.click();
      assert.ok(
        await page
          .locator('.sys-notes details[open] a[href^="https://"]')
          .count(),
      );
      await bounds(page, tag + ' after');
      console.log('Checked', tag);
      await page.locator('.buttons .continue').click();
    }
  }
  await page.waitForURL(base + '/#safety');
  await page.locator('#safety a[href="/safety/circuits#features"]').click();
  await page.locator('[data-chapter="features"] h2:focus').waitFor();
  await page.reload();
  await page.locator('[data-chapter="features"] h2:focus').waitFor();
  await page.getByRole('button', { name: 'Previous chapter' }).click();
  await page.locator('[data-chapter="ioi"]').waitFor();
  await page.getByLabel('Chapters', { exact: true }).selectOption('4');
  await page.locator('[data-chapter="graphs"]').waitFor();
  await page.locator('.inspect').click();
  await page.locator('[data-chapter="induction"]').waitFor();
  await page.close();
}

try {
  await journey('journal', 1440, 960);
  await journey('playbook', 390, 844);
  if (process.env.NARROW) await journey('journal', 320, 770);
  assert.deepEqual(issues, []);
  console.log('All safety journeys, outputs and layouts passed.');
} finally {
  await browser.close();
}
