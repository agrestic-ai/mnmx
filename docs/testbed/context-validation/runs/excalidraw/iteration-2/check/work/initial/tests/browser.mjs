import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { basename, extname } from "node:path";

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? "playwright");
const types = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript" };
const staticServer = createServer(async (request, response) => {
  const filename = request.url === "/" ? "index.html" : basename(request.url);
  try {
    const body = await readFile(new URL(`../${filename}`, import.meta.url));
    response.writeHead(200, { "Content-Type": types[extname(filename)] ?? "application/octet-stream" });
    response.end(body);
  } catch {
    response.writeHead(404).end();
  }
});
await new Promise((resolve, reject) => {
  staticServer.once("error", reject);
  staticServer.listen(0, "127.0.0.1", resolve);
});

const origin = `http://127.0.0.1:${staticServer.address().port}`;
let browser;
try {
  browser = await chromium.launch();
  await scenario("shape gestures, reverse bounds, order, directed points, and SVG artwork", async (page) => {
    await draw(page, "Rectangle", [520, 345], [360, 220]);
    await draw(page, "Ellipse", [540, 220], [650, 330]);
    await draw(page, "Diamond", [735, 225], [850, 345]);
    await draw(page, "Line", [550, 420], [360, 400]);
    await draw(page, "Arrow", [650, 455], [880, 400]);

    const { type, version, source, elements, appState, files } = await save(page);
    assert.equal(type, "excalidraw");
    assert.equal(version, 2);
    assert.ok(source);
    assert.deepEqual(appState, { viewBackgroundColor: "#ffffff" });
    assert.deepEqual(files, {});
    assert.deepEqual(elements.map(({ type }) => type), ["rectangle", "ellipse", "diamond", "line", "arrow"]);
    assert.equal(new Set(elements.map(({ id }) => id)).size, 5);
    assert.deepEqual(geometry(elements[0]), [360, 220, 160, 125]);
    assert.deepEqual(geometry(elements[1]), [540, 220, 110, 110]);
    assert.deepEqual(geometry(elements[2]), [735, 225, 115, 120]);
    assert.deepEqual(geometry(elements[3]), [550, 420, 190, 20]);
    assert.deepEqual(elements[3].points, [[0, 0], [-190, -20]]);
    assert.deepEqual(elements[4].points, [[0, 0], [230, -55]]);
    assert.equal(elements[4].endArrowhead, "arrow");

    const svg = await download(page, "Export image...", "Export to SVG");
    const tags = await page.evaluate((markup) => {
      const doc = new DOMParser().parseFromString(markup, "image/svg+xml");
      return {
        root: doc.documentElement.localName,
        namespace: doc.documentElement.namespaceURI,
        shapes: [...doc.querySelectorAll("g > *")].map(({ localName }) => localName),
      };
    }, svg);
    assert.equal(tags.root, "svg");
    assert.equal(tags.namespace, "http://www.w3.org/2000/svg");
    assert.deepEqual(tags.shapes, ["rect", "ellipse", "polygon", "polyline", "polyline", "polyline"]);
    if (process.env.EDITOR_SCREENSHOT) await page.screenshot({ path: process.env.EDITOR_SCREENSHOT });
  });

  await scenario("immediate text focus, Enter, Unicode, double-click, and stable identity", async (page) => {
    await radio(page, "Text").click();
    await page.mouse.click(450, 260);
    assert.equal(await page.evaluate(() => document.activeElement.tagName), "TEXTAREA");
    await page.keyboard.type("First line");
    await page.keyboard.press("Enter");
    await page.keyboard.insertText("你好 🌿 café");
    await page.keyboard.press("Escape");
    const [original] = (await save(page)).elements;
    assert.equal(original.text, "First line\n你好 🌿 café");
    assert.ok(original.width > 50 && original.height > 25);
    assert.deepEqual([original.x, original.y], [450, 260]);
    assert.equal(original.type, "text");

    await page.mouse.dblclick(470, 270);
    assert.equal(await page.evaluate(() => document.activeElement.tagName), "TEXTAREA");
    await page.keyboard.press("Meta+a");
    await page.keyboard.insertText("Updated ✓ & <text>");
    await page.keyboard.press("Enter");
    await page.keyboard.type("Second");
    await page.keyboard.press("Escape");
    const [updated, extra] = (await save(page)).elements;
    assert.equal(extra, undefined);
    assert.equal(updated.id, original.id);
    assert.equal(updated.text, "Updated ✓ & <text>\nSecond");

    const svg = await download(page, "Export image...", "Export to SVG");
    assert.match(svg, /<text /);
    assert.match(svg, /Updated ✓ &amp; &lt;text&gt;/);
    assert.match(svg, /Second/);
  });

  await scenario("selection move, resize, duplication, deletion, select all, and undo/redo", async (page) => {
    await draw(page, "Rectangle", [420, 230], [580, 350]);
    const [initial] = (await save(page)).elements;
    await button(page, "Undo").click();
    assert.deepEqual((await save(page)).elements, []);
    await button(page, "Redo").click();
    assert.deepEqual((await save(page)).elements, [initial]);

    await page.keyboard.press("Escape");
    await drag(page, [480, 230], [510, 255]);
    await drag(page, [610, 375], [660, 410]);
    const [adjusted] = (await save(page)).elements;
    assert.equal(adjusted.id, initial.id);
    assert.deepEqual(geometry(adjusted), [450, 255, 210, 155]);

    await page.keyboard.press("Meta+d");
    const [retained, copy] = (await save(page)).elements;
    assert.deepEqual(retained, adjusted);
    assert.notEqual(copy.id, retained.id);
    assert.deepEqual(geometry(copy), [470, 275, 210, 155]);
    await page.keyboard.press("Backspace");
    assert.deepEqual((await save(page)).elements, [retained]);
    await button(page, "Undo").click();
    assert.deepEqual((await save(page)).elements, [retained, copy]);
    await button(page, "Redo").click();
    assert.deepEqual((await save(page)).elements, [retained]);
    await button(page, "Undo").click();

    await page.keyboard.press("Escape");
    await page.keyboard.press("Meta+a");
    await page.keyboard.press("Backspace");
    assert.deepEqual((await save(page)).elements, []);
    await button(page, "Undo").click();
    assert.deepEqual((await save(page)).elements, [retained, copy]);
  });

  await scenario("zoom, hand pan, and Space pan change visible artwork without changing scene", async (page) => {
    await draw(page, "Rectangle", [405, 250], [560, 380]);
    const before = await save(page);
    const artwork = page.locator("#artwork rect");
    const original = await artwork.boundingBox();
    await button(page, "Zoom in").click();
    assert.equal(await button(page, "Reset zoom").textContent(), "110%");
    const enlarged = await artwork.boundingBox();
    assert.ok(enlarged.width > original.width);
    assert.ok(enlarged.height > original.height);
    await button(page, "Zoom out").click();
    await button(page, "Zoom out").click();
    assert.equal(await button(page, "Reset zoom").textContent(), "90%");
    assert.ok((await artwork.boundingBox()).width < original.width);
    await button(page, "Reset zoom").click();
    assert.equal(await button(page, "Reset zoom").textContent(), "100%");

    await page.keyboard.down("Space");
    await drag(page, [750, 550], [820, 590]);
    await page.keyboard.up("Space");
    const panned = await artwork.boundingBox();
    near(panned.x - original.x, 70);
    near(panned.y - original.y, 40);

    await radio(page, "Hand (panning tool) — H").click();
    await drag(page, [790, 500], [747, 530]);
    const pannedAgain = await artwork.boundingBox();
    near(pannedAgain.x - panned.x, -43);
    near(pannedAgain.y - panned.y, 30);
    assert.deepEqual(await save(page), before);
  });

  await scenario("scene replacement, rotation, endpoint edits, and uncropped SVG export", async (page) => {
    await draw(page, "Ellipse", [350, 200], [425, 250]);
    const angle = Math.PI / 3;
    const rotated = { id: "rotated", type: "rectangle", x: 385, y: 295, width: 250, height: 16, angle, strokeColor: "#a02c35", strokeWidth: 4, strokeStyle: "dashed" };
    const horizontal = { id: "horizontal", type: "line", x: 695, y: 425, width: 130, height: 0, angle: 0, strokeColor: "#1633a0", points: [[0, 0], [130, 0]] };
    const vertical = { id: "vertical", type: "arrow", x: 940, y: 320, width: 0, height: 100, angle: 0, strokeColor: "#0e8017", points: [[0, 0], [0, 100]], endArrowhead: "arrow" };
    await open(page, [rotated, horizontal, vertical, { ...horizontal, id: "deleted", isDeleted: true }]);

    const imported = (await save(page)).elements;
    assert.deepEqual(imported.map(({ id }) => id), ["rotated", "horizontal", "vertical"]);
    assert.deepEqual(imported.map(({ strokeColor }) => strokeColor), ["#a02c35", "#1633a0", "#0e8017"]);
    assert.equal(imported[0].strokeStyle, "dashed");
    assert.equal(imported[0].angle, angle);
    assert.deepEqual(imported.map(geometry), [geometry(rotated), geometry(horizontal), geometry(vertical)]);

    const localTop = rotatedCorner(rotated, .5, 0);
    await page.mouse.click(...localTop);
    const localEnd = rotatedCorner(rotated, 1, 1);
    const anchor = rotatedCorner(rotated, 0, 0);
    const delta = rotate([42, 31], angle);
    await drag(page, localEnd, [localEnd[0] + delta[0], localEnd[1] + delta[1]]);
    await page.mouse.click(755, 425);
    await drag(page, [825, 425], [845, 477]);
    await page.mouse.click(940, 370);
    await drag(page, [940, 420], [910, 460]);

    const [grown, slanted, arrow] = (await save(page)).elements;
    assert.equal(grown.id, rotated.id);
    assert.equal(grown.angle, angle);
    near(grown.width, 292);
    near(grown.height, 47);
    const [ax, ay] = rotatedCorner(grown, 0, 0);
    near(ax, anchor[0]);
    near(ay, anchor[1]);
    assert.deepEqual(slanted.points, [[0, 0], [150, 52]]);
    assert.deepEqual(geometry(slanted), [695, 425, 150, 52]);
    assert.deepEqual(arrow.points, [[0, 0], [-30, 140]]);
    assert.deepEqual(geometry(arrow), [940, 320, 30, 140]);

    const svg = await download(page, "Export image...", "Export to SVG");
    const values = svg.match(/viewBox="([^"]+)"/)[1].split(/\s+/).map(Number);
    assert.equal(values.length, 4);
    const [x, y, width, height] = values;
    for (const [cx, cy] of [[0, 0], [0, 1], [1, 0], [1, 1]].map(([sx, sy]) => rotatedCorner(grown, sx, sy))) {
      assert.ok(cx - 2 >= x && cx + 2 <= x + width, `rotated x ${cx} outside ${values}`);
      assert.ok(cy - 2 >= y && cy + 2 <= y + height, `rotated y ${cy} outside ${values}`);
    }
    const degrees = Number(svg.match(/rotate\(([^ ]+) /)[1]);
    near(degrees, 60);
    assert.match(svg, /#a02c35/);
    assert.match(svg, /points="0,0 150,52"/);
  });

  await scenario("saved scenes reload into a fresh browser context", async (page) => {
    await draw(page, "Diamond", [440, 245], [565, 395]);
    await draw(page, "Arrow", [805, 440], [631, 402]);
    const saved = await download(page, "Save to...", "Save to file");
    const scene = JSON.parse(saved);
    await withPage(async (fresh) => {
      await openFile(fresh, Buffer.from(saved));
      await fresh.locator("#artwork [data-element]").first().waitFor();
      assert.deepEqual(await save(fresh), scene);
    });
  });

  if (process.env.SAMPLE_SCENE) {
    await scenario("the supplied version 2 example opens and preserves its element data", async (page) => {
      const sample = await readFile(process.env.SAMPLE_SCENE);
      await openFile(page, sample);
      await page.locator("#artwork [data-element='example-rectangle']").waitFor();
      assert.deepEqual((await save(page)).elements, JSON.parse(sample).elements);
    });
  }

  await scenario("invalid input leaves the current scene available", async (page) => {
    await draw(page, "Diamond", [435, 320], [553, 424]);
    const before = await save(page);
    await openFile(page, Buffer.from("{ bad json"));
    await page.getByRole("alert").waitFor();
    assert.deepEqual(await save(page), before);
  });
} finally {
  await browser?.close();
  staticServer.close();
}

async function scenario(name, run) {
  await withPage(run);
  console.log(`PASS ${name}`);
}

async function withPage(run) {
  const page = await browser.newPage({ viewport: { width: 1200, height: 760 } });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript(() => {
    window.showOpenFilePicker = undefined;
    window.showSaveFilePicker = undefined;
  });
  try {
    await page.goto(origin);
    await run(page);
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
}

function button(page, name) {
  return page.getByRole("button", { name, exact: true });
}
function radio(page, name) {
  return page.getByRole("radio", { name, exact: true });
}
async function drag(page, from, to) {
  await page.mouse.move(...from);
  await page.mouse.down();
  await page.mouse.move(...to, { steps: 8 });
  await page.mouse.up();
}
async function draw(page, tool, from, to) {
  await radio(page, tool).click();
  await drag(page, from, to);
  assert.equal(await radio(page, "Selection").isChecked(), true);
}
async function download(page, action, confirm) {
  await button(page, "Main menu").click();
  await button(page, action).click();
  const downloadStarted = page.waitForEvent("download");
  await button(page, confirm).click();
  const file = await downloadStarted;
  return readFile(await file.path(), "utf8");
}
async function save(page) {
  return JSON.parse(await download(page, "Save to...", "Save to file"));
}
async function openFile(page, buffer) {
  await button(page, "Main menu").click();
  const chooser = page.waitForEvent("filechooser");
  await button(page, "Open").click();
  await (await chooser).setFiles({ name: "test.excalidraw", mimeType: "application/json", buffer });
}
async function open(page, elements) {
  const data = { type: "excalidraw", version: 2, source: "test", elements, appState: { viewBackgroundColor: "#ffffff" }, files: {} };
  await openFile(page, Buffer.from(JSON.stringify(data)));
  await page.locator("#artwork [data-element='rotated']").waitFor();
}
function geometry({ x, y, width, height }) {
  return [x, y, width, height];
}
function rotate([x, y], angle) {
  return [x * Math.cos(angle) - y * Math.sin(angle), x * Math.sin(angle) + y * Math.cos(angle)];
}
function rotatedCorner({ x, y, width, height, angle }, sx, sy) {
  const [dx, dy] = rotate([(sx - .5) * width, (sy - .5) * height], angle);
  return [x + width / 2 + dx, y + height / 2 + dy];
}
function near(actual, expected) {
  assert.ok(Math.abs(actual - expected) < .5, `expected ${actual} to be near ${expected}`);
}
