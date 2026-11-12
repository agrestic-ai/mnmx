export function clsx(...inputs) { const out=[]; function add(x) { if (!x) return; if (typeof x === 'string' || typeof x === 'number') out.push(String(x)); else if (Array.isArray(x)) x.forEach(add); else if (typeof x === 'object') for (const key in x) if (x[key]) out.push(key); } inputs.forEach(add); return out.join(' '); }
export default clsx;
