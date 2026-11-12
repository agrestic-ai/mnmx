import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
import { harness, tool, draw, drag, fixture, open, menu, save, live } from './shared.mjs';

const require = createRequire('/Users/kyle/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/package.json');
const { PNG } = require('pngjs');
const evidence = process.env.EXCALIDRAW_EVIDENCE_DIR;
if (evidence) await fs.mkdir(evidence, { recursive: true });
const specs = JSON.parse(await fs.readFile(new URL('./independent-cases.json', import.meta.url)));
const checks = [];
const add = (id, run) => {
  const spec = specs.find(item => item.id === id);
  assert(spec, `Missing case metadata for ${id}`);
  checks.push({ id, entry: spec.entryId, description: spec.scenario, run });
};

async function screenshot(page, name) {
  const image = await page.screenshot({ animations: 'disabled' });
  if (evidence && name) await fs.writeFile(path.join(evidence, name + '.png'), image);
  return PNG.sync.read(image);
}

function pixelDistance(before, after, x, y) {
  const i = (y * after.width + x) * 4;
  return Math.abs(after.data[i] - before.data[i]) +
    Math.abs(after.data[i + 1] - before.data[i + 1]) +
    Math.abs(after.data[i + 2] - before.data[i + 2]);
}

function changedBounds(before, after, region = [315, 170, 1080, 730]) {
  const [left, top, right, bottom] = region;
  let x1 = right, y1 = bottom, x2 = left - 1, y2 = top - 1;
  for (let y = top; y < bottom; y++) {
    for (let x = left; x < right; x++) {
      if (pixelDistance(before, after, x, y) < 180) continue;
      x1 = Math.min(x1, x);
      y1 = Math.min(y1, y);
      x2 = Math.max(x2, x);
      y2 = Math.max(y2, y);
    }
  }
  return x2 >= x1 ? { x: x1, y: y1, width: x2 - x1 + 1, height: y2 - y1 + 1 } : null;
}

function geometry(element) {
  const { id, type, x, y, width, height, angle, strokeColor, points, text } = element;
  return { id, type, x, y, width, height, angle, strokeColor, points, text };
}

async function rotatedRectangle(page, screenshotName) {
  const scene = fixture('rectangle', 'rotated-wide', 425, 375, 310, 30);
  scene.elements[0].angle = Math.PI / 4;
  const empty = await screenshot(page);
  await open(page, scene);
  const after = await screenshot(page, screenshotName);
  const box = changedBounds(empty, after);
  assert(box && box.width > 220 && box.height > 220, `Rotated rectangle was not visible: ${JSON.stringify(box)}`);
  return { shape: scene.elements[0], box, image: after };
}

function rotatedOffset(x, y, angle) {
  return {
    x: x * Math.cos(angle) - y * Math.sin(angle),
    y: x * Math.sin(angle) + y * Math.cos(angle),
  };
}

// Find the compact selection mark nearest the artwork corner. The comparison
// allows handles with different colors, outlines and padding around the artwork.
function cornerTarget(unselected, selected, x, y) {
  x = Math.round(x);
  y = Math.round(y);
  let target = { x, y };
  let best = 0;
  for (let row = y - 17; row <= y + 17; row++) {
    for (let column = x - 17; column <= x + 17; column++) {
      let changed = 0;
      for (let dy = -4; dy <= 4; dy++) {
        for (let dx = -4; dx <= 4; dx++) {
          if (pixelDistance(unselected, selected, column + dx, row + dy) >= 110) changed++;
        }
      }
      const score = changed - Math.hypot(column - x, row - y) / 8;
      if (score > best) {
        best = score;
        target = { x: column, y: row };
      }
    }
  }
  return target;
}

async function svgDownload(page, temp) {
  await menu(page, 'Export image...');
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: /^(SVG|Export to SVG)$/ }).click(),
  ]);
  const filename = path.join(temp, 'rotated-artwork.svg');
  await download.saveAs(filename);
  const markup = await fs.readFile(filename, 'utf8');
  if (evidence) await fs.copyFile(filename, path.join(evidence, 'rotated-artwork.svg'));
  return markup;
}

add('i-text-natural-input', async (page, temp) => {
  await tool(page, 'Text');
  await page.mouse.click(470, 340);
  await page.keyboard.type('Hello');
  await page.keyboard.press('Enter');
  await page.keyboard.insertText('Café 世界');
  await screenshot(page, 'text-before-commit');
  await page.keyboard.press('Escape');
  const elements = live(await save(page, temp));
  assert.equal(elements.length, 1, 'Typing immediately after the text-tool click must create a text element');
  assert.equal(elements[0].type, 'text');
  assert.equal(elements[0].text, 'Hello\nCafé 世界');
});

add('i-rotated-corner-resize', async (page, temp) => {
  const { shape, box, image } = await rotatedRectangle(page, 'rotated-unselected');
  const center = { x: box.x + (box.width - 1) / 2, y: box.y + (box.height - 1) / 2 };
  const edge = rotatedOffset(0, -shape.height / 2, shape.angle);
  const corner = rotatedOffset(shape.width / 2, shape.height / 2, shape.angle);
  const delta = rotatedOffset(60, 35, shape.angle);
  await page.mouse.click(center.x + edge.x, center.y + edge.y);
  const selected = await screenshot(page, 'rotated-selected');
  const { x, y } = cornerTarget(image, selected, center.x + corner.x, center.y + corner.y);
  await drag(page, x, y, x + delta.x, y + delta.y);
  await screenshot(page, 'rotated-after-drag');
  const [resized] = live(await save(page, temp));
  assert.equal(resized.id, shape.id);
  assert(Math.abs(resized.angle - shape.angle) < 0.01);
  assert(resized.width > shape.width + 25 && resized.height > shape.height + 12,
    `Dragging the displayed corner must increase both dimensions: ${JSON.stringify(geometry(resized))}`);
});

add('i-flat-line-endpoint-resize', async (page, temp) => {
  const empty = await screenshot(page);
  await draw(page, 'Line', 450, 380, 650, 380);
  const [initial] = live(await save(page, temp));
  await screenshot(page, 'line-selected');
  await drag(page, 650, 380, 700, 465);
  await page.keyboard.press('Escape');
  const after = await screenshot(page, 'line-after-drag');
  const [resized] = live(await save(page, temp));
  const visible = changedBounds(empty, after, [425, 350, 725, 495]);
  assert.equal(resized.id, initial.id);
  const [[x0, y0], [x1, y1]] = resized.points;
  assert(Math.abs(x1 - x0 - 250) <= 8 && Math.abs(y1 - y0 - 85) <= 8,
    `Dragged endpoint must move right and down: ${JSON.stringify(geometry(resized))}`);
  assert(visible && visible.height > 65, `The visible line must no longer be flat: ${JSON.stringify(visible)}`);
});

add('i-rotated-svg-bounds', async (page, temp) => {
  await rotatedRectangle(page, 'svg-canvas-before-export');
  const markup = await svgDownload(page, temp);
  const preview = await page.context().newPage();
  try {
    await preview.goto('data:image/svg+xml,' + encodeURIComponent(markup));
    const result = await preview.evaluate(() => {
      const svg = document.documentElement;
      if (svg.localName !== 'svg' || document.querySelector('parsererror') || !svg.hasAttribute('viewBox')) return null;
      const rect = box => [box.x, box.y, box.width, box.height];
      return { viewBox: rect(svg.viewBox.baseVal), artwork: rect(svg.getBBox()) };
    });
    assert(result, 'The standalone download must be valid SVG with a viewBox');
    const { viewBox, artwork } = result;
    const [vx, vy, vw, vh] = viewBox;
    const [x, y, w, h] = artwork;
    assert(viewBox.every(Number.isFinite) && vw > 0 && vh > 0);
    assert(w > 190 && h > 190, `The vector output must contain the rotated shape: ${JSON.stringify(artwork)}`);
    assert(x >= vx - 1 && y >= vy - 1 && x + w <= vx + vw + 1 && y + h <= vy + vh + 1,
      `Rotated artwork ${JSON.stringify(artwork)} exceeds the standalone viewBox ${JSON.stringify(viewBox)}`);
  } finally {
    await preview.close();
  }
});

assert.deepEqual(checks.map(item => item.id), specs.map(item => item.id));
await harness(process.argv[2], checks);
