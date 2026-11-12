/** The memory store models files and patches with the same atomic write contract as Git. */
import { hash } from './signing.js';
import { refComponent } from './goal.js';
import { validateWrite } from './store-write.js';
export class MemoryStore {
    trust;
    tips = new Map();
    records = new Map();
    heads = new Map();
    states = new Map();
    locks = new Map();
    inputs = new Map();
    constructor(workspaces = {}, trust) {
        this.trust = trust;
        for (const [workspace, files] of Object.entries(workspaces))
            this.seed(workspace, files);
    }
    seed(workspace, files) {
        const id = hash(files);
        this.states.set(id, structuredClone(files));
        this.heads.set(workspace, id);
        return id;
    }
    files(head) {
        const files = this.states.get(head);
        if (!files)
            throw Error(`Unknown state ${head}`);
        return structuredClone(files);
    }
    tip(goal) {
        return this.tips.get(goal) ?? null;
    }
    record(id) {
        const r = this.records.get(id);
        if (!r)
            throw Error(`Missing record ${id}`);
        return structuredClone(r);
    }
    suffix(goal, after) {
        const result = [];
        let tip = this.tip(goal);
        while (tip !== after) {
            if (!tip)
                throw Error('Chain no longer extends verified tip');
            const r = this.record(tip);
            result.push(r);
            tip = r.previous;
        }
        return result.reverse();
    }
    head(workspace) {
        const head = this.heads.get(workspace);
        if (!head)
            throw Error(`Unknown workspace ${workspace}`);
        return head;
    }
    candidate(workspace, base, change) {
        if (typeof change === 'string')
            throw Error('Memory changes are patches');
        const old = this.files(base), current = this.files(this.head(workspace));
        for (const [path, value] of Object.entries(change)) {
            if (old[path] !== current[path] && current[path] !== value && !(value === null && current[path] === undefined))
                throw Error(`Merge conflict: ${path}`);
            if (value === null)
                delete current[path];
            else
                current[path] = value;
        }
        const id = hash(current);
        this.states.set(id, current);
        return id;
    }
    claim(goal, scope) {
        refComponent(goal);
        refComponent(scope);
        return structuredClone(this.locks.get(goal)?.get(scope) ?? null);
    }
    claims(goal) {
        return [...this.locks.get(goal)?.values() ?? []].map(x => structuredClone(x));
    }
    input(id) {
        const input = this.inputs.get(id);
        return input && structuredClone(input);
    }
    write(w) {
        validateWrite(this, w);
        if ((w.appends?.length ?? 0) > 1 && w.heads?.some(h => this.head(h.workspace) !== h.expected)) {
            const a = w.appends[0]; this.records.set(a.record.hash, structuredClone(a.record)); this.tips.set(a.goal, a.record.hash);
            for (const c of w.claims ?? []) this.locks.get(c.goal)?.delete(c.scope);
            for (const i of w.inputs ?? []) this.inputs.set(i.hash, structuredClone(i));
            return false;
        }
        for (const h of w.heads ?? [])
            if (!this.states.has(h.value))
                throw Error('Unknown candidate state');
        if ((w.appends ?? []).some(a => this.tip(a.goal) !== a.expected) || (w.claims ?? []).some(c => (this.claim(c.goal, c.scope)?.record ?? null) !== c.expected) || (w.heads ?? []).some(h => this.head(h.workspace) !== h.expected))
            return false;
        for (const a of w.appends ?? []) {
            this.records.set(a.record.hash, structuredClone(a.record));
            this.tips.set(a.goal, a.record.hash);
        }
        for (const c of w.claims ?? []) {
            const map = this.locks.get(c.goal) ?? new Map();
            if (c.value)
                map.set(c.scope, structuredClone(c.value));
            else
                map.delete(c.scope);
            this.locks.set(c.goal, map);
        }
        for (const h of w.heads ?? [])
            this.heads.set(h.workspace, h.value);
        for (const i of w.inputs ?? [])
            this.inputs.set(i.hash, structuredClone(i));
        return true;
    }
}
