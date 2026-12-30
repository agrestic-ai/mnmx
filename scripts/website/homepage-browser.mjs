import assert from 'node:assert/strict';
import test from 'node:test';
import { chromium } from 'playwright';

const site = new URL('../../website/', import.meta.url);

for (const [size, minimum] of [[16, 0], [24, 20], [32, 24]]) {
  test(`homepage navigation with ${size}px default and ${minimum}px minimum text`, async t => {
    const browser = await chromium.launch({
      args: [`--blink-settings=defaultFontSize=${size},minimumFontSize=${minimum}`],
    });
    t.after(() => browser.close());
    const page = await browser.newPage({ reducedMotion: 'reduce' });
    await page.route('https://**', route => route.abort());
    for (const width of [320, 580, 820, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(new URL('index.html', site).href);
      await page.evaluate(() => document.fonts.ready);
      const label = `${width}px viewport`;
      const layout = await page.evaluate(() => ({
        width: document.documentElement.scrollWidth,
        main: document.querySelector('main').scrollWidth - document.querySelector('main').clientWidth,
        title: document.querySelector('h1').getBoundingClientRect().bottom,
        font: parseFloat(getComputedStyle(document.querySelector('nav a')).fontSize),
      }));
      assert.ok(layout.font >= minimum, label + ' respects the minimum text size');
      assert.equal(layout.width, width, label + ' fits without horizontal scrolling');
      assert.ok(layout.main <= 1, label + ' keeps the library example inside the page margins');
      assert.ok(layout.title <= 800, label + ' shows the headline on the first screen');

      const links = page.locator('.skip, header a, .primary');
      assert.equal(await page.locator('header nav a').count(), 4, label + ' offers all four destinations');
      for (const link of await links.all()) {
        await page.keyboard.press('Tab');
        const visible = await link.evaluate(a => {
          const rect = a.getBoundingClientRect();
          return document.activeElement === a && !window.scrollX &&
            rect.left >= 0 && rect.right <= innerWidth && rect.width > 0 &&
            rect.top >= 0 && rect.bottom <= innerHeight;
        });
        assert.ok(visible, label + ' reaches ' + (await link.textContent()).trim());
      }
      await page.keyboard.press('Enter');
      assert.equal(new URL(page.url()).hash, '#harness', label + ' reaches the install command');
      await page.keyboard.press('Tab');
      const command = await page.locator('#harness pre').first().evaluate(el => {
        const rect = el.getBoundingClientRect();
        return document.activeElement === el && Math.round(rect.top) >= 0 &&
          Math.round(rect.bottom) <= innerHeight &&
          el.scrollWidth <= el.clientWidth + 1;
      });
      assert.ok(command, label + ' shows the entire focused command');
    }
    await page.setViewportSize({ width: 320, height: 700 });
    await page.goto(new URL('docs/index.html', site).href);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320,
      'long goal identifiers wrap in the guide');
  });
}
