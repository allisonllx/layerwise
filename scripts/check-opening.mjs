import assert from 'node:assert/strict';

// Leave the reader ready for the first numbered chapter, with or without a story.
export async function checkOpening(page, first, capture) {
  const story = page.locator('[data-chapter="story"]');
  const exists = !!(await page
    .locator('.sys-picker option[value="-1"]')
    .count());
  if (!exists) return false;
  await story.locator('h2:focus').waitFor();
  const options = story.locator('.answers button');
  assert.equal(await options.count(), 2);
  const responses = new Set();
  for (const option of await options.all()) {
    await option.click();
    assert.equal(await option.getAttribute('aria-pressed'), 'true');
    const feedback = await story.locator('.story-response').innerText();
    assert.ok(feedback.trim());
    responses.add(feedback);
    assert.ok(
      await story.evaluate((el) => el.scrollWidth <= el.clientWidth + 2),
    );
  }
  assert.equal(responses.size, 2);
  if (capture) await capture();
  await story.locator('button.continue').click();
  const start = page.locator('[data-chapter="' + first + '"] h2:focus');
  await start.waitFor();
  await page.locator('.under .back').click();
  await story.locator('h2:focus').waitFor();
  assert.equal(new URL(page.url()).hash, '#story');
  await page.locator('.sys-picker select').selectOption('0');
  await start.waitFor();
  assert.equal(new URL(page.url()).hash, '#' + first);
  return true;
}
