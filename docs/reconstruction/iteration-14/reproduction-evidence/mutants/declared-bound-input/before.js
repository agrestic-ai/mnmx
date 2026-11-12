/** Attested inputs bind independently produced evidence to one exact candidate. */
import { hash } from './signing.js';
export function attest(signer, input) {
    const body = { ...input, signer: signer.id };
    const signed = { ...body, signature: signer.sign(body) };
    return { ...signed, hash: hash(signed) };
}
export function admit(input, measure, subject, actor, accountable, trust) {
    if (!input || input.from !== measure.from || input.subject !== subject)
        return;
    const { hash: address, signature, ...body } = input;
    if (hash({ ...body, signature }) !== address || !trust.verify(body.signer, body, signature))
        return;
    if ('approval' in measure) {
        const people = typeof measure.approval === 'string' ? [measure.approval] : measure.approval;
        if (!people.includes(input.signer) || !input.signer.startsWith('op:'))
            return;
    }
    else if (!input.signer.startsWith('runner:') || input.signer === actor || input.signer === accountable)
        return;
    return input;
}
