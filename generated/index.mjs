const KEY = 'task-app-v1';
const filters = ['all', 'active', 'completed'];
const copy = tasks => tasks.map(({id, title, completed}) => ({id, title, completed}));

export function createApp({storage} = {}) {
  let tasks = [], filter = 'all', editing = null, previous = null, nextId = 0;
  const used = new Set();
  if (storage) {
    try {
      const raw = storage.getItem(KEY);
      if (raw !== null) {
        const data = JSON.parse(raw);
        if (!data || !Array.isArray(data.tasks) || !filters.includes(data.filter)) throw Error('invalid');
        const seen = new Set();
        for (const t of data.tasks) {
          if (!t || typeof t.id !== 'string' || !t.id || seen.has(t.id) || typeof t.title !== 'string' || !t.title || t.title.trim() !== t.title || typeof t.completed !== 'boolean') throw Error('invalid');
          seen.add(t.id);
        }
        tasks = copy(data.tasks); filter = data.filter;
      }
    } catch { tasks = []; filter = 'all'; }
  }
  tasks.forEach(t => used.add(t.id));
  const persist = () => { if (storage) storage.setItem(KEY, JSON.stringify({tasks: copy(tasks), filter})); };
  const mutate = fn => { const before = copy(tasks); if (fn()) { previous = before; persist(); } };
  const find = id => tasks.find(t => t.id === id);
  return {
    add(title) {
      title = title.trim(); if (!title) return null;
      let id; do { id = String(++nextId); } while (used.has(id));
      used.add(id); mutate(() => { tasks.push({id, title, completed:false}); return true; }); return id;
    },
    remove(id) { mutate(() => { const i = tasks.findIndex(t => t.id === id); if (i < 0) return false; tasks.splice(i, 1); if (editing?.id === id) editing = null; return true; }); },
    toggle(id) { mutate(() => { const t = find(id); if (!t) return false; t.completed = !t.completed; return true; }); },
    setAll(completed) { mutate(() => { if (!tasks.some(t => t.completed !== completed)) return false; tasks.forEach(t => { t.completed = completed; }); return true; }); },
    clearCompleted() { mutate(() => { if (!tasks.some(t => t.completed)) return false; tasks = tasks.filter(t => !t.completed); if (editing && !find(editing.id)) editing = null; return true; }); },
    setFilter(value) { if (filters.includes(value) && value !== filter) { filter = value; persist(); } },
    beginEdit(id) { const t = find(id); if (t) editing = {id, draft:t.title}; },
    updateDraft(text) { if (editing) editing.draft = text; },
    cancelEdit() { editing = null; },
    commitEdit() {
      if (!editing) return;
      const {id, draft} = editing; editing = null; const title = draft.trim();
      mutate(() => { const i = tasks.findIndex(t => t.id === id); if (i < 0) return false; if (!title) { tasks.splice(i, 1); return true; } if (tasks[i].title === title) return false; tasks[i].title = title; return true; });
    },
    undo() { if (previous === null) return false; tasks = previous; previous = null; editing = null; persist(); return true; },
    snapshot() {
      const total = tasks.length, completed = tasks.filter(t => t.completed).length;
      return {tasks:copy(tasks), visible:copy(tasks.filter(t => filter === 'all' || (filter === 'completed' ? t.completed : !t.completed))), filter, counts:{total, active:total-completed, completed}, allCompleted:total > 0 && completed === total, editing:editing ? {...editing} : null, canUndo:previous !== null};
    }
  };
}
