"use strict";
const byId = id => document.getElementById(id);
const bundled = () => window.mnmxTestbed ?? [];

function el(tag, text, cls) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (cls) node.className = cls;
  return node;
}
function routeHash(project, goal) {
  const route = new URLSearchParams({ project });
  if (goal) route.set("goal", goal);
  return "#" + route;
}
function link(text, project, goal) {
  const a = el("a", text);
  a.href = routeHash(project, goal);
  return a;
}
function projectSummary(project) {
  if (project.summary) return project.summary;
  if (project.goals.length === 1) return project.goals[0].statement;
  return "";
}
function goalText(goal, cases) {
  return [goal.id, goal.statement, ...Object.entries(goal.acceptance ?? {}).flat(),
    ...cases.filter(c => c.goalId === goal.id).map(c => c.description ?? c.id)].join(" ").toLowerCase();
}

function showGoal(project, goal, open) {
  const box = el("details", undefined, "goal");
  box.open = open;
  box.dataset.goal = goal.id;
  const heading = el("summary");
  heading.append(el("span", goal.id, "goal-id"));
  const start = goal.statement.split(/\n|(?<=[.!?])\s/u)[0];
  const preview = start.length > 210 ? start.slice(0, 207).replace(/\s+\S*$/, "") + "…" : start;
  heading.append(el("span", preview, "goal-preview"));
  box.append(heading);
  if (preview !== goal.statement) box.append(el("p", goal.statement, "full-statement"));
  for (const [label, ids] of [["Serves", goal.serves], ["Context parent", goal.parent ? [goal.parent] : []], ["Depends on", goal.dependsOn]]) {
    if (!ids?.length) continue;
    const line = el("p", label + " · ");
    ids.forEach((id, i) => {
      if (i) line.append(", ");
      line.append(project.goals.some(g => g.id === id) ? link(id, project.key, id) : id);
    });
    box.append(line);
  }
  const entries = el("dl");
  for (const [id, rule] of Object.entries(goal.acceptance ?? {})) {
    const body = el("dd", rule);
    const cases = (project.evaluations ?? []).filter(c => c.goalId === goal.id && c.entryId === id);
    if (cases.length) {
      const list = el("ul");
      for (const c of cases) {
        const item = el("li", c.description && c.description !== rule ? c.id + " · " + c.description : "Eval " + c.id);
        item.dataset.eval = c.id;
        item.tabIndex = -1;
        list.append(item);
      }
      body.append(list);
    }
    entries.append(el("dt", id), body);
  }
  box.append(entries);
  return box;
}

function renderIndex() {
  const query = byId("search").value.trim().toLowerCase();
  const list = byId("projects");
  list.replaceChildren();
  for (const p of bundled()) {
    const matchesProject = [p.name, p.key, projectSummary(p)].join(" ").toLowerCase().includes(query);
    const matches = matchesProject ? [] : p.goals.filter(g => goalText(g, p.evaluations ?? []).includes(query));
    if (!matchesProject && !matches.length) continue;
    const item = el("li");
    item.append(link(p.name, p.key));
    const summary = projectSummary(p);
    if (summary) item.append(el("p", summary));
    if (matches.length) {
      const results = el("ul", undefined, "goal-results");
      for (const g of matches) {
        const row = el("li");
        row.append(link(g.id, p.key, g.id));
        results.append(row);
      }
      item.append(results);
    }
    list.append(item);
  }
  const n = list.children.length;
  byId("count").textContent = n ? n + (n === 1 ? " project" : " projects") : "No projects match this search.";
}

// Build a forest of recorded relationships. Additional paths to an existing
// node stay visible as links, including back-edges in a cyclic source.
function hierarchy(project) {
  const nodes = new Map(project.goals.map(goal => [goal.id, { goal, edges: [] }]));
  const hasParent = new Set();
  function connect(parent, child, label) {
    if (!nodes.has(parent) || !nodes.has(child)) return;
    nodes.get(parent).edges.push({ child, label });
    hasParent.add(child);
  }
  for (const goal of project.goals) {
    for (const parent of new Set(goal.serves)) connect(parent, goal.id, "Serving goals");
    for (const child of goal.priorities ?? []) connect(goal.id, child, "Priorities");
  }
  const roots = [...nodes.keys()].filter(id => !hasParent.has(id));
  const primary = project.projectGoal ?? (roots.length === 1 ? roots[0] : undefined);
  const placed = new Set();
  function branch(id) {
    const { goal, edges } = nodes.get(id);
    if (placed.has(id)) return { goal, reference: true };
    placed.add(id);
    const children = edges.map(({ child, label }) => ({ label, branch: branch(child) }));
    return { goal, children };
  }
  const main = nodes.has(primary) ? branch(primary) : undefined;
  const others = [];
  for (const id of [...roots, ...nodes.keys()]) {
    if (!placed.has(id)) others.push(branch(id));
  }
  return { main, others };
}

function renderDetail(p, target, preserve) {
  const article = byId("project");
  const nav = byId("goal-nav");
  const sameProject = article.dataset.project === p.key;
  const openGoals = new Set(sameProject ? [...article.querySelectorAll(".goal[open]")].map(box => box.dataset.goal) : []);
  article.replaceChildren();
  nav.replaceChildren();
  article.dataset.project = p.key;
  const summary = projectSummary(p);
  article.append(el("p", p.key.startsWith("testbed/") ? "mnmx testbed" : p.key, "source-name"), el("h1", p.name));
  if (summary) article.append(el("p", summary, "project-summary"));

  const tree = hierarchy(p);
  function draw(node, container, menu, root = false) {
    const { goal } = node;
    if (node.reference) {
      container.append(link(goal.id, p.key, goal.id));
      return;
    }
    const navRow = el("li");
    const jump = link(goal.id, p.key, goal.id);
    if (target === goal.id) jump.setAttribute("aria-current", "location");
    navRow.append(jump);
    menu.append(navRow);
    const open = openGoals.has(goal.id) || (target === goal.id && !preserve);
    const box = showGoal(p, goal, open);
    if (root) box.classList.add("root-goal");
    container.append(box);
    const subnav = el("ul");
    const groups = new Map();
    for (const { label, branch } of node.children) {
      if (!groups.has(label)) {
        const list = el("ul", undefined, "branches");
        container.append(el("p", label, "relation-label"), list);
        groups.set(label, list);
      }
      const row = el("li");
      groups.get(label).append(row);
      draw(branch, row, subnav);
    }
    if (subnav.childElementCount) navRow.append(subnav);
  }
  const menu = el("ul");
  if (tree.main) {
    article.append(el("h2", "Project goal"));
    draw(tree.main, article, menu, true);
  }
  if (tree.others.length) {
    article.append(el("h2", tree.main ? "Other project goals" : "Goals"));
    for (const node of tree.others) draw(node, article, menu);
  }
  nav.append(menu);
  if (!p.goals.length) article.append(el("p", "This project has no goals."));
  const stats = [p.goals.length + (p.goals.length === 1 ? " goal" : " goals")];
  if (typeof p.registered === "number") stats.push(p.registered + " registered eval cases");
  const b = p.baseline;
  if (b) stats.push(`Import baseline · ${b.passed} of ${b.total} passed on ${b.recordedAt.slice(0,10)}`);
  article.append(el("p", stats.join(" · "), "evidence"));
}

function goalBox(id) {
  return [...byId("project").querySelectorAll(".goal")].find(box => box.dataset.goal === id);
}
function evaluation(box, id) {
  return id && [...box.querySelectorAll("[data-eval]")].find(item => item.dataset.eval === id);
}
function matchingLink(root, hash) {
  return [...root.querySelectorAll("a")].find(a => a.hash === hash);
}
function focusGoal(id, evalId) {
  const box = goalBox(id);
  if (!box) return false;
  box.open = true;
  const check = evaluation(box, evalId);
  (check || box.querySelector("summary")).focus({ preventScroll: true });
  (check || box).scrollIntoView({ block: "start" });
  return true;
}

function restoreFocus(previous, key) {
  const from = previous?.get("project"), goal = previous?.get("goal");
  if (!key && from) {
    // The index was rebuilt with the existing filter. A goal search can
    // have several links to one project, so prefer the exact result.
    const result = matchingLink(byId("projects"), routeHash(from, goal))
      ?? matchingLink(byId("projects"), routeHash(from));
    (result ?? byId("search")).focus();
  } else if (key) {
    const menu = byId("goal-menu");
    const jump = from === key && goal && menu.open
      ? matchingLink(menu, routeHash(key, goal))
      : null;
    (jump ?? document.querySelector(".back-link")).focus();
  } else {
    window.scrollTo(0, 0);
  }
}

function render({ navigate = false, preserve = false, previous } = {}) {
  const route = new URLSearchParams(location.hash.slice(1));
  const key = route.get("project"), target = route.get("goal");
  const p = bundled().find(p => p.key === key);
  byId("index-screen").hidden = Boolean(key);
  byId("detail-screen").hidden = !key;
  document.title = p ? p.name + " goals · mnmx" : "Project explorer · mnmx";
  if (!key) {
    renderIndex();
  } else if (!p) {
    byId("project").replaceChildren(el("h1", "Project unavailable"), el("p", "This project is no longer in the catalog."));
    byId("goal-nav").replaceChildren();
  } else {
    if (byId("project").dataset.project !== key) byId("goal-menu").open = !matchMedia("(max-width: 760px)").matches;
    renderDetail(p, target, preserve);
  }
  if (!navigate) return;
  if (target && p && focusGoal(target, route.get("eval"))) return;
  restoreFocus(previous, key);
}

// The site publishes a complete curated snapshot. Refresh open tabs without
// disturbing a reader's search or expanded goals when the snapshot changes.
function refreshView() {
  const active = document.activeElement;
  const area = active.closest("#projects, #goal-nav, #project");
  const goal = active.closest(".goal")?.dataset.goal;
  const bounds = active.getBoundingClientRect();
  render({ preserve: true });
  if (!area || active.isConnected) return;

  // Rebuilds replace the focused node. Match the same link or evaluation
  // within its original goal even when the catalog has reordered the list.
  const box = goal && goalBox(goal);
  const scope = goal ? box : area;
  const item = scope && (active.hash ? matchingLink(scope, active.hash) : evaluation(scope, active.dataset.eval));
  const fallback = area.id === "projects" ? byId("search") : document.querySelector(".back-link");
  const next = item || box?.querySelector("summary") || fallback;
  next.focus({ preventScroll: bounds.bottom <= 0 || bounds.top >= innerHeight });
}

let refreshing = false;
let lastCheck = Date.now();
function refreshCatalog() {
  if (refreshing || document.hidden || Date.now() - lastCheck < 5 * 60 * 1000) return;
  refreshing = true;
  lastCheck = Date.now();
  const before = JSON.stringify(bundled());
  const script = document.createElement("script");
  script.src = "./testbed.js?v=" + lastCheck;
  script.onload = () => {
    script.remove();
    refreshing = false;
    if (JSON.stringify(bundled()) !== before) refreshView();
  };
  script.onerror = () => { script.remove(); refreshing = false; };
  document.head.append(script);
}
byId("search").oninput = () => render();
// Restoring a scroll offset from a different set of open goals can put a
// saved evaluation above the viewport. Use the selected item as the anchor.
history.scrollRestoration = "manual";
// The fragment already identifies the selected project, goal and evaluation.
// Keep it and the current history entry when skipping the site navigation.
document.querySelector(".skip").addEventListener("click", event => {
  event.preventDefault();
  byId("main").focus({ preventScroll: true });
  window.scrollTo(0, 0);
});
window.addEventListener("hashchange", event => {
  const previous = new URLSearchParams(new URL(event.oldURL).hash.slice(1));
  render({ navigate: true, previous });
});
byId("detail-screen").addEventListener("click", event => {
  const anchor = event.target.closest("a");
  if (anchor && anchor.hash === location.hash) {
    const route = new URLSearchParams(anchor.hash.slice(1));
    focusGoal(route.get("goal"), route.get("eval"));
  }
});
render({ navigate: Boolean(new URLSearchParams(location.hash.slice(1)).get("goal")) });
setInterval(refreshCatalog, 5 * 60 * 1000);
document.addEventListener("visibilitychange", refreshCatalog);
