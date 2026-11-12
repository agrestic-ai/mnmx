export default function rosetta(initial={}) {
 let current=''; const tables=initial;
 const lookup=(obj,path)=>{for(const k of Array.isArray(path)?path:String(path).split('.')) {if(obj==null)return undefined;obj=obj[k];}return obj;};
 return {locale(lang){if(lang)current=lang;return current;},set(lang,table){tables[lang]=Object.assign(tables[lang]||{},table);},table(lang){return tables[lang];},t(key,params,lang){const v=lookup(tables[lang||current],key);if(v===undefined)return '';if(typeof v==='function')return v(params);if(typeof v!=='string')return v;return v.replace(/\{\{([^\n\r]*?)\}\}/g,(_,p)=>{const x=lookup(params,p.trim());return x==null?'':String(x)});}};
}
