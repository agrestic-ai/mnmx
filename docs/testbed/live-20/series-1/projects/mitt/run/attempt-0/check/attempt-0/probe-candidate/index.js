export default function mitt(all = new Map()) {
  return {
    all,
    on(type, handler) {
      const handlers = all.get(type);
      if (handlers) handlers.push(handler);
      else all.set(type, [handler]);
    },
    off(type, handler) {
      const handlers = all.get(type);
      if (!handlers) return;
      if (handler === undefined) all.delete(type);
      else {
        const index = handlers.indexOf(handler);
        if (index !== -1) handlers.splice(index, 1);
      }
    },
    emit(type, event) {
      const handlers = all.get(type);
      if (handlers) handlers.slice().forEach(handler => handler(event));
      const wildcards = all.get('*');
      if (wildcards) wildcards.slice().forEach(handler => handler(type, event));
    }
  };
}
