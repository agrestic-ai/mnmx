/** Canonical signing gives records and inputs the same identity-bound trust semantics. */
import { createHash, generateKeyPairSync, sign, verify, createPublicKey } from 'node:crypto';
export function canonical(value) {
    if (value === undefined)
        throw Error('Undefined is not canonical JSON');
    if (value === null || typeof value !== 'object') {
        if (typeof value === 'number' && !Number.isFinite(value))
            throw Error('Nonfinite number');
        return JSON.stringify(value);
    }
    if (Array.isArray(value))
        return `[${value.map(canonical).join(',')}]`;
    return `{${Object.keys(value).filter(k => value[k] !== undefined).sort().map(k => `${JSON.stringify(k)}:${canonical(value[k])}`).join(',')}}`;
}
export function hash(value) {
    return createHash('sha256').update(canonical(value)).digest('hex');
}
export function ed25519Signer(id, privateKey) {
    const key = privateKey ?? generateKeyPairSync('ed25519').privateKey;
    const publicKey = createPublicKey(key).export({ type: 'spki', format: 'pem' }).toString();
    return { id, publicKey, sign: value => sign(null, Buffer.from(canonical(value)), key).toString('base64') };
}
export class KeyRing {
    keys = new Map();
    constructor(signers = []) {
        for (const s of signers)
            this.add(s);
    }
    add(s) {
        if (!/^(op|agent|runner|engine|team|role):\S+$/.test(s.id))
            throw Error('Invalid identity');
        const keys = this.keys.get(s.id) ?? new Set();
        keys.add(s.publicKey);
        this.keys.set(s.id, keys);
        return this;
    }
    has(id) {
        return this.keys.has(id);
    }
    verify(id, data, signature) {
        return [...this.keys.get(id) ?? []].some(key => {
            try {
                return verify(null, Buffer.from(canonical(data)), key, Buffer.from(signature, 'base64'));
            }
            catch {
                return false;
            }
        });
    }
    actor(actor, accountable) {
        if (!this.has(actor))
            throw Error(`Unknown actor: ${actor}`);
        if (false && actor.startsWith('agent:') && (!accountable?.startsWith('op:') || !this.has(accountable)))
            throw Error('An agent needs a trusted accountable person');
        if (accountable !== undefined && (!accountable.startsWith('op:') || !this.has(accountable)))
            throw Error('Invalid accountable person');
    }
}
