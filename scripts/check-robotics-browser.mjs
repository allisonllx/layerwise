import { checkOpening } from './check-opening.mjs';
// Optional Playwright verification, same NODE_PATH and BASE_URL as check-systems-browser.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { robotics } from '../lib/robotics-catalog.ts';

const { chromium } = createRequire(import.meta.url)('playwright');
const base = process.env.BASE_URL ?? 'http://localhost:3000';
const shots = process.env.SHOTS ?? '/tmp/layerwise-robotics';
await mkdir(shots, { recursive: true });
const browser = await chromium.launch({ timeout: 120000 });
const errors = [];
const page = await browser.newPage();
page.setDefaultTimeout(60000);
page.on('pageerror', (e) => errors.push([page.url(), e.message]));
page.on('console', (m) => {
  if (m.type() === 'error') errors.push([page.url(), m.text()]);
});
const lab = page.locator('.sys-lab');
const setTheme = (name) =>
  page.getByRole('button', { name, exact: true }).click();
const button = (name) => lab.getByRole('button', { name, exact: true });
const slider = (name) => lab.getByRole('slider', { name, exact: true });
const capture = async (name) => {
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({
    caret: 'initial',
    path: shots + '/' + name + '.png',
  });
};

async function layout(tag) {
  const issues = await page.evaluate(() =>
    Array.from(
      document.querySelectorAll(
        'main,header,.reader,.sys-lab *, .sys-notes *, .library-tracks *',
      ),
    )
      .filter(
        (el) =>
          el instanceof HTMLElement &&
          // KaTeX clips a parallel MathML copy to 1px for assistive technology.
          !el.closest('.katex-mathml') &&
          el.clientWidth &&
          el.scrollWidth > el.clientWidth + 3 &&
          !['INPUT', 'SELECT'].includes(el.tagName) &&
          getComputedStyle(el).overflowX !== 'auto',
      )
      .map((el) => [el.tagName, el.className, el.scrollWidth - el.clientWidth])
      .slice(0, 5),
  );
  if (issues.length) errors.push([tag, issues]);
  assert.doesNotMatch(
    await page.locator('main').innerText(),
    /NaN|undefined|Infinity/,
  );
}

async function exercise(step) {
  if (step === 'targets') {
    await slider('Floor brightness').press('Home');
    assert.match(await lab.innerText(), /0.00 grey/);
  }
  if (step === 'paths') {
    await button('Three models').click();
    assert.match(await lab.innerText(), /Planner picks Wide ↑/);
  }
  if (step === 'replan') {
    await slider('Simulation step').press('End');
    assert.match(await lab.locator('.sys-result').innerText(), /Contact/);
    await button('Replan').click();
    await slider('Simulation step').press('End');
    assert.match(await lab.locator('.sys-result').innerText(), /Delivered/);
  }
  if (step === 'delivery') {
    await button('Wide load').click();
    await lab.locator('details summary').click();
    const report = lab.locator('.sys-result').last();
    const original = await report.innerText();
    await slider('Replay seed').press('End');
    assert.equal(await report.innerText(), original);
    for (const option of await lab.getByRole('checkbox').all())
      await option.check();
    await button('Reset challenge').click();
    await button('Blind corner').click();
    await slider('Simulation step').press('End');
    assert.match(await lab.locator('.sys-result').innerText(), /No route/);
    await button('Drift').click();
  }
  for (const group of await lab.locator('.sys-choice').all()) {
    for (const b of await group.getByRole('button').all()) {
      await b.click();
      assert.equal(await b.getAttribute('aria-pressed'), 'true');
    }
  }
  for (const r of await lab.locator('.sys-range input:visible').all()) {
    for (const key of ['End', 'Home']) {
      await r.press(key);
      assert.equal(
        await r.inputValue(),
        await r.getAttribute(key === 'End' ? 'max' : 'min'),
      );
    }
  }
  const play = lab.locator('.sys-play');
  if (
    (await play.count()) &&
    Number(await play.locator('input').getAttribute('max')) > 0
  ) {
    const clock = play.locator('input');
    await clock.press('Home');
    await play.locator('.action').click();
    await page.waitForFunction(
      () => Number(document.querySelector('.sys-play input')?.value) > 0,
    );
    await clock.press('End');
    assert.equal(await play.locator('.action').innerText(), 'Replay');
    await button('Step back').click();
    await button('Step forward').click();
    await button('Reset simulation').click();
    assert.equal(await clock.inputValue(), '0');
  }
}

try {
  await page.setViewportSize({ width: 1440, height: 1050 });
  await page.goto(base, { waitUntil: 'networkidle', timeout: 120000 });
  await page.locator('.library-tracks a[href="#robotics"]').click();
  await page.locator('#robotics').waitFor();
  const links = await page
    .locator('#robotics .library-concepts a')
    .evaluateAll((as) => as.map((a) => a.getAttribute('href')));
  assert.deepEqual(
    links,
    robotics.flatMap((l) =>
      l.concepts.map(([, id]) => '/robotics/' + l.id + '#' + id),
    ),
  );
  await page.getByRole('searchbox').fill('JEPA');
  await page.locator('a[href="/robotics/world-models#dynamics"]').click();
  await page.locator('[data-chapter=dynamics]').waitFor();
  await page.locator('.sys-index a[href="/#robotics"]').click();
  await page.locator('#robotics').waitFor();
  await page.waitForLoadState('networkidle');
  await page.evaluate(() => window.scrollTo(0, 0));
  await capture('library');
  await layout('library');
  for (const width of (process.env.WIDTHS ?? '1440,375')
    .split(',')
    .map(Number)) {
    const desktop = width > 850;
    const theme = desktop ? 'Journal' : 'Playbook';
    await page.setViewportSize({ width, height: desktop ? 1060 : 812 });
    await setTheme(theme);
    for (const [i, entry] of robotics.entries()) {
      if (process.env.ONLY && !process.env.ONLY.split(',').includes(entry.id))
        continue;
      await page.goto(base + '/robotics/' + entry.id, {
        waitUntil: 'domcontentloaded',
        timeout: 120000,
      });
      await page.locator('.systems.' + theme.toLowerCase()).waitFor();
      const hasStory = await checkOpening(page, entry.concepts[0][1]);
      assert.equal(
        await page.locator('.sys-picker option').count(),
        entry.concepts.length + Number(hasStory),
      );
      for (const [j, [, id]] of entry.concepts.entries()) {
        if (j) await page.locator('button.continue').click();
        await page.locator('[data-chapter="' + id + '"]').waitFor();
        const tag = width + '-' + entry.id + '-' + id;
        await layout(tag);
        if (!desktop)
          await page
            .locator('.panel')
            .evaluate((el) => el.scrollIntoView({ block: 'center' }));
        await capture(tag);
        if (desktop || process.env.FULL) await exercise(id);
        await setTheme(desktop ? 'Playbook' : 'Journal');
        await page
          .locator('.sys-notes details')
          .evaluateAll((list) => list.forEach((d) => (d.open = true)));
        await layout(tag + ' expanded');
        await setTheme(theme);
        console.log('Checked', tag);
      }
      assert.equal(
        await page.locator('a.continue').getAttribute('href'),
        robotics[i + 1] ? '/robotics/' + robotics[i + 1].id : '/#robotics',
      );
    }
  }
} finally {
  await browser.close();
  if (errors.length) {
    console.error(JSON.stringify(errors));
    process.exitCode = 1;
  }
}
