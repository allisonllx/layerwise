// Optional Playwright companion to the simulation suites. Resolve Playwright via NODE_PATH.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir } from 'node:fs/promises';
import { lessons } from '../lib/lesson-catalog.ts';
import { modern } from '../lib/modern-catalog.ts';
import { systems } from '../lib/systems-catalog.ts';
import { compute } from '../lib/compute-catalog.ts';
import { training } from '../lib/training-catalog.ts';
import { robotics } from '../lib/robotics-catalog.ts';
import { safety } from '../lib/safety-catalog.ts';
import { retrieval } from '../lib/retrieval-catalog.ts';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = process.env.BASE_URL ?? 'http://localhost:3000';
const dir = process.env.SHOTS ?? '/tmp/layerwise-reader';
await mkdir(dir, { recursive: true });
const browser = await chromium.launch();
const issues = [];

async function check(page, chapter, tag) {
  const overflow = await chapter.evaluate((el) => {
    const reader = el.closest('.reader');
    const nodes = [
      reader,
      reader.querySelector('header'),
      el,
      ...el.querySelectorAll(
        'article, .work, .under, .story-figure, .continue, .bank-probe, .story-response, .answers button',
      ),
    ];
    return nodes
      .filter((n) => n.scrollWidth > n.clientWidth + 3)
      .map((n) => [n.className, n.scrollWidth - n.clientWidth]);
  });
  if (overflow.length) issues.push([tag, overflow]);
  // Specificity can let a pale grid cell win over the selected button's fill.
  // Check the actual painted colours, including translucent "wash" backgrounds.
  const faint = await chapter.evaluate((el) => {
    const ctx = document
      .createElement('canvas')
      .getContext('2d', { willReadFrequently: true });
    const selected = Array.from(
      el.querySelectorAll(
        '.sys-lab button[aria-pressed="true"], .foundations button[aria-pressed="true"]',
      ),
    );
    const luminance = (layers) => {
      ctx.fillStyle = 'white';
      ctx.fillRect(0, 0, 1, 1);
      for (const color of layers) {
        ctx.fillStyle = color;
        ctx.fillRect(0, 0, 1, 1);
      }
      const [r, g, b] = Array.from(ctx.getImageData(0, 0, 1, 1).data, (x) =>
        x / 255 <= 0.04045 ? x / 3294.6 : ((x / 255 + 0.055) / 1.055) ** 2.4,
      );
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    return selected.flatMap((button) => {
      if (!button.offsetWidth || !button.textContent.trim()) return [];
      const colors = [];
      for (let node = button; node; node = node.parentElement)
        colors.unshift(getComputedStyle(node).backgroundColor);
      const bg = luminance(colors),
        fg = luminance([...colors, getComputedStyle(button).color]);
      const ratio = (Math.max(bg, fg) + 0.05) / (Math.min(bg, fg) + 0.05);
      return ratio < 4.5
        ? [[button.textContent.slice(0, 36), ratio.toFixed(2)]]
        : [];
    });
  });
  if (faint.length) issues.push([tag, 'selected button contrast', faint]);
  // The FP8 explainer explicitly defines NaN. Still reject any invalid displayed output.
  assert.doesNotMatch(
    (await chapter.innerText()).replaceAll('invalid number (NaN)', ''),
    /\b(NaN|undefined)\b/,
  );
  if (process.env.ALL_SHOTS || /-(story|meaning|recap|block)$/.test(tag)) {
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: dir + '/' + tag + '.png' });
  }
}

async function bank(page, chapter) {
  const panel = chapter.locator('.bank-probe');
  const values = panel.locator('.bank-table strong');
  assert.deepEqual(await values.allInnerTexts(), ['50.0%', '50.0%']);
  const train = panel.getByRole('button', { name: 'Train one step' });
  await train.click();
  assert.deepEqual(await values.allInnerTexts(), ['25.8%', '74.2%']);
  await panel.getByRole('button', { name: 'Before attention' }).click();
  assert.deepEqual(await values.allInnerTexts(), ['50.0%', '50.0%']);
  await panel.getByRole('button', { name: 'After the block' }).click();
  await panel.getByRole('button', { name: 'Reset' }).click();
  assert.deepEqual(await values.allInnerTexts(), ['50.0%', '50.0%']);
  await train.click();
  await panel.locator('summary').click();
  assert.ok((await panel.innerText()).includes('Subtract the midpoint'));
  await panel.locator('summary').click();
  await panel.scrollIntoViewIfNeeded();
}

async function walk(page, width, theme) {
  const current = page.locator('[data-current][data-chapter]');
  const prefix = width + '-' + theme + '-';
  if (!process.env.NO_MODELS)
    for (const [i, model] of lessons.entries()) {
      const url = root + model.href;
      await page.goto(url, { waitUntil: 'networkidle' });
      await page.locator('.lesson-reader.' + theme).waitFor();
      const steps = await page
        .locator('section[data-chapter]')
        .evaluateAll((nodes) => nodes.map((n) => n.dataset.chapter));
      assert.equal(steps.length, model.steps);
      for (const [j, id] of steps.entries()) {
        if (j)
          await page
            .locator('.chapbar button')
            .nth(j)
            .evaluate((button) => button.click());
        await page
          .locator('[data-current][data-chapter="' + id + '"]')
          .waitFor();
        if (j === 0 && (await current.locator('.matchlist button').count()))
          await current.locator('.matchlist button').first().click();
        if (id === 'meaning') await bank(page, current);
        const exercise = current.locator('.predict');
        if (await exercise.count()) {
          await exercise.locator('button').last().click();
          await exercise.locator('.explain').waitFor();
        }
        await check(page, current, prefix + model.id + '-' + id);
      }
      const link = current.locator('.related-lesson').first();
      assert.equal(
        await link.getAttribute('href'),
        lessons[i + 1]?.href ?? '/modern/position',
      );
      await current.locator('.back').click();
      await page
        .locator('[data-current][data-chapter="' + steps.at(-2) + '"]')
        .waitFor();
      await current.locator('.continue').click();
      await page
        .locator('[data-current][data-chapter="' + steps.at(-1) + '"]')
        .waitFor();
      await current.locator('.continue').click();
      await page
        .locator('[data-current][data-chapter="' + steps[0] + '"]')
        .waitFor();
      const anchor = model.id === 'transformer' ? 'meaning' : steps.at(-1);
      await page.goto(url + '#' + anchor);
      await page.reload();
      await page
        .locator('[data-current][data-chapter="' + anchor + '"]')
        .waitFor();
      console.log(prefix + model.id, steps.length, 'steps');
    }
  if (process.env.MODELS_ONLY) return;
  for (const [track, items] of Object.entries({
    modern,
    systems,
    compute,
    training,
    robotics,
    safety,
    retrieval,
  })) {
    let chapters = 0,
      stories = 0;
    for (const entry of items) {
      const path = '/' + track + '/' + entry.id;
      const last = entry.concepts.at(-1)[1];
      await page.goto(root + path + '#' + last, {
        waitUntil: 'domcontentloaded',
      });
      await page.locator('[data-chapter="' + last + '"] h2:focus').waitFor();
      const chapterIds = await page
        .locator('.sys-picker option')
        .evaluateAll((nodes) => nodes.map((n) => n.value));
      const story = chapterIds[0] === '-1';
      assert.equal(chapterIds.length, entry.concepts.length + Number(story));
      if (story) {
        stories++;
        await page.locator('.sys-picker select').selectOption('-1');
        await current.locator('.answers button').first().click();
        await check(page, current, prefix + entry.id + '-story');
      }
      for (const [, id] of entry.concepts) {
        await page.goto(root + path + '#' + id);
        await page.locator('[data-chapter="' + id + '"] h2:focus').waitFor();
        await check(page, current, prefix + entry.id + '-' + id);
        chapters++;
      }
      for (const prediction of await current.locator('.work .predict').all()) {
        for (const choice of await prediction.locator('button').all()) {
          await choice.click();
          assert.equal(await prediction.locator('.good').count(), 1);
          assert.ok(
            (await prediction.locator('.explain').innerText()).length > 15,
          );
        }
      }
      await current.locator('.inspect').last().click();
      assert.equal(
        await current.getAttribute('data-chapter'),
        story ? 'story' : entry.concepts[0][1],
      );
    }
    console.log(prefix + track, chapters, 'chapters', stories, 'stories');
  }
}

try {
  await Promise.all(
    (process.env.WIDTHS ?? '1440,390')
      .split(',')
      .map(Number)
      .map(async (width) => {
        const page = await browser.newPage({
          viewport: { width, height: width === 390 ? 844 : 980 },
          reducedMotion: 'reduce',
        });
        page.setDefaultTimeout(12000);
        page.on('pageerror', (e) => issues.push([page.url(), e.message]));
        page.on('console', (m) => {
          if (m.type() === 'error')
            issues.push([page.url(), m.text().slice(0, 180)]);
        });
        for (const theme of ['journal', 'playbook']) {
          await page.goto(root, { waitUntil: 'networkidle' });
          await page
            .getByRole('button', { name: theme, exact: false })
            .first()
            .click();
          await page.waitForFunction(
            (value) =>
              (localStorage.getItem('layerwise.reading-theme') ?? 'journal') ===
              value,
            theme,
          );
          await walk(page, width, theme);
        }
        await page.close();
      }),
  );
} finally {
  await browser.close();
  if (issues.length) console.error(JSON.stringify(issues));
}
assert.deepEqual(issues, []);
