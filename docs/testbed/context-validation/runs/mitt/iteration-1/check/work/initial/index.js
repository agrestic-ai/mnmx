/** Create an independent synchronous event emitter. */
export default function mitt(all = new Map()) {
  const on = (type, handler) => {
    const handlers = all.get(type);
    if (handlers) handlers.push(handler);
    else all.set(type, [handler]);
  };

  const off = (type, handler) => {
    const handlers = all.get(type);
    if (!handlers) return;
    if (handler === undefined) {
      all.delete(type);
      return;
    }
    const index = handlers.indexOf(handler);
    if (index !== -1) handlers.splice(index, 1);
    if (handlers.length === 0) all.delete(type);
  };

  const emit = (type, payload) => {
    const handlers = all.get(type);
    if (handlers) {
      for (const handler of handlers.slice()) handler(payload);
    }
    const wildcard = all.get('*');
    if (wildcard) {
      for (const handler of wildcard.slice()) handler(type, payload);
    }
  };

  return { all, on, off, emit };
}
