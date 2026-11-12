export default function objstr(input) { let out=[]; if (input != null) for (let key in Object(input)) if (input[key]) out.push(key); return out.join(' '); }
