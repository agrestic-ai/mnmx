import {
  drawBounds, duplicate, elementHandles, isLinear, newElement, parseScene,
  resizeElement, revise, shapeCorners, subtract, worldPoint,
} from "./geometry.js";
import { drawElement, exportSvg, svgNode, textDimensions, textFont, textLayout } from "./drawing.js";

const icons = {
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  hand: '<path d="M8 12V5a1.5 1.5 0 0 1 3 0v6-8a1.5 1.5 0 0 1 3 0v8-6a1.5 1.5 0 0 1 3 0v7-4a1.5 1.5 0 0 1 3 0v6a7 7 0 0 1-7 7h-1a6 6 0 0 1-4.8-2.4L4.6 15a1.8 1.8 0 0 1 2.8-2.2L8 13.5"/>',
  selection: '<path d="m5 3 14 9-7 .9-3 6.6L5 3Z"/>',
  rectangle: '<rect x="4" y="5" width="16" height="14" rx="2"/>',
  diamond: '<path d="m12 3 9 9-9 9-9-9 9-9Z"/>',
  ellipse: '<ellipse cx="12" cy="12" rx="9" ry="7"/>',
  arrow: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
  line: '<path d="M5 19 19 5"/>',
  text: '<path d="M5 7V5h14v2M12 5v14m-3 0h6"/>',
  folder: '<path d="M3 18V6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/>',
  save: '<path d="M4 5a1 1 0 0 1 1-1h11l4 4v11a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1Zm4-1v6h8V4M8 20v-6h8v6"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8" cy="9" r="1.4"/><path d="m3 17 5-4 3 3 4-5 6 6"/>',
  minus: '<path d="M5 12h14"/>',
  plus: '<path d="M5 12h14m-7-7v14"/>',
  undo: '<path d="M10 5 4 11l6 6m-6-6h10a6 6 0 0 1 6 6v2"/>',
  redo: '<path d="m14 5 6 6-6 6m6-6H10a6 6 0 0 0-6 6v2"/>',
  close: '<path d="m6 6 12 12m0-12L6 18"/>',
};
for (const node of document.querySelectorAll("[data-icon]")) {
  node.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[node.dataset.icon]}</svg>`;
}

const $ = (selector) => document.querySelector(selector);
const editor = $("#editor");
const canvas = $("#canvas");
const viewport = $("#viewport");
const artwork = $("#artwork");
const selection = $("#selection");
const textLayer = $("#text-layer");
const toolbar = $(".toolbar");
const stylePanel = $(".style-panel");
const menu = $("#main-menu");
const menuButton = $(".menu-toggle");
const fileInput = $("#open-file");
const saveDialog = $("#save-dialog");
const exportDialog = $("#export-dialog");
const status = $("#status");
const undoButton = $("#undo");
const redoButton = $("#redo");
const resetButton = $("#zoom-reset");

let scene = { elements: [], background: "#ffffff" };
let selected = new Set();
let tool = "selection";
let spacePressed = false;
let usedSpaceForPan = false;
let view = { x: 0, y: 0, scale: 1 };
let gesture = null;
let lastClick = null;
let editing = null;
const undoStack = [];
const redoStack = [];

function setTool(next) {
  tool = next;
  if (next !== "selection") selected = new Set();
  render();
}

function commit(next, nextSelected = selected) {
  undoStack.push({ before: scene, after: next, beforeSelected: selected, afterSelected: nextSelected });
  redoStack.length = 0;
  scene = next;
  selected = nextSelected;
  render();
}

function history(direction) {
  const from = direction === "undo" ? undoStack : redoStack;
  const to = direction === "undo" ? redoStack : undoStack;
  const entry = from.pop();
  if (!entry) return;
  to.push(entry);
  scene = direction === "undo" ? entry.before : entry.after;
  selected = direction === "undo" ? entry.beforeSelected : entry.afterSelected;
  tool = "selection";
  render();
}

function render() {
  toolbar.querySelector(`[value="${tool}"]`).checked = true;
  editor.style.backgroundColor = scene.background;
  const shown = scene.elements.map((element) => gesture?.updates?.get(element.id) ?? element);
  const visible = shown.filter((element) => element.id !== editing?.element.id);
  if (gesture?.draft) visible.push(gesture.draft);
  artwork.replaceChildren(...visible.map((element) => drawElement(element, true)));
  const active = shown.filter((element) => selected.has(element.id) && element.id !== editing?.element.id);
  renderSelection(active);
  renderStylePanel(active);
  undoButton.disabled = undoStack.length === 0;
  redoButton.disabled = redoStack.length === 0;
  renderView();
}

function renderSelection(elements) {
  const marks = [];
  for (const element of elements) {
    const linear = isLinear(element);
    const points = linear
      ? element.points.map((point) => worldPoint(element, point))
      : shapeCorners(element).map(({ point }) => point);
    marks.push(svgNode(linear ? "polyline" : "polygon", {
      points: points.map((point) => point.join(",")).join(" "),
      fill: "none", stroke: "#6965db", "stroke-width": 1, "vector-effect": "non-scaling-stroke",
    }));
    if (elements.length !== 1) continue;
    for (const { name, point: [x, y] } of elementHandles(element)) {
      const size = 9 / view.scale;
      const corner = svgNode("rect", {
        x: x - size / 2, y: y - size / 2, width: size, height: size, rx: 1 / view.scale,
        fill: "#ffffff", stroke: "#6965db", "stroke-width": 1.2, "vector-effect": "non-scaling-stroke",
      });
      corner.dataset.handle = name;
      corner.dataset.elementId = element.id;
      corner.style.setProperty("--handle-cursor", linear ? "crosshair" : resizeCursor(name, element.angle));
      marks.push(corner);
    }
  }
  selection.replaceChildren(...marks);
}

function resizeCursor(name, angle) {
  const base = name === "nw" || name === "se" ? 1 : 3;
  const direction = ((Math.round(base + angle / (Math.PI / 4)) % 4) + 4) % 4;
  return ["ew-resize", "nwse-resize", "ns-resize", "nesw-resize"][direction];
}

function renderStylePanel(elements) {
  stylePanel.hidden = elements.length === 0 || !!editing;
  if (stylePanel.hidden) return;
  const sample = elements[0];
  $("[data-shapes-only]").hidden = elements.every((element) => isLinear(element) || element.type === "text");
  for (const label of stylePanel.querySelectorAll("[data-strokes-only]")) {
    label.hidden = elements.every((element) => element.type === "text");
  }
  for (const control of stylePanel.querySelectorAll("[data-style]")) {
    if (document.activeElement === control) continue;
    const value = sample[control.dataset.style];
    if (control.type === "color" && !/^#[0-9a-f]{6}$/i.test(value)) continue;
    control.value = value;
  }
}

function renderView() {
  viewport.setAttribute("transform", `translate(${view.x} ${view.y}) scale(${view.scale})`);
  resetButton.textContent = `${Math.round(view.scale * 100)}%`;
  canvas.dataset.cursor = gesture?.kind === "pan" ? "panning"
    : tool === "hand" || spacePressed ? "pan"
    : tool === "selection" || tool === "text" ? tool : "draw";
  positionText();
}

function toScene([x, y]) {
  return [(x - view.x) / view.scale, (y - view.y) / view.scale];
}

function setZoom(scale) {
  const center = [canvas.clientWidth / 2, canvas.clientHeight / 2];
  const anchor = toScene(center);
  view = { x: center[0] - anchor[0] * scale, y: center[1] - anchor[1] * scale, scale };
  render();
}

function zoomBy(change) {
  setZoom(Math.min(3, Math.max(.2, Math.round((view.scale + change) * 100) / 100)));
}

function positionText() {
  if (!editing) return;
  const { element, field } = editing;
  const { width, height } = textDimensions(element, field.value);
  const boxWidth = Math.max(width, element.width);
  const { lineHeight } = textLayout(element);
  field.style.left = `${view.x + element.x * view.scale}px`;
  field.style.top = `${view.y + element.y * view.scale}px`;
  field.style.width = `${Math.max(28, boxWidth + 3)}px`;
  field.style.height = `${Math.max(lineHeight, height) + 2}px`;
  field.style.fontSize = `${element.fontSize}px`;
  field.style.fontFamily = textFont(element);
  field.style.lineHeight = `${lineHeight}px`;
  field.style.textAlign = element.textAlign ?? "left";
  field.style.color = element.strokeColor;
  field.style.transformOrigin = `${element.width / 2}px ${element.height / 2}px`;
  field.style.transform = `scale(${view.scale}) rotate(${element.angle}rad)`;
}

function beginText(element, existing) {
  if (editing) finishText();
  const field = document.createElement("textarea");
  field.className = "text-editor";
  field.setAttribute("aria-label", "Text editor");
  field.setAttribute("wrap", "off");
  field.spellcheck = false;
  field.value = element.text;
  editing = { element, existing, field };
  textLayer.append(field);
  field.addEventListener("input", positionText);
  field.addEventListener("blur", finishText);
  field.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || event.isComposing) return;
    event.preventDefault();
    event.stopPropagation();
    finishText();
  });
  render();
  field.focus({ preventScroll: true });
  field.setSelectionRange(field.value.length, field.value.length);
}

function startNewText([x, y]) {
  const element = {
    ...newElement("text", x, y), text: "", originalText: "",
    fontSize: 20, fontFamily: 1, textAlign: "left", verticalAlign: "top",
    lineHeight: 1.25, containerId: null, autoResize: true,
  };
  tool = "selection";
  beginText(element, false);
}

function finishText() {
  if (!editing) return;
  const { element, existing, field } = editing;
  const text = field.value;
  editing = null;
  field.remove();

  if (existing && text === element.text) {
    render();
    return;
  }
  if (!text.trim()) {
    if (existing) {
      commit({ ...scene, elements: scene.elements.filter(({ id }) => id !== element.id) }, new Set());
    } else {
      render();
    }
    return;
  }
  const changed = { ...element, ...textDimensions(element, text), text, originalText: text };
  const elements = existing
    ? scene.elements.map((item) => item.id === element.id ? revise(changed) : item)
    : [...scene.elements, changed];
  commit({ ...scene, elements }, new Set([element.id]));
}

function deleteSelected() {
  if (selected.size === 0) return;
  commit({ ...scene, elements: scene.elements.filter(({ id }) => !selected.has(id)) }, new Set());
}

function duplicateSelected() {
  const copies = scene.elements.filter(({ id }) => selected.has(id)).map(duplicate);
  if (copies.length === 0) return;
  commit({ ...scene, elements: [...scene.elements, ...copies] }, new Set(copies.map(({ id }) => id)));
}

function updateSelectedStyle(key, value) {
  const elements = scene.elements.map((element) => {
    if (!selected.has(element.id) || element[key] === value) return element;
    if (key === "backgroundColor" && (isLinear(element) || element.type === "text")) return element;
    if (element.type === "text" && (key === "strokeStyle" || key === "strokeWidth")) return element;
    return revise({ ...element, [key]: value });
  });
  if (elements.some((element, index) => element !== scene.elements[index])) commit({ ...scene, elements });
}

function startGesture(event, details) {
  gesture = { ...details, pointerId: event.pointerId, startScreen: [event.clientX, event.clientY] };
  canvas.setPointerCapture(event.pointerId);
}

canvas.addEventListener("pointerdown", (event) => {
  if (gesture || (event.button !== 0 && event.button !== 1)) return;
  event.preventDefault();
  const handle = event.target.closest("[data-handle]");
  const target = event.target.closest("[data-element]");
  const hit = target && scene.elements.find(({ id }) => id === target.dataset.element);
  if (editing) finishText();
  canvas.focus({ preventScroll: true });
  const point = toScene([event.clientX, event.clientY]);

  if (tool === "hand" || spacePressed || event.button === 1) {
    if (spacePressed) usedSpaceForPan = true;
    startGesture(event, { kind: "pan", original: { ...view } });
    renderView();
    return;
  }
  if (tool === "text") {
    startNewText(point);
    return;
  }
  if (tool !== "selection") {
    startGesture(event, { kind: "draw", point, element: newElement(tool, ...point) });
    return;
  }
  if (handle) {
    const element = scene.elements.find(({ id }) => id === handle.dataset.elementId);
    if (element) startGesture(event, { kind: "resize", element, handle: handle.dataset.handle });
    return;
  }
  if (!hit) {
    selected = new Set();
    lastClick = null;
    render();
    return;
  }
  if (event.shiftKey) {
    const next = new Set(selected);
    if (next.has(hit.id)) next.delete(hit.id);
    else next.add(hit.id);
    selected = next;
  } else if (!selected.has(hit.id)) {
    selected = new Set([hit.id]);
  }
  if (selected.has(hit.id)) {
    const elements = scene.elements.filter(({ id }) => selected.has(id));
    startGesture(event, { kind: "move", hit, elements });
  }
  render();
});

function updateGesture(event) {
  const screen = [event.clientX, event.clientY];
  const [dx, dy] = subtract(screen, gesture.startScreen);
  if (gesture.kind === "pan") {
    view = { ...gesture.original, x: gesture.original.x + dx, y: gesture.original.y + dy };
    renderView();
    return;
  }

  const moved = Math.hypot(dx, dy) >= 2;
  const delta = [dx / view.scale, dy / view.scale];
  if (gesture.kind === "draw") {
    gesture.draft = moved ? drawBounds(gesture.element, gesture.point, toScene(screen)) : null;
  } else if (gesture.kind === "resize") {
    const { element, handle } = gesture;
    gesture.updates = moved ? new Map([[element.id, resizeElement(element, handle, delta)]]) : null;
  } else {
    gesture.updates = moved ? new Map(gesture.elements.map((element) => [
      element.id, { ...element, x: element.x + delta[0], y: element.y + delta[1] },
    ])) : null;
  }
  render();
}

canvas.addEventListener("pointermove", (event) => {
  if (gesture?.pointerId === event.pointerId) updateGesture(event);
});

canvas.addEventListener("pointerup", (event) => {
  if (gesture?.pointerId !== event.pointerId) return;
  updateGesture(event);
  const completed = gesture;
  gesture = null;
  if (completed.draft) {
    const draft = completed.draft;
    if (!isLinear(draft) && (draft.width < 1 || draft.height < 1)) {
      render();
      return;
    }
    tool = "selection";
    commit({ ...scene, elements: [...scene.elements, draft] }, new Set([draft.id]));
  } else if (completed.updates) {
    const elements = scene.elements.map((element) => {
      const update = completed.updates.get(element.id);
      return update ? revise(update) : element;
    });
    lastClick = null;
    commit({ ...scene, elements });
  } else if (completed.kind === "move") {
    const point = [event.clientX, event.clientY];
    const id = completed.hit.id;
    const isDoubleClick = lastClick?.id === id && event.timeStamp - lastClick.time < 480
      && Math.hypot(...subtract(lastClick.point, point)) < 7;
    lastClick = isDoubleClick ? null : { id, time: event.timeStamp, point };
    if (isDoubleClick && completed.hit.type === "text") beginText(completed.hit, true);
    else render();
  } else {
    lastClick = null;
    render();
  }
});

function cancelGesture(event) {
  if (gesture?.pointerId !== event.pointerId) return;
  gesture = null;
  render();
}
canvas.addEventListener("pointercancel", cancelGesture);
canvas.addEventListener("lostpointercapture", cancelGesture);

const shortcuts = {
  v: "selection", "1": "selection", r: "rectangle", "2": "rectangle", d: "diamond", "3": "diamond",
  o: "ellipse", "4": "ellipse", a: "arrow", "5": "arrow", l: "line", "6": "line",
  t: "text", "8": "text", h: "hand",
};

window.addEventListener("keydown", (event) => {
  if (editing || event.isComposing || event.target.closest?.("dialog[open], input:not([name='tool']), select, textarea")) return;
  const key = event.key.toLowerCase();
  const command = event.metaKey || event.ctrlKey;
  if (gesture && key !== "escape") return;
  if (key === "escape") {
    event.preventDefault();
    if (!menu.hidden) {
      setMenu(false);
      menuButton.focus();
      return;
    }
    gesture = null;
    lastClick = null;
    selected = new Set();
    setTool("selection");
  } else if (command && ["a", "d", "z", "y"].includes(key)) {
    event.preventDefault();
    if (key === "a") {
      selected = new Set(scene.elements.map(({ id }) => id));
      setTool("selection");
    } else if (key === "d") {
      duplicateSelected();
    } else {
      history(key === "y" || event.shiftKey ? "redo" : "undo");
    }
  } else if (!command && (key === "backspace" || key === "delete")) {
    event.preventDefault();
    deleteSelected();
  } else if (!command && !event.altKey && key === " ") {
    if (!event.target.closest?.("button")) event.preventDefault();
    if (!spacePressed) usedSpaceForPan = false;
    spacePressed = true;
    renderView();
  } else if (!command && !event.altKey && shortcuts[key]) {
    setTool(shortcuts[key]);
  }
});

window.addEventListener("keyup", (event) => {
  if (event.code !== "Space") return;
  if (usedSpaceForPan) event.preventDefault();
  usedSpaceForPan = false;
  spacePressed = false;
  renderView();
});
window.addEventListener("blur", () => {
  usedSpaceForPan = false;
  spacePressed = false;
  renderView();
});

toolbar.addEventListener("change", (event) => setTool(event.target.value));
stylePanel.addEventListener("change", (event) => {
  const control = event.target;
  const key = control.dataset.style;
  if (!key) return;
  const value = key === "opacity" || key === "strokeWidth" ? Number(control.value) : control.value;
  updateSelectedStyle(key, value);
});
$("#transparent").addEventListener("click", () => updateSelectedStyle("backgroundColor", "transparent"));
undoButton.addEventListener("click", () => history("undo"));
redoButton.addEventListener("click", () => history("redo"));
$("#zoom-out").addEventListener("click", () => zoomBy(-.1));
$("#zoom-in").addEventListener("click", () => zoomBy(.1));
resetButton.addEventListener("click", () => setZoom(1));

function setMenu(open) {
  menu.hidden = !open;
  menuButton.setAttribute("aria-expanded", String(open));
}

menuButton.addEventListener("click", () => setMenu(menu.hidden));
document.addEventListener("pointerdown", (event) => {
  if (!menu.hidden && !event.target.closest(".menu-wrap")) setMenu(false);
});
$("#open").addEventListener("click", () => {
  setMenu(false);
  fileInput.click();
});

let openRequest = 0;
fileInput.addEventListener("change", async () => {
  const file = fileInput.files[0];
  fileInput.value = "";
  if (!file) return;
  const request = ++openRequest;
  try {
    const raw = JSON.parse(await file.text());
    const next = parseScene(raw);
    if (request !== openRequest) return;
    if (editing) finishText();
    gesture = null;
    lastClick = null;
    view = { x: 0, y: 0, scale: 1 };
    tool = "selection";
    status.hidden = true;
    commit(next, new Set());
  } catch (error) {
    if (request !== openRequest) return;
    status.textContent = error instanceof SyntaxError ? "This file does not contain valid scene JSON." : error.message;
    status.hidden = false;
  }
});

function showDialog(dialog) {
  setMenu(false);
  menuButton.focus();
  dialog.showModal();
}

function download(filename, content, mime) {
  const url = URL.createObjectURL(new Blob([content], { type: mime }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

$("#save").addEventListener("click", () => showDialog(saveDialog));
$("#export").addEventListener("click", () => showDialog(exportDialog));
$("#save-file").addEventListener("click", () => {
  const data = {
    type: "excalidraw", version: 2, source: location.origin, elements: scene.elements,
    appState: { viewBackgroundColor: scene.background }, files: {},
  };
  download("drawing.excalidraw", JSON.stringify(data, null, 2), "application/json");
  saveDialog.close();
});
$("#export-svg").addEventListener("click", () => {
  download("drawing.svg", exportSvg(scene), "image/svg+xml");
  exportDialog.close();
});

render();
