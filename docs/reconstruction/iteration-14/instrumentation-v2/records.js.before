/** A dual-signed record is the immutable audit unit and a link in its goal's ledger. */
import { canonical, hash } from './signing.js';
export function signRecord(body, actor, engine) {
    body = JSON.parse(canonical(body));
    if (body.actor !== actor.id || body.engine !== engine.id)
        throw Error('Signer mismatch');
    const signature = actor.sign(body), signed = { ...body, signature };
    const engineSignature = engine.sign(signed);
    return { ...signed, engineSignature, hash: hash({ ...signed, engineSignature }) };
}
export function verifyRecord(record, trust) {
    const { hash: address, engineSignature, signature, ...body } = record;
    trust.actor(body.actor, body.accountable);
    if (!body.engine.startsWith('engine:') || hash({ ...body, signature, engineSignature }) !== address || !trust.verify(body.actor, body, signature) || !trust.verify(body.engine, { ...body, signature }, engineSignature))
        throw Error(`Invalid record ${address}`);
}
