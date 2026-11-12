import { refComponent } from './goal.js';
import { verifyRecord } from './records.js';
import { hash } from './signing.js';
export function validateWrite(store, w) {
    const chains = new Set(), claims = new Set(), heads = new Set();
    for (const a of w.appends ?? []) {
        refComponent(a.goal);
        if (chains.has(a.goal) || a.record.goal !== a.goal || a.record.previous !== a.expected)
            throw Error('Invalid append batch');
        chains.add(a.goal);
        if (!store.trust)
            throw Error('Store needs trust ring');
        verifyRecord(a.record, store.trust);
    }
    for (const c of w.claims ?? []) {
        refComponent(c.goal);
        refComponent(c.scope);
        const key = `${c.goal}/${c.scope}`;
        if (claims.has(key))
            throw Error('Duplicate claim update');
        claims.add(key);
        if (c.value) {
            const r = w.appends?.find(a => a.record.hash === c.value.record)?.record ?? store.record(c.value.record);
            if (c.value.goal !== c.goal || c.value.scope !== c.scope || r.goal !== c.goal || r.claim?.scope !== c.scope || r.claim.expires !== c.value.expires || r.actor !== c.value.actor || r.kind !== 'claim')
                throw Error('Invalid claim');
        }
    }
    for (const h of w.heads ?? []) {
        if (heads.has(h.workspace))
            throw Error('Duplicate workspace update');
        heads.add(h.workspace);
    }
    for (const i of w.inputs ?? []) {
        const { hash: address, ...signed } = i;
        const { signature, ...body } = signed;
        if (hash(signed) !== address || !store.trust?.verify(i.signer, body, signature))
            throw Error('Invalid input');
    }
}
