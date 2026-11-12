import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import {
  harness, tool, draw, drag, fixture, open, menu, save, live,
} from '../../../../suites/excalidraw/shared.mjs';

const require = createRequire('/Users/kyle/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/package.json');
const { PNG } = require('pngjs');
const reviewDir = path.dirname(fileURLToPath(import.meta.url));
const candidate = process.argv[2] || path.join(reviewDir, '../frozen');
const original = process.argv[3] === '--original';
if (original) process.env.EXCALIDRAW_ORIGINAL_ADAPTER = '1';
const cases = [];
const observations = {};
const add = (id, entry, description, run) => cases.push({
  id, entry, description,
  run: (page, temp) => run(page, temp, observations[id] = {}),
});
const button = (page, name) => page.getByRole('button', { name, exact: true });
const editor = page => page.locator('textarea:visible');

async function editorState(page) {
  return editor(page).evaluateAll(fields => fields.map(field => ({
    value: field.value,
    focused: document.activeElement === field,
    selection: [field.selectionStart, field.selectionEnd],
  })));
}

async function drawText(page, x, y, write) {
  await tool(page, 'Text');
  await page.mouse.click(x, y);
  await editor(page).first().waitFor({ state: 'visible' });
  await write();
  await page.keyboard.press('Escape');
}

async function exportSvg(page, temp) {
  await menu(page, 'Export image...');
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: /^(SVG|Export to SVG)$/ }).click(),
  ]);
  const filename = path.join(temp, 'review-export.svg');
  await download.saveAs(filename);
  return fs.readFile(filename, 'utf8');
}

async function svgInfo(page, markup) {
  const preview = await page.context().newPage();
  try {
    await preview.goto('data:image/svg+xml,' + encodeURIComponent(markup));
    return await preview.evaluate(() => {
      const root = document.documentElement;
      const box = root.viewBox?.baseVal;
      const rect = bounds => [bounds.x, bounds.y, bounds.width, bounds.height];
      return {
        root: root.localName,
        parserError: Boolean(document.querySelector('parsererror')),
        viewBox: box && rect(box),
        text: Array.from(root.querySelectorAll('text')).map(node => node.textContent),
        shapes: Array.from(root.querySelectorAll('rect,ellipse,polygon,path,polyline')).length,
        artworkBounds: root.getBBox && rect(root.getBBox()),
      };
    });
  } finally {
    await preview.close();
  }
}

function colorBounds(screenshot, test) {
  const { width, height, data } = PNG.sync.read(screenshot);
  let minX = width, minY = height, maxX = -1, maxY = -1, count = 0;
  for (let y = 175; y < 730; y++) {
    for (let x = 285; x < 1100; x++) {
      const offset = (y * width + x) * 4;
      if (!test(data[offset], data[offset + 1], data[offset + 2])) continue;
      count++;
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
    }
  }
  return count ? { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1, count } : null;
}

const red = (r, g, b) => r > 155 && g < 90 && b < 90;
const black = (r, g, b) => Math.max(r, g, b) < 120;
const approx = (observed, expected, margin = 2) => {
  assert(Math.abs(observed - expected) <= margin, `Expected ${observed} to be within ${margin} of ${expected}`);
};

add('review-text-natural-input', 'text', 'Text click immediately supports ordinary typing, Enter and Unicode', async (page, temp, seen) => {
  await drawText(page, 470, 340, async () => {
    seen.before = await editorState(page);
    await page.keyboard.type('Hello');
    await page.keyboard.press('Enter');
    await page.keyboard.insertText('Café 世界');
    seen.after = await editorState(page);
  });
  seen.saved = live(await save(page, temp)).map(({ id, text }) => ({ id, text }));
  assert.equal(seen.saved[0]?.text, 'Hello\nCafé 世界');
});

add('review-text-extra-click', 'text', 'Existing text can be edited after creating it with an explicit field click', async (page, temp, seen) => {
  await drawText(page, 500, 340, async () => {
    await editor(page).first().click();
    await page.keyboard.type('Draft');
    await page.keyboard.press('Enter');
    await page.keyboard.insertText('Café');
    seen.creation = await editorState(page);
  });
  const before = live(await save(page, temp));
  seen.before = before.map(({ id, text }) => ({ id, text }));
  await page.mouse.dblclick(520, 350);
  seen.doubleClick = await editorState(page);
  await page.keyboard.press('Meta+a');
  await page.keyboard.insertText('Edited Ω');
  seen.replacement = await editorState(page);
  await page.keyboard.press('Escape');
  seen.saved = live(await save(page, temp)).map(({ id, text }) => ({ id, text }));
  assert.equal(before[0]?.text, 'Draft\nCafé');
  assert.deepEqual(seen.saved, [{ id: before[0].id, text: 'Edited Ω' }]);
});

if (!original) {
  add('review-shapes-mixed-render', 'shapes', 'Reverse ellipse and directed arrow render and retain order', async (page, temp, seen) => {
    await draw(page, 'Ellipse', 565, 440, 435, 340);
    await page.keyboard.press('Escape');
    seen.ellipsePixels = colorBounds(await page.screenshot(), black);
    await draw(page, 'Arrow', 850, 405, 650, 405);
    await page.keyboard.press('Escape');
    const png = PNG.sync.read(await page.screenshot());
    const endpointAboveShaft = [];
    for (let y = 395; y < 404; y++) {
      for (let x = 650; x < 670; x++) {
        const offset = (y * png.width + x) * 4;
        if (black(...png.data.subarray(offset, offset + 3))) endpointAboveShaft.push([x, y]);
      }
    }
    seen.arrowheadPixels = endpointAboveShaft.length;
    seen.geometry = live(await save(page, temp)).map(({ type, width, height, points }) => ({ type, width, height, points }));
    assert(seen.ellipsePixels);
    approx(seen.ellipsePixels.x, 435);
    approx(seen.ellipsePixels.y, 340);
    approx(seen.ellipsePixels.w, 130);
    approx(seen.ellipsePixels.h, 100);
    assert(seen.arrowheadPixels > 0);
    assert.deepEqual(seen.geometry, [
      { type: 'ellipse', width: 130, height: 100, points: undefined },
      { type: 'arrow', width: 200, height: 0, points: [[0, 0], [-200, 0]] },
    ]);
  });

  add('review-selection-northwest', 'selection', 'Click a deselected border, resize from northwest, and save whole scene', async (page, temp, seen) => {
    await draw(page, 'Rectangle', 410, 300, 590, 430);
    await draw(page, 'Diamond', 640, 470, 800, 570);
    const initial = live(await save(page, temp));
    await page.keyboard.press('Escape');
    await page.mouse.click(410, 365);
    await drag(page, 410, 300, 365, 275);
    const after = live(await save(page, temp));
    seen.after = after.map(({ id, type, x, y, width, height }) => ({ id, type, x, y, width, height }));
    assert.deepEqual(after.map(e => e.id), initial.map(e => e.id));
    assert.deepEqual(after[1], initial[1]);
    assert.deepEqual([after[0].x - initial[0].x, after[0].y - initial[0].y, after[0].width, after[0].height], [-45, -25, 225, 155]);
  });

  add('review-selection-horizontal-line-resize', 'selection', 'Dragging a horizontal line end handle vertically resizes the visible line', async (page, temp, seen) => {
    await draw(page, 'Line', 450, 380, 650, 380);
    const [initial] = live(await save(page, temp));
    await drag(page, 650, 380, 700, 465);
    await page.keyboard.press('Escape');
    seen.artworkPixels = colorBounds(await page.screenshot(), black);
    const [after] = live(await save(page, temp));
    const { id, width, height, points } = after;
    seen.line = { id, width, height, points };
    assert.equal(id, initial.id);
    assert.deepEqual([width, height], [250, 85]);
    assert.deepEqual(points, [[0, 0], [250, 85]]);
    assert(seen.artworkPixels.h >= 85);
  });

  add('review-history-interleaved', 'history', 'Undo and redo interleaved creation/deletion restores content, order and identities', async (page, temp, seen) => {
    await draw(page, 'Rectangle', 410, 300, 590, 430);
    await draw(page, 'Diamond', 640, 470, 800, 570);
    const initial = live(await save(page, temp));
    await page.keyboard.press('Backspace');
    seen.states = [];
    const capture = async () => {
      const scene = live(await save(page, temp));
      seen.states.push(scene.map(e => e.type));
      return scene;
    };
    assert.deepEqual(await capture(), initial.slice(0, 1));
    await button(page, 'Undo').click();
    assert.deepEqual(await capture(), initial);
    await button(page, 'Undo').click();
    assert.deepEqual(await capture(), initial.slice(0, 1));
    await button(page, 'Redo').click();
    assert.deepEqual(await capture(), initial);
    await button(page, 'Redo').click();
    assert.deepEqual(await capture(), initial.slice(0, 1));
  });

  add('review-view-artwork-pixels', 'view', 'Actual red artwork moves and scales while all saved geometry stays fixed', async (page, temp, seen) => {
    const scene = fixture('rectangle', 'red-view', 470, 340, 180, 120);
    scene.elements[0].strokeColor = '#e03131';
    await open(page, scene);
    const initial = live(await save(page, temp));
    const capture = async name => seen[name] = colorBounds(await page.screenshot(), red);
    const before = await capture('initial');
    await button(page, 'Zoom in').click();
    const larger = await capture('zoomIn');
    assert(larger.w > before.w && larger.h > before.h);
    await button(page, 'Zoom out').click();
    await button(page, 'Zoom out').click();
    const smaller = await capture('zoomOut');
    assert(smaller.w < before.w && smaller.h < before.h);
    await button(page, 'Reset zoom').click();
    assert.equal(await button(page, 'Reset zoom').textContent(), '100%');
    assert.deepEqual(await capture('reset'), before);
    await tool(page, 'Hand (panning tool) — H');
    await drag(page, 800, 550, 870, 595);
    const hand = await capture('hand');
    approx(hand.x - before.x, 70);
    approx(hand.y - before.y, 45);
    await tool(page, 'Selection');
    await page.keyboard.down('Space');
    await drag(page, 850, 550, 795, 520);
    await page.keyboard.up('Space');
    const space = await capture('space');
    approx(space.x - hand.x, -55);
    approx(space.y - hand.y, -30);
    assert.deepEqual(live(await save(page, temp)), initial);
  });

  add('review-scene-mixed-roundtrip', 'scene', 'Standard v2 replacement round-trips style, geometry, ordering, text and directed points', async (page, temp, seen) => {
    await draw(page, 'Diamond', 450, 350, 600, 450);
    const scene = fixture('rectangle', 'roundtrip-rotated', 385, 270, 210, 72);
    Object.assign(scene.elements[0], { angle: 0.52, strokeColor: '#e03131', strokeWidth: 4, harmless: ['extra'] });
    const base = scene.elements[0];
    scene.elements.push(
      { ...base, id: 'roundtrip-arrow', type: 'arrow', index: 'a1', x: 820, y: 365, width: 120, height: 30, angle: 0, points: [[0, 0], [-120, 30]], startArrowhead: null, endArrowhead: 'arrow', strokeColor: '#1971c2' },
      { ...base, id: 'roundtrip-text', type: 'text', index: 'a2', x: 525, y: 510, width: 145, height: 50, angle: 0, text: 'Café\nVector Ω', originalText: 'Café\nVector Ω', fontSize: 20, fontFamily: 1, textAlign: 'left', verticalAlign: 'top', strokeColor: '#1e1e1e' },
      { ...base, id: 'deleted', index: 'a3', isDeleted: true },
    );
    await open(page, scene);
    const saved = await save(page, temp);
    seen.ids = saved.elements.map(e => e.id);
    seen.red = colorBounds(await page.screenshot(), red);
    assert.equal(saved.type, 'excalidraw');
    assert.equal(saved.version, 2);
    assert.equal(typeof saved.source, 'string');
    assert.deepEqual(saved.appState, { viewBackgroundColor: '#ffffff' });
    assert.deepEqual(saved.files, {});
    assert.deepEqual(live(saved), live(scene));
    assert(seen.red && seen.red.h > base.height * 1.5);
  });

  add('review-svg-existing-text-selection', 'svg', 'Standalone SVG contains full mixed scene and multiline Unicode while a shape is selected', async (page, temp, seen) => {
    await open(page, fixture('ellipse', 'svg-ellipse', 435, 335, 120, 86));
    await draw(page, 'Arrow', 450, 550, 595, 580);
    await drawText(page, 690, 420, async () => editor(page).first().fill('Café\nVector Ω'));
    await page.keyboard.press('Escape');
    await page.mouse.click(435, 378);
    seen.document = await svgInfo(page, await exportSvg(page, temp));
    assert.equal(seen.document.root, 'svg');
    assert.equal(seen.document.parserError, false);
    assert(seen.document.shapes >= 3);
    assert.deepEqual(seen.document.text, ['CaféVector Ω']);
    assert(seen.document.viewBox.every(Number.isFinite));
  });
}

add('review-svg-rotation-clip', 'svg', 'An imported rotated rectangle fits wholly within the standalone SVG viewBox', async (page, temp, seen) => {
  const scene = fixture('rectangle', 'wide-rotated', 425, 375, 310, 30);
  Object.assign(scene.elements[0], { angle: Math.PI / 4, strokeColor: '#e03131' });
  await open(page, scene);
  seen.canvasPixels = colorBounds(await page.screenshot(), red);
  assert(seen.canvasPixels && seen.canvasPixels.h > 200);
  seen.document = await svgInfo(page, await exportSvg(page, temp));
  const [vx, vy, vw, vh] = seen.document.viewBox;
  const [x, y, w, h] = seen.document.artworkBounds;
  assert(x >= vx && y >= vy && x + w <= vx + vw && y + h <= vy + vh,
    `Artwork bounds ${JSON.stringify(seen.document.artworkBounds)} exceed viewBox ${JSON.stringify(seen.document.viewBox)}`);
});

if (!original) {
  add('review-selection-rotated-handles', 'selection', 'Selection handles follow the corners of an imported rotated rectangle', async (page, temp, seen) => {
    const scene = fixture('rectangle', 'wide-rotated', 425, 375, 310, 30);
    Object.assign(scene.elements[0], { angle: Math.PI / 4, strokeColor: '#e03131' });
    await open(page, scene);
    // Top-edge midpoint after rotation about (580, 390).
    await page.mouse.click(591, 379);
    const png = PNG.sync.read(await page.screenshot());
    function purpleCount(x, y) {
      let count = 0;
      for (let dy = -5; dy <= 5; dy++) {
        for (let dx = -5; dx <= 5; dx++) {
          const offset = ((y + dy) * png.width + x + dx) * 4;
          const [r, g, b] = png.data.subarray(offset, offset + 3);
          if (b > 155 && b > r + 40 && b > g + 40) count++;
        }
      }
      return count;
    }
    // Actual bottom-right corner after rotating its offset (155, 15).
    seen.visibleCornerHandlePixels = purpleCount(679, 510);
    seen.unrotatedCornerHandlePixels = purpleCount(735, 405);
    assert(seen.visibleCornerHandlePixels > 0, 'No handle at the visible corner of the selected shape');
  });
}

const rows = await harness(candidate, cases);
const report = { target: original ? 'pinned-original' : 'frozen-candidate', rows, observations };
if (process.env.EXCALIDRAW_REVIEW_OUTPUT) {
  await fs.writeFile(process.env.EXCALIDRAW_REVIEW_OUTPUT, JSON.stringify(report, null, 2) + '\n');
}
