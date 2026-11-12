import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
import { harness, draw, drag, fixture, open, menu, save, live } from '../../../../suites-v2/excalidraw/shared.mjs';

const require = createRequire('/Users/kyle/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/package.json');
const { PNG } = require('pngjs');
const original = process.argv.includes('--original');
if (original) process.env.EXCALIDRAW_ORIGINAL_ADAPTER = '1';

const approximately = (actual, expected, label) => {
  assert(Math.abs(actual - expected) <= 8, `${label}: expected ${expected}, got ${actual}`);
};

async function findRedEdge(page) {
  const { width, height, data } = PNG.sync.read(await page.screenshot());
  const painted = [];
  for (let y = 100; y < height - 80; y++) {
    for (let x = 300; x < width - 100; x++) {
      const i = (y * width + x) * 4;
      if (Math.abs(data[i] - 179) + Math.abs(data[i + 1] - 50) + Math.abs(data[i + 2] - 37) < 24) {
        painted.push({ x, y });
      }
    }
  }
  assert(painted.length > 120, 'The imported rectangle must have a visible red border');
  const left = Math.min(...painted.map(point => point.x));
  const right = Math.max(...painted.map(point => point.x));
  const middle = (left + right) / 2;
  const edge = painted.find(point => Math.abs(point.x - middle) < 4);
  assert(edge, 'The visible rectangle must have a horizontal border');
  const clip = { x: left - 12, y: edge.y - 12, width: right - left + 24, height: 55 };
  return { edge, clip };
}

async function svgDownload(page, temp) {
  await menu(page, 'Export image...');
  if (original) {
    const selection = page.getByRole('checkbox', { name: 'Only selected', exact: true });
    if (await selection.count() && await selection.isChecked()) await selection.uncheck();
  }
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: /^(SVG|Export to SVG)$/ }).click(),
  ]);
  const filename = path.join(temp, 'selection-export.svg');
  await download.saveAs(filename);
  return fs.readFile(filename, 'utf8');
}

const cases = [
  {
    id: 'final-exc-reverse-vertical-resize',
    entry: 'selection',
    description: 'Reverse vertical line stays directed after its endpoint is dragged left and farther up.',
    async run(page, temp) {
      await draw(page, 'Line', 560, 510, 560, 330);
      const [initial] = live(await save(page, temp));
      await page.keyboard.press('Escape');
      await page.mouse.click(560, 412);
      await drag(page, 560, 330, 500, 280);
      const [resized] = live(await save(page, temp));
      assert.equal(resized.id, initial.id);
      approximately(resized.x, initial.x, 'x of anchor');
      approximately(resized.y, initial.y, 'y of anchor');
      const [[x0, y0], [x1, y1]] = resized.points;
      approximately(x1 - x0, -60, 'directed x extent');
      approximately(y1 - y0, -230, 'directed y extent');
      approximately(resized.width, 60, 'width');
      approximately(resized.height, 230, 'height');
    },
  },
  {
    id: 'final-exc-export-selected-mixed-scene',
    entry: 'svg',
    description: 'Selected mixed scene saves both elements and exports both stroke colors in standalone SVG.',
    async run(page, temp) {
      const scene = fixture('rectangle', 'first', 410, 320, 150, 95);
      scene.elements[0].strokeColor = '#b33225';
      const ellipse = fixture('ellipse', 'second', 690, 430, 150, 80).elements[0];
      ellipse.strokeColor = '#225fb3';
      ellipse.index = 'a1';
      scene.elements.push(ellipse);
      await open(page, scene);
      const { edge, clip } = await findRedEdge(page);
      const unselected = await page.screenshot({ clip });
      await page.mouse.click(edge.x, edge.y);
      await page.mouse.move(1000, 700);
      assert.notDeepEqual(await page.screenshot({ clip }), unselected,
        'Selecting the first shape must display selection artwork');
      const saved = live(await save(page, temp));
      assert.deepEqual(saved.map(element => [element.id, element.strokeColor]),
        [['first', '#b33225'], ['second', '#225fb3']]);
      await page.mouse.click(edge.x, edge.y);
      await page.mouse.move(1000, 700);
      assert.notDeepEqual(await page.screenshot({ clip }), unselected,
        'The shape must be selected before opening the export dialog');
      const svg = await svgDownload(page, temp);
      const preview = await page.context().newPage();
      try {
        await preview.goto('data:image/svg+xml,' + encodeURIComponent(svg));
        const vector = await preview.evaluate(() => {
          const root = document.documentElement;
          const box = root.viewBox?.baseVal;
          if (root.localName !== 'svg' || document.querySelector('parsererror') || !box) return null;
          const colors = [...root.querySelectorAll('[stroke]')].map(node => node.getAttribute('stroke'));
          return { viewBox: [box.width, box.height], colors };
        });
        assert(vector && vector.viewBox[0] > 400 && vector.viewBox[1] > 175,
          `Exported SVG does not cover both positions: ${JSON.stringify(vector)}`);
        for (const color of ['#b33225', '#225fb3']) assert(vector.colors.includes(color),
          `Exported SVG has no artwork of stroke color ${color}: ${JSON.stringify(vector)}`);
      } finally {
        await preview.close();
      }
    },
  },
];

await harness(process.argv[2], cases);
