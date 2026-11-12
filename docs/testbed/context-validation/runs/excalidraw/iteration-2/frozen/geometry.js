export const shapeTypes = new Set(["rectangle", "diamond", "ellipse", "line", "arrow", "text"]);
export const isLinear = (element) => element.type === "line" || element.type === "arrow";
export const add = ([ax, ay], [bx, by]) => [ax + bx, ay + by];
export const subtract = ([ax, ay], [bx, by]) => [ax - bx, ay - by];

export function rotate([x, y], angle) {
  const cosine = Math.cos(angle);
  const sine = Math.sin(angle);
  return [x * cosine - y * sine, x * sine + y * cosine];
}

export function boundsOf(points) {
  const bounds = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, y] of points) {
    bounds[0] = Math.min(x, bounds[0]);
    bounds[1] = Math.min(y, bounds[1]);
    bounds[2] = Math.max(x, bounds[2]);
    bounds[3] = Math.max(y, bounds[3]);
  }
  return bounds;
}

function midpoint([x1, y1, x2, y2]) {
  return [(x1 + x2) / 2, (y1 + y2) / 2];
}

export function localCenter(element) {
  if (isLinear(element)) return midpoint(boundsOf(element.points));
  return [element.width / 2, element.height / 2];
}

export function worldPoint(element, localPoint) {
  const center = localCenter(element);
  const rotated = add(center, rotate(subtract(localPoint, center), element.angle));
  return add([element.x, element.y], rotated);
}

const cornerSigns = { nw: [-1, -1], ne: [1, -1], se: [1, 1], sw: [-1, 1] };

export function shapeCorners(element) {
  return Object.entries(cornerSigns).map(([name, [sx, sy]]) => {
    const corner = [sx > 0 ? element.width : 0, sy > 0 ? element.height : 0];
    return { name, point: worldPoint(element, corner) };
  });
}

export function elementHandles(element) {
  if (!isLinear(element)) return shapeCorners(element);
  return [
    { name: "start", point: worldPoint(element, element.points[0]) },
    { name: "end", point: worldPoint(element, element.points.at(-1)) },
  ];
}

export function resizeElement(element, handle, delta) {
  if (isLinear(element)) return resizeEndpoint(element, handle, delta);

  const [sx, sy] = cornerSigns[handle];
  const oppositeCorner = [sx > 0 ? 0 : element.width, sy > 0 ? 0 : element.height];
  const anchor = worldPoint(element, oppositeCorner);
  const [dx, dy] = rotate(delta, -element.angle);
  let width = Math.max(2, element.width + dx * sx);
  let height = Math.max(2, element.height + dy * sy);
  let fontSize = element.fontSize;
  if (element.type === "text") {
    const widthRatio = width / Math.max(1, element.width);
    const heightRatio = height / Math.max(1, element.height);
    const ratio = Math.abs(widthRatio - 1) > Math.abs(heightRatio - 1) ? widthRatio : heightRatio;
    const scale = Math.max(6 / element.fontSize, ratio);
    width = element.width * scale;
    height = element.height * scale;
    fontSize *= scale;
  }
  const center = add(anchor, rotate([sx * width / 2, sy * height / 2], element.angle));
  const resized = { ...element, x: center[0] - width / 2, y: center[1] - height / 2, width, height };
  if (element.type === "text") resized.fontSize = fontSize;
  return resized;
}

function resizeEndpoint(element, handle, delta) {
  const index = handle === "start" ? 0 : element.points.length - 1;
  const localDelta = rotate(delta, -element.angle);
  const movedPoints = element.points.map((point, i) => i === index ? add(point, localDelta) : point);
  const firstInWorld = worldPoint(element, movedPoints[0]);
  const points = movedPoints.map((point) => subtract(point, movedPoints[0]));
  const [minX, minY, maxX, maxY] = boundsOf(points);
  const center = midpoint([minX, minY, maxX, maxY]);
  const [x, y] = add(firstInWorld, subtract(rotate(center, element.angle), center));
  return { ...element, x, y, width: maxX - minX, height: maxY - minY, points };
}

function newId() {
  return crypto.randomUUID?.() ?? Array.from(crypto.getRandomValues(new Uint32Array(4)), (n) => n.toString(36)).join("-");
}

function nonce() {
  return crypto.getRandomValues(new Uint32Array(1))[0] >>> 1;
}

export function elementDefaults(type) {
  return {
    type,
    x: 0, y: 0, width: 0, height: 0, angle: 0,
    strokeColor: "#1e1e1e", backgroundColor: "transparent",
    fillStyle: "solid", strokeWidth: 2, strokeStyle: "solid", roughness: 1, opacity: 100,
    groupIds: [], frameId: null, index: null, roundness: null, isDeleted: false,
    boundElements: null, link: null, locked: false,
  };
}

export function newElement(type, x, y) {
  return {
    ...elementDefaults(type), id: newId(), x, y,
    seed: nonce(), version: 1, versionNonce: nonce(), updated: Date.now(),
  };
}

export function revise(element) {
  return { ...element, version: (element.version ?? 0) + 1, versionNonce: nonce(), updated: Date.now() };
}

export function duplicate(element) {
  return { ...element, id: newId(), x: element.x + 20, y: element.y + 20, index: null,
    version: 1, versionNonce: nonce(), updated: Date.now() };
}

export function drawBounds(element, start, end) {
  const [dx, dy] = subtract(end, start);
  const width = Math.abs(dx);
  const height = Math.abs(dy);
  if (isLinear(element)) {
    return {
      ...element, width, height, points: [[0, 0], [dx, dy]],
      startBinding: null, endBinding: null, startArrowhead: null,
      endArrowhead: element.type === "arrow" ? "arrow" : null, lastCommittedPoint: null,
      ...(element.type === "arrow" ? { elbowed: false } : {}),
    };
  }
  return { ...element, x: Math.min(start[0], end[0]), y: Math.min(start[1], end[1]), width, height };
}

export function parseScene(raw) {
  if (raw?.type !== "excalidraw" || raw.version !== 2 || !Array.isArray(raw.elements)) {
    throw new Error("Choose a version 2 .excalidraw scene.");
  }

  const ids = new Set();
  const elements = [];
  for (const data of raw.elements) {
    if (!shapeTypes.has(data?.type) || data.isDeleted) continue;
    if (typeof data.id !== "string" || !data.id || ids.has(data.id)) {
      throw new Error("The scene contains an invalid element ID.");
    }
    if (![data.x, data.y, data.width, data.height].every(Number.isFinite)
        || data.width < 0 || data.height < 0) {
      throw new Error("The scene contains invalid element dimensions.");
    }
    const element = { ...elementDefaults(data.type), ...data };
    element.angle = Number.isFinite(data.angle) ? data.angle : 0;
    if (isLinear(element) && (!Array.isArray(data.points) || data.points.length < 2
        || !data.points.every((point) => Array.isArray(point) && point.length === 2 && point.every(Number.isFinite)))) {
      throw new Error("The scene contains invalid line or arrow points.");
    }
    if (data.type === "arrow" && data.endArrowhead === undefined) element.endArrowhead = "arrow";
    if (data.type === "text") {
      element.text = typeof data.text === "string" ? data.text : "";
      element.fontSize = Number.isFinite(data.fontSize) && data.fontSize > 0 ? data.fontSize : 20;
    }
    ids.add(data.id);
    elements.push(element);
  }
  const color = raw.appState?.viewBackgroundColor;
  const background = typeof color === "string" && CSS.supports("color", color) ? color : "#ffffff";
  return { elements, background };
}
