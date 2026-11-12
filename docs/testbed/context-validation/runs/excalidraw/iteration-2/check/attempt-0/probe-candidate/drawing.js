import { boundsOf, isLinear, localCenter, worldPoint } from "./geometry.js";

const namespace = "http://www.w3.org/2000/svg";
const measurement = document.createElement("canvas").getContext("2d");

export function svgNode(tag, attributes = {}) {
  const node = document.createElementNS(namespace, tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
  return node;
}

function color(value, fallback) {
  return typeof value === "string" && CSS.supports("color", value) ? value : fallback;
}

export function textFont(element) {
  if ([3, 8].includes(element.fontFamily)) return '"Courier New", monospace';
  if (element.fontFamily === 9) return 'Georgia, serif';
  if ([1, 5].includes(element.fontFamily)) return '"Segoe Print", "Comic Sans MS", system-ui, sans-serif';
  return 'Arial, sans-serif';
}

function textLineHeight(element) {
  return element.fontSize * (Number.isFinite(element.lineHeight) && element.lineHeight > 0 ? element.lineHeight : 1.25);
}

function measureText(element, text) {
  measurement.font = `${element.fontSize}px ${textFont(element)}`;
  return measurement.measureText(text);
}

export function textDimensions(element, text) {
  const lines = text.split("\n");
  const widths = lines.map((line) => measureText(element, line).width);
  return {
    width: Math.ceil(widths.reduce((largest, width) => Math.max(largest, width), 1)),
    height: lines.length * textLineHeight(element),
  };
}

export function textLayout(element) {
  const lineHeight = textLineHeight(element);
  const font = measureText(element, "Mg");
  const ascent = font.fontBoundingBoxAscent ?? element.fontSize * .8;
  const descent = font.fontBoundingBoxDescent ?? element.fontSize * .2;
  const baseline = (lineHeight - ascent - descent) / 2 + ascent;
  const anchor = element.textAlign === "center" ? "middle" : element.textAlign === "right" ? "end" : "start";
  const x = anchor === "middle" ? element.width / 2 : anchor === "end" ? element.width : 0;
  return { lineHeight, baseline, anchor, x };
}

function diamondVertices(element) {
  const { width, height } = element;
  return [[width / 2, 0], [width, height / 2], [width / 2, height], [0, height / 2]];
}

function boxVertices(element) {
  const { width, height } = element;
  return [[0, 0], [width, 0], [width, height], [0, height]];
}

function strokeWidth(element) {
  return Number.isFinite(element.strokeWidth) && element.strokeWidth >= 0 ? element.strokeWidth : 2;
}

function arrowMarkers(element) {
  const points = element.points;
  const markers = [];
  for (const [kind, start] of [[element.startArrowhead, true], [element.endArrowhead, false]]) {
    if (!kind) continue;
    const tip = start ? points[0] : points.at(-1);
    const ordered = start ? points.slice(1) : points.slice(0, -1).reverse();
    const previous = ordered.find(([x, y]) => x !== tip[0] || y !== tip[1]);
    if (!previous) continue;
    const dx = tip[0] - previous[0];
    const dy = tip[1] - previous[1];
    const distance = Math.hypot(dx, dy);
    const size = Math.min(distance * .6, 14 + strokeWidth(element) * 2);
    const x = dx / distance;
    const y = dy / distance;
    const base = [tip[0] - x * size, tip[1] - y * size];
    const wing = size * .47;
    const vertices = [[base[0] + y * wing, base[1] - x * wing], tip, [base[0] - y * wing, base[1] + x * wing]];
    markers.push({ kind, vertices, tip, radius: Math.max(strokeWidth(element), wing * .7) });
  }
  return markers;
}

function pointsAttribute(points) {
  return points.map((point) => point.join(",")).join(" ");
}

export function drawElement(element, interactive = false) {
  const { x, y, width, height, angle } = element;
  const [cx, cy] = localCenter(element);
  const opacity = Number.isFinite(element.opacity) ? Math.min(100, Math.max(0, element.opacity)) / 100 : 1;
  const group = svgNode("g", { transform: `translate(${x} ${y}) rotate(${angle * 180 / Math.PI} ${cx} ${cy})`, opacity });
  if (interactive) group.dataset.element = element.id;

  const stroke = color(element.strokeColor, "#1e1e1e");
  const thickness = strokeWidth(element);
  const style = {
    stroke, fill: color(element.backgroundColor, "transparent"), "stroke-width": thickness,
    "stroke-linejoin": "round", "stroke-linecap": "round",
  };
  if (element.strokeStyle === "dashed") style["stroke-dasharray"] = `${thickness * 4} ${thickness * 3}`;
  if (element.strokeStyle === "dotted") style["stroke-dasharray"] = `0.1 ${thickness * 3}`;

  let node;
  if (element.type === "rectangle") {
    const radius = element.roundness ? Math.min(12, width / 4, height / 4) : 0;
    node = svgNode("rect", { ...style, width, height, rx: radius });
  } else if (element.type === "ellipse") {
    node = svgNode("ellipse", { ...style, cx, cy, rx: width / 2, ry: height / 2 });
  } else if (element.type === "diamond") {
    node = svgNode("polygon", { ...style, points: pointsAttribute(diamondVertices(element)) });
  } else if (isLinear(element)) {
    node = svgNode("polyline", { ...style, fill: "none", points: pointsAttribute(element.points) });
    if (interactive) {
      group.append(svgNode("polyline", {
        points: pointsAttribute(element.points), fill: "none", stroke: "transparent",
        "stroke-width": Math.max(14, thickness + 10), "vector-effect": "non-scaling-stroke",
      }));
    }
  } else {
    const { lineHeight, baseline, anchor, x: lineX } = textLayout(element);
    node = svgNode("text", {
      fill: stroke, "font-size": element.fontSize, "font-family": textFont(element),
      "text-anchor": anchor, "xml:space": "preserve",
    });
    element.text.split("\n").forEach((line, index) => {
      const span = svgNode("tspan", { x: lineX, y: baseline + index * lineHeight });
      span.textContent = line;
      node.append(span);
    });
    if (interactive) {
      group.append(svgNode("rect", { width: Math.max(8, width), height, fill: "transparent" }));
    }
  }

  group.append(node);
  if (isLinear(element)) {
    for (const { kind, vertices, tip, radius } of arrowMarkers(element)) {
      const markerStyle = { stroke, "stroke-width": thickness, "stroke-linejoin": "round", "stroke-linecap": "round" };
      if (kind === "dot" || kind === "circle" || kind === "circle_outline") {
        group.append(svgNode("circle", { ...markerStyle, cx: tip[0], cy: tip[1], r: radius, fill: kind.endsWith("_outline") ? "white" : stroke }));
      } else if (kind === "triangle" || kind === "triangle_outline") {
        group.append(svgNode("polygon", { ...markerStyle, points: pointsAttribute(vertices), fill: kind.endsWith("_outline") ? "white" : stroke }));
      } else {
        group.append(svgNode("polyline", { ...markerStyle, points: pointsAttribute(vertices), fill: "none" }));
      }
    }
  }
  return group;
}

function textBounds(element) {
  const { lineHeight, baseline, anchor, x } = textLayout(element);
  const points = boxVertices(element);
  element.text.split("\n").forEach((line, index) => {
    const metrics = measureText(element, line);
    let start = x;
    if (anchor === "middle") start -= metrics.width / 2;
    if (anchor === "end") start -= metrics.width;
    const top = baseline + index * lineHeight - metrics.actualBoundingBoxAscent;
    const bottom = baseline + index * lineHeight + metrics.actualBoundingBoxDescent;
    const left = start - metrics.actualBoundingBoxLeft;
    const right = start + metrics.actualBoundingBoxRight;
    points.push([left, top], [right, top], [right, bottom], [left, bottom]);
  });
  return boundsOf(points.map((point) => worldPoint(element, point)));
}

export function visibleBounds(element) {
  if (element.type === "text") return textBounds(element);
  const padding = strokeWidth(element) / 2;
  let bounds;
  if (element.type === "ellipse") {
    const { angle, width, height } = element;
    const radiusX = Math.hypot(Math.cos(angle) * width / 2, Math.sin(angle) * height / 2);
    const radiusY = Math.hypot(Math.sin(angle) * width / 2, Math.cos(angle) * height / 2);
    const [x, y] = worldPoint(element, localCenter(element));
    bounds = [x - radiusX, y - radiusY, x + radiusX, y + radiusY];
  } else if (isLinear(element)) {
    const points = element.points.map((point) => worldPoint(element, point));
    for (const { kind, vertices, tip, radius } of arrowMarkers(element)) {
      if (kind === "dot" || kind === "circle" || kind === "circle_outline") {
        const [x, y] = worldPoint(element, tip);
        points.push([x - radius, y - radius], [x + radius, y + radius]);
      } else {
        points.push(...vertices.map((point) => worldPoint(element, point)));
      }
    }
    bounds = boundsOf(points);
  } else {
    const vertices = element.type === "diamond" ? diamondVertices(element) : boxVertices(element);
    bounds = boundsOf(vertices.map((point) => worldPoint(element, point)));
  }
  return [bounds[0] - padding, bounds[1] - padding, bounds[2] + padding, bounds[3] + padding];
}

export function exportSvg(scene) {
  const points = scene.elements.flatMap((element) => {
    const [left, top, right, bottom] = visibleBounds(element);
    return [[left, top], [right, bottom]];
  });
  const [left, top, right, bottom] = points.length ? boundsOf(points) : [0, 0, 64, 64];
  const padding = 12;
  const x = Math.floor(left) - padding;
  const y = Math.floor(top) - padding;
  const width = Math.ceil(right) + padding - x;
  const height = Math.ceil(bottom) + padding - y;
  const root = svgNode("svg", { width, height, viewBox: [x, y, width, height].join(" ") });
  root.style.backgroundColor = scene.background;
  root.append(...scene.elements.map((element) => drawElement(element)));
  return new XMLSerializer().serializeToString(root);
}
