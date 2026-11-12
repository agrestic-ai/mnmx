export default function objstr(input) { let result=[]; if (input != null) for (const key in input) if (input[key]) result.push(key); return result.join(' '); }
