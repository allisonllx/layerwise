// Optional review tool. Supply Playwright via NODE_PATH without changing application dependencies.
import { createRequire } from 'node:module';
import { mkdir } from 'node:fs/promises';
import assert from 'node:assert/strict';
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
        '.reader,header,main,.panel,.sys-lab *,.sys-notes *',
      ),
    )
      .filter(
        (el) =>
          el.clientWidth > 0 &&
          el.scrollWidth > el.clientWidth + 3 &&
          el instanceof HTMLElement &&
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
  for (const b of await lab
    .locator(
      '.sys-choice button,button:not(.sys-choice button,.sys-play button)',
    )
    .all()) {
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
  for (const summary of await page.locator('summary').all())
    await summary.click();
  await checkLayout(page, tag + ' extreme');
  assert.doesNotMatch(await page.locator('main').innerText(), /NaN|undefined/);
  await page.getByRole('button', { name: 'Journal', exact: true }).click();
}
async function run(width) {
  const page = await browser.newPage({
    viewport: { width, height: width > 800 ? 1000 : 844 },
  });
  checkPage(page);
  for (const item of systems) {
    if (process.env.ONLY && !process.env.ONLY.split(',').includes(item.id))
      continue;
    let tag = item.id;
    try {
      await page.goto(base + '/systems/' + item.id, {
        timeout: 45000,
        waitUntil: 'domcontentloaded',
      });
      const chapter = page.locator('[data-chapter]');
      await chapter.waitFor({ timeout: 30000 });
      await page.waitForFunction(
        () => document.activeElement?.tagName === 'H2',
      );
      assert.equal(
        await page.locator('.tools option').count(),
        item.concepts.length,
      );
      for (const [index, [, step]] of item.concepts.entries()) {
        tag = width + '-' + item.id + '-' + step;
        if (index) await page.locator('button.continue').click();
        await page.locator('[data-chapter="' + step + '"]').waitFor();
        await page.evaluate(() => document.fonts.ready);
        await checkLayout(page, tag);
        if (width > 800)
          await page.screenshot({ path: directory + '/' + tag + '.png' });
        else
          await page
            .locator('.panel')
            .screenshot({ path: directory + '/' + tag + '.png' });
        if (!process.env.QUICK) await exercise(page, tag);
        console.log('checked', tag);
      }
      await page.locator('.under .inspect').click();
      assert.equal(
        await chapter.getAttribute('data-chapter'),
        item.concepts[0][1],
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
    assert.equal(await entries.count(), 2);
    for (const width of [375, 1440]) {
      const height = width === 375 ? 812 : 960;
      await page.setViewportSize({ width, height });
      await page.evaluate(() => window.scrollTo(0, 0));
      await checkLayout(page, theme + ' home ' + width);
      const [models, systems] = await entries.evaluateAll((links) =>
        links.map((link) => link.getBoundingClientRect().toJSON()),
      );
      assert.ok(Math.abs(models.width - systems.width) < 1);
      assert.ok(systems.bottom <= height, theme + ' both track links visible');
      if (width === 1440) {
        assert.equal(models.top, systems.top);
        assert.equal(models.height, systems.height);
      } else {
        assert.ok(models.bottom < systems.top);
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
