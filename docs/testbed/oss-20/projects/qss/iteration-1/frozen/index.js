export function encode(params, prefix = '') {
 const pairs=[]; for(const key of Object.keys(params)) { const vals=Array.isArray(params[key])?params[key]:[params[key]]; for(const v of vals) if(v!==undefined) pairs.push(encodeURIComponent(key)+'='+encodeURIComponent(v)); } return prefix+pairs.join('&');
}
export function decode(query) {
 const out={}; if(!query)return out;
 for(const part of query.split('&')) { const [key,raw='']=part.split('='); const s=decodeURIComponent(raw); let v=s==='true'?true:s==='false'?false:s!=='' && Number.isFinite(Number(s))?Number(s):s; if(Object.hasOwn(out,key)) {if(!Array.isArray(out[key]))out[key]=[out[key]];out[key].push(v)}else out[key]=v; } return out;
}
