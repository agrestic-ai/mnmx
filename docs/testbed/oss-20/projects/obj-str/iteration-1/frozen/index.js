export default function objstr(input) {const out=[]; for(const key in input) if(input[key])out.push(key); return out.join(' ');}
