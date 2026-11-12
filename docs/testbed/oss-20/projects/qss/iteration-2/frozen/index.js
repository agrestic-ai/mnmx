export function encode(params, prefix = '') {
 let pairs=[]; for (const key of Object.keys(params)) { let values=Array.isArray(params[key]) ? params[key] : [params[key]]; for (const value of values) if (value !== undefined) pairs.push(encodeURIComponent(key)+'='+encodeURIComponent(value)); } return prefix+pairs.join('&');
}
export function decode(query) { let out={}; if (!query) return out; for (const part of query.split('&')) { let [key, raw='']=part.split('='); let value=decodeURIComponent(raw); if (value==='true') value=true; else if (value==='false') value=false; else if (value.trim()!=='' && Number.isFinite(Number(value))) value=Number(value); if (Object.hasOwn(out,key)) out[key]=Array.isArray(out[key])?[...out[key],value]:[out[key],value]; else out[key]=value; } return out; }
