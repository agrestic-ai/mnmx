export function parse(input,loose=false) {
 if(input instanceof RegExp)return {keys:false,pattern:input};
 const keys=[];let src='';
 for(const seg of input.split('/').filter(Boolean)) {
  if(seg[0]===':') {const m=seg.match(/^:([^?.]+)(\?)?(.*)$/);keys.push(m[1]);const suffix=m[3].replace(/\./g,'\\.');const part='([^/]+?)'+suffix;src+=m[2]?'(?:/'+part+')?':'/'+part;}
  else if(seg[0]==='*'){keys.push('*');src+=seg.includes('?')?'(?:/(.*))?':'/(.*)';}
  else src+='/'+seg;
 }
 return {keys,pattern:new RegExp('^'+src+(loose?'(?=$|/)':'/?$'),'i')};
}
export function inject(route,values) {
 if(values==null && /[:*]/.test(route))throw new TypeError('values required');
 return route.split('/').map(seg=>{if(seg[0]===':'){const m=seg.match(/^:([^?.]+)(\?)?(.*)$/);const v=values[m[1]];return v==null?(m[2]?'':seg):String(v)+m[3];}if(seg[0]==='*')return values['*']??'';return seg;}).filter((s,i,a)=>s!==''||i===0||i===a.length-1).join('/');
}
