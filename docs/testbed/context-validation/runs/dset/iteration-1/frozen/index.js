const unsafeSegments = new Set(["__proto__", "constructor", "prototype"]);

function isNonnegativeIntegerKey(segment) {
  if (typeof segment === "number") {
    return Number.isSafeInteger(segment) && segment >= 0;
  }
  return typeof segment === "string" && /^(0|[1-9]\d*)$/.test(segment) &&
    Number.isSafeInteger(Number(segment));
}

/** Set a value at a dotted-string or array path, creating intermediate containers. */
export function dset(object, path, value) {
  const segments = typeof path === "string" ? path.split(".") : path;
  if (segments.length === 0) return undefined;

  let current = object;
  for (let i = 0; i < segments.length; i += 1) {
    const segment = segments[i];
    if (unsafeSegments.has(segment)) return undefined;

    if (i === segments.length - 1) {
      current[segment] = value;
      return undefined;
    }

    const next = segments[i + 1];
    const existing = current[segment];
    if (existing === null || typeof existing !== "object") {
      current[segment] = isNonnegativeIntegerKey(next) ? [] : {};
    }
    current = current[segment];
  }
  return undefined;
}
