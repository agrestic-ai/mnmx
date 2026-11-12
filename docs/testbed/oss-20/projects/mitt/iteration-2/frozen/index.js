export default function mitt(all = new Map()) {
  function on(type, handler) { const handlers = all.get(type); if (handlers) handlers.push(handler); else all.set(type, [handler]); }
  function off(type, handler) { if (handler === undefined) { all.delete(type); return; } const handlers = all.get(type); if (handlers) { const i = handlers.indexOf(handler); if (i >= 0) handlers.splice(i, 1); } }
  function emit(type, event) { const handlers = all.get(type); if (handlers) for (const handler of handlers.slice()) handler(event); const wild = all.get('*'); if (wild) for (const handler of wild.slice()) handler(type, event); }
  return { all, on, off, emit };
}
