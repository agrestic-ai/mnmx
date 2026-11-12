export default function mri(args=[],options={}) {
 const aliases=options.alias||{}, groups={};
 for(const [k,v] of Object.entries(aliases)){const g=[k,...(Array.isArray(v)?v:[v])]; for(const x of g)groups[x]=g;}
 const list=x=>x==null?[]:Array.isArray(x)?x:[x]; const types={};
 for(const k of list(options.string))for(const x of groups[k]||[k])types[x]='string';
 for(const k of list(options.boolean))for(const x of groups[k]||[k])types[x]='boolean';
 for(const [k,v] of Object.entries(options.default||{}))if(typeof v==='string'||typeof v==='boolean')for(const x of groups[k]||[k])types[x]=typeof v;
 const known=new Set([...Object.keys(groups),...Object.keys(types),...Object.keys(options.default||{})]);
 const out={_:[]};
 function put(k,v) {const g=groups[k]||[k];const first=g.find(x=>Object.hasOwn(out,x));let value=first===undefined?v:Array.isArray(out[first])?[...out[first],v]:[out[first],v];for(const x of g)out[x]=value;}
 const convert=(s,type)=>type==='string'?String(s):type==='boolean'?(s==='false'?false:s==='true'?true:!!s):typeof s==='string'&&s!==''&&Number.isFinite(Number(s))?Number(s):s;
 for(let i=0;i<args.length;i++) {const arg=args[i]; if(arg==='--'){out._.push(...args.slice(i+1));break;} if(arg==='-'||!arg.startsWith('-')){out._.push(arg);continue;}
  let token=arg.replace(/^-+/,''), eq=token.indexOf('='), assigned=eq>=0?token.slice(eq+1):undefined;if(eq>=0)token=token.slice(0,eq);
  let neg=arg.startsWith('--')&&token.startsWith('no-');if(neg)token=token.slice(3);
  const keys=arg.startsWith('--')?[token]:token.split('');
  for(let j=0;j<keys.length;j++){const k=keys[j];if(options.unknown&&!known.has(k))return options.unknown((arg.startsWith('--')?'--':'-')+(neg?'no-':'')+k);
   const type=types[k]; let v;
   if(neg)v=false;else if(j<keys.length-1)v=true;else if(assigned!==undefined)v=assigned;else if(i+1<args.length&&!args[i+1].startsWith('-')){v=args[++i];if(type==='boolean'&&v!=='true'&&v!=='false'){out._.push(v);v=true;}}else v=type==='string'?'':true;
   put(k,convert(v,type));
  }
 }
 for(const [k,v] of Object.entries(options.default||{})){const g=groups[k]||[k];if(!g.some(x=>Object.hasOwn(out,x)))for(const x of g)out[x]=v;}
 return out;
}
