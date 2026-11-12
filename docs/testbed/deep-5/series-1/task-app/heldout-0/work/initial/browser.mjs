import {createApp} from './index.mjs';
const app = createApp({storage:localStorage});
const $ = selector => document.querySelector(selector);
const list = $('#tasks'), input = $('#new-task');
function render({focusEdit = false} = {}) {
  const state = app.snapshot(); list.replaceChildren();
  for (const task of state.visible) {
    const row = document.createElement('li'); row.className = 'task' + (task.completed ? ' done' : '');
    const check = document.createElement('input'); check.type = 'checkbox'; check.checked = task.completed; check.setAttribute('aria-label', `Complete ${task.title}`); check.addEventListener('change', () => { app.toggle(task.id); render(); }); row.append(check);
    if (state.editing?.id === task.id) {
      const edit = document.createElement('input'); edit.className = 'edit'; edit.setAttribute('aria-label', 'Edit task'); edit.value = state.editing.draft;
      edit.addEventListener('input', () => app.updateDraft(edit.value));
      let finished = false;
      const finish = commit => { if (finished) return; finished = true; if (commit) app.commitEdit(); else app.cancelEdit(); render(); };
      edit.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); finish(true); } else if (e.key === 'Escape') { e.preventDefault(); finish(false); } });
      edit.addEventListener('blur', () => finish(true)); row.append(edit);
    } else {
      const title = document.createElement('span'); title.className = 'title'; title.textContent = task.title; title.addEventListener('dblclick', () => { app.beginEdit(task.id); render({focusEdit:true}); }); row.append(title);
      const actions = document.createElement('div'); actions.className = 'actions';
      const editButton = document.createElement('button'); editButton.type = 'button'; editButton.textContent = 'Edit'; editButton.setAttribute('aria-label', `Edit ${task.title}`); editButton.addEventListener('click', () => { app.beginEdit(task.id); render({focusEdit:true}); });
      const del = document.createElement('button'); del.type = 'button'; del.textContent = 'Delete'; del.setAttribute('aria-label', `Delete ${task.title}`); del.addEventListener('click', () => { app.remove(task.id); render(); }); actions.append(editButton, del); row.append(actions);
    }
    list.append(row);
  }
  const empty = $('#empty'); empty.hidden = state.visible.length !== 0; empty.textContent = state.counts.total ? 'No matching tasks' : 'No tasks';
  $('#count').textContent = `${state.counts.active} ${state.counts.active === 1 ? 'item' : 'items'} left`;
  $('#mark-all').checked = state.allCompleted; $('#undo').disabled = !state.canUndo; $('#clear').hidden = state.counts.completed === 0;
  document.querySelectorAll('[data-filter]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.filter === state.filter)));
  if (focusEdit) { const edit = list.querySelector('.edit'); if (edit) { edit.focus(); edit.select(); } }
}
$('#add-form').addEventListener('submit', e => { e.preventDefault(); if (app.add(input.value) !== null) { input.value = ''; render(); } input.focus(); });
$('#mark-all').addEventListener('change', e => { app.setAll(e.target.checked); render(); });
$('#undo').addEventListener('click', () => { app.undo(); render(); });
$('#clear').addEventListener('click', () => { app.clearCompleted(); render(); });
document.querySelectorAll('[data-filter]').forEach(b => b.addEventListener('click', () => { app.setFilter(b.dataset.filter); render(); }));
render();
