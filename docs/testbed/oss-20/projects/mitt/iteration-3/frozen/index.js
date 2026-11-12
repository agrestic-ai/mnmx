export default function mitt(all = new Map()) {
  function on(type, handler) {
    const handlers = all.get(type);
    if (handlers) handlers.push(handler);
    else all.set(type, [handler]);
  }
  function off(type, handler) {
    const handlers = all.get(type);
    if (!handlers) return;
    if (handler === undefined) { all.delete(type); return; }
    const index = handlers.indexOf(handler);
    if (index !== -1) handlers.splice(index, 1);
  }
  function emit(type, event) {
    const handlers = all.get(type);
    if (handlers) for (const handler of handlers.slice()) handler(event);
    const wildcard = all.get('*');
    if (wildcard) for (const handler of wildcard.slice()) handler(type, event);
  }
  return { all, on, off, emit };
}
