(() => {
const esc = s => String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const text = (x,y,s,extra='') => `<text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="middle" ${extra}>${esc(s)}</text>`;
const metrics = window.document?.createElement('canvas').getContext('2d');
if (metrics) metrics.font = '14px Arial, sans-serif';
const textWidth = label => metrics?.measureText(label).width ?? Array.from(label).length * 16;
const overlaps = (a, b) =>
  Math.abs(a.x - b.x) * 2 < a.w + b.w && Math.abs(a.y - b.y) * 2 < a.h + b.h;

function placeEdgeLabel(x, y, label, nodes, placed, width, height) {
  const w = textWidth(label) + 12;
  const h = 24;
  const blocked = [...nodes, ...placed];
  // The visible SVG has the same font stack as the measurement canvas. Start
  // next to the arrow midpoint and use the closest free side of an obstacle
  // when the midpoint falls behind a node.
  const xs = [x, ...blocked.flatMap(box => [box.x - (box.w + w) / 2 - 4, box.x + (box.w + w) / 2 + 4])];
  const ys = [y, ...blocked.flatMap(box => [box.y - (box.h + h) / 2 - 4, box.y + (box.h + h) / 2 + 4])];
  const inside = box => box.x - w / 2 >= 0 && box.x + w / 2 <= width &&
    box.y - h / 2 >= 0 && box.y + h / 2 <= height;
  const available = box => inside(box) && !blocked.some(obstacle => overlaps(box, obstacle));
  const anchor = { x, y, w, h };
  if (available(anchor)) return anchor;
  const distance = box => (box.x - x) ** 2 + (box.y - y) ** 2;
  const candidates = [
    ...ys.map(next => ({ x, y: next, w, h })),
    ...xs.map(next => ({ x: next, y, w, h })),
  ];
  return candidates.filter(available).sort((a, b) => distance(a) - distance(b))[0] ?? anchor;
}

const wrap = (s,n=24) => { let out=[], line=''; for (let word of String(s).split(/\s+/)) { let chars=Array.from(word); if (line && Array.from(line).length+chars.length+1>n) {out.push(line);line='';} while(chars.length>n){if(line){out.push(line);line=''} out.push(chars.slice(0,n).join(''));chars=chars.slice(n)} line+=(line?' ':'')+chars.join(''); } if(line||!out.length) out.push(line); return out; };
const multiline = (x,y,lines) => lines.map((s,i)=>text(x,y+(i-(lines.length-1)/2)*18,s)).join('');
const svg = (id,w,h,body) => `<svg xmlns="http://www.w3.org/2000/svg" id="${esc(id)}" width="${Math.ceil(w)}" height="${Math.ceil(h)}" viewBox="0 0 ${Math.ceil(w)} ${Math.ceil(h)}"><defs><marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" fill="#333"/></marker></defs><g font-family="Arial, sans-serif" font-size="14" fill="#222" stroke-linejoin="round">${body}</g></svg>`;
function flow(id,source) {
 let lines=source.replace(/\r/g,'').split('\n'), head=lines.shift().trim().match(/^(?:flowchart|graph)\s+(LR|RL|TB|BT)\s*$/i); if(!head) throw Error('Invalid flowchart'); let dir=head[1].toUpperCase(), nodes=new Map(), edges=[], groups=[], current=null;
 function node(name,label,shape){if(!nodes.has(name))nodes.set(name,{id:name,label:name,shape:'rect',group:current}); let n=nodes.get(name); if(label!==undefined){n.label=label;n.shape=shape} if(current&&!n.group)n.group=current; return n;}
 function parseLine(line) {
  let i=0; const ws=()=>{while(/\s/.test(line[i]||'')&&i<line.length)i++};
  function atom(){ws(); let m=line.slice(i).match(/^[A-Za-z0-9_-]+/); if(!m)throw Error('Expected node'); i+=m[0].length; let name=m[0], label,shape='rect'; ws(); if(line[i]==='['||line[i]==='{'){let open=line[i++],close=open==='['?']':'}';shape=open==='{'?'diamond':'rect';ws(); if(line[i]==='"'){i++;let start=i;while(i<line.length&&line[i]!=='"')i++;if(i>=line.length)throw Error('Unclosed quote');label=line.slice(start,i++);ws();if(line[i]!==close)throw Error('Unclosed bracket');i++;}else{let start=i;while(i<line.length&&line[i]!==close){if('[]{}'.includes(line[i]))throw Error('Invalid bracket');i++}if(i>=line.length)throw Error('Unclosed bracket');label=line.slice(start,i++).trim();}} node(name,label,shape);return name;}
  let from=atom(); ws(); while(i<line.length){if(line.slice(i,i+3)!=='-->')throw Error('Invalid edge');i+=3;ws();let label='';if(line[i]==='|'){let end=line.indexOf('|',++i);if(end<0)throw Error('Invalid edge label');label=line.slice(i,end);i=end+1}let to=atom();edges.push({from,to,label});from=to;ws();}
 }
 for(let raw of lines){let line=raw.trim();if(!line||line.startsWith('%%'))continue; if(/^subgraph\b/i.test(line)){let title=line.replace(/^subgraph\s*/i,'').trim(); current={title,nodes:[]};groups.push(current);continue} if(/^end\s*$/i.test(line)){current=null;continue} for(const part of line.split(/;(?=(?:[^"]*"[^"]*")*[^"]*$)/))if(part.trim())parseLine(part.trim());}
 let arr=[...nodes.values()]; if(!arr.length) throw Error('Empty graph'); let indeg=new Map(arr.map(n=>[n.id,0])), rank=new Map(arr.map(n=>[n.id,0])); for(let e of edges) indeg.set(e.to,indeg.get(e.to)+1); let q=arr.filter(n=>indeg.get(n.id)===0).map(n=>n.id); for(let j=0;j<q.length;j++){let a=q[j];for(let e of edges.filter(e=>e.from===a)){rank.set(e.to,Math.max(rank.get(e.to),rank.get(a)+1)); indeg.set(e.to,indeg.get(e.to)-1);if(!indeg.get(e.to))q.push(e.to)}}
 let horizontal=dir==='LR'||dir==='RL', ranks=[];for(let n of arr){n.lines=wrap(n.label,24);n.w=Math.max(100,Math.max(...n.lines.map(l=>Math.max(l.length*8,textWidth(l))))+32);n.h=Math.max(56,n.lines.length*18+26);if(n.shape==='diamond'){n.w*=1.4;n.h*=1.6} let k=rank.get(n.id);(ranks[k]??=[]).push(n)}
 let maxW=Math.max(...arr.map(n=>n.w)),maxH=Math.max(...arr.map(n=>n.h)), maxCount=Math.max(...ranks.filter(Boolean).map(r=>r.length)), sx=maxW+100,sy=maxH+90, margin=100; let width=horizontal?margin*2+(ranks.length-1)*sx+maxW:margin*2+(maxCount-1)*sx+maxW;let height=horizontal?margin*2+(maxCount-1)*sy+maxH:margin*2+(ranks.length-1)*sy+maxH;
 ranks.forEach((r,k)=>{if(!r)return;r.forEach((n,j)=>{let a=k,b=j-(r.length-1)/2+(maxCount-1)/2;if(dir==='RL'||dir==='BT')a=ranks.length-1-k;n.x=margin+maxW/2+(horizontal?a:b)*sx;n.y=margin+maxH/2+(horizontal?b:a)*sy;})});
 let body='';for(let g of groups){let ns=arr.filter(n=>n.group===g);if(!ns.length)continue;let x=Math.min(...ns.map(n=>n.x-n.w/2))-25,y=Math.min(...ns.map(n=>n.y-n.h/2))-45,xx=Math.max(...ns.map(n=>n.x+n.w/2))+25,yy=Math.max(...ns.map(n=>n.y+n.h/2))+25;body+=`<rect x="${x}" y="${y}" width="${xx-x}" height="${yy-y}" fill="#fafafa" stroke="#aaa"/>`+text((x+xx)/2,y+18,g.title)}
 const labels=[];
 for(let e of edges){let a=nodes.get(e.from),b=nodes.get(e.to), dx=b.x-a.x,dy=b.y-a.y, t=Math.min((a.w/2)/Math.max(Math.abs(dx),.001),(a.h/2)/Math.max(Math.abs(dy),.001)), u=Math.min((b.w/2)/Math.max(Math.abs(dx),.001),(b.h/2)/Math.max(Math.abs(dy),.001));let x1=a.x+dx*t,y1=a.y+dy*t,x2=b.x-dx*u,y2=b.y-dy*u;body+=`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#333" stroke-width="1.5" marker-end="url(#arrow)"/>`;if(e.label)labels.push({label:e.label,...placeEdgeLabel((x1+x2)/2,(y1+y2)/2-10,e.label,arr,labels,width,height)});}
 for(let n of arr){if(n.shape==='diamond')body+=`<polygon points="${n.x},${n.y-n.h/2} ${n.x+n.w/2},${n.y} ${n.x},${n.y+n.h/2} ${n.x-n.w/2},${n.y}" fill="#f1f3ff" stroke="#555"/>`;else body+=`<rect x="${n.x-n.w/2}" y="${n.y-n.h/2}" width="${n.w}" height="${n.h}" rx="4" fill="#f1f3ff" stroke="#555"/>`;body+=multiline(n.x,n.y,n.lines)}
 for(const label of labels) body+=text(label.x,label.y,label.label,'paint-order="stroke" stroke="white" stroke-width="4"');
 return svg(id,width,height,body);
}
function sequence(id,source){let lines=source.replace(/\r/g,'').split('\n');if(!/^sequenceDiagram\s*$/i.test(lines.shift().trim()))throw Error('Invalid sequence');let people=new Map(),events=[],stack=[];function person(name,alias){name=name.trim();if(!people.has(name))people.set(name,{name,alias:alias||name});else if(alias)people.get(name).alias=alias;}
 for(let raw of lines){let l=raw.trim(),m;if(!l||l.startsWith('%%'))continue;if(m=l.match(/^participant\s+(\S+)(?:\s+as\s+(.+))?$/i)){person(m[1],m[2]);continue}if(m=l.match(/^Note\s+(right of|over)\s+([^:]+):\s*(.*)$/i)){let names=m[2].split(',').map(x=>x.trim());names.forEach(n=>person(n));events.push({type:'note',side:m[1].toLowerCase(),names,label:m[3]});continue}if(m=l.match(/^loop\s+(.+)$/i)){let e={type:'loop',label:m[1]};e.lines=wrap(e.label,45);events.push(e);stack.push(e);continue}if(/^end$/i.test(l)){if(!stack.length)throw Error('Unexpected end');let e={type:'end',start:stack.pop()};events.push(e);continue}if(m=l.match(/^([^\s:]+)\s*(-->>|->>)\s*([^\s:]+)\s*:\s*(.*)$/)){person(m[1]);person(m[3]);events.push({type:'message',from:m[1],to:m[3],dash:m[2]==='-->>',label:m[4]});continue}throw Error('Invalid sequence line') }if(stack.length)throw Error('Unclosed loop');let arr=[...people.values()];if(!arr.length)throw Error('No participants');let gap=260, margin=180;arr.forEach((p,i)=>p.x=margin+i*gap);let width=margin*2+(arr.length-1)*gap+220, y=100;for(let e of events){e.y=y;if(e.type==='message')y+=e.from===e.to?90:65;else if(e.type==='note'){e.lines=wrap(e.label,30);e.h=Math.max(50,e.lines.length*18+24);y+=e.h+20}else if(e.type==='loop')y+=Math.max(45,e.lines.length*18+20);else y+=20}let height=y+65,body='';for(let e of events.filter(e=>e.type==='end')){let start=e.start;body+=`<rect x="35" y="${start.y-20}" width="${width-70}" height="${e.y-start.y+25}" fill="#f9f9f9" stroke="#888"/>`+multiline(width/2,start.y+(start.lines.length-1)*9,start.lines)}
 for(let p of arr){body+=`<line x1="${p.x}" y1="70" x2="${p.x}" y2="${height-30}" stroke="#999" stroke-dasharray="5 4"/><rect x="${p.x-65}" y="20" width="130" height="50" fill="#f1f3ff" stroke="#555"/>`+multiline(p.x,45,wrap(p.alias,16))}
 for(let e of events){if(e.type==='message'){let a=people.get(e.from).x,b=people.get(e.to).x; if(a===b){body+=`<path d="M ${a} ${e.y} h 70 v 35 h -70" fill="none" stroke="#333" ${e.dash?'stroke-dasharray="6 4"':''} marker-end="url(#arrow)"/>`+text(a+75,e.y-12,e.label)}else{body+=`<line x1="${a}" y1="${e.y}" x2="${b}" y2="${e.y}" stroke="#333" ${e.dash?'stroke-dasharray="6 4"':''} marker-end="url(#arrow)"/>`+text((a+b)/2,e.y-13,e.label)}}else if(e.type==='note'){let a=people.get(e.names[0]).x,b=people.get(e.names[e.names.length-1]).x, w=Math.max(150,...e.lines.map(l=>l.length*8+24)),x=e.side==='right of'?a+20:(a+b)/2-w/2;body+=`<rect x="${x}" y="${e.y}" width="${w}" height="${e.h}" fill="#fff8cf" stroke="#aa9b55"/>`+multiline(x+w/2,e.y+e.h/2,e.lines)}}return svg(id,width,height,body)}
 window.mermaid={initialize(){},async render(id,source){source=String(source).trim();if(/^(flowchart|graph)\b/i.test(source))return {svg:flow(id,source)};if(/^sequenceDiagram\b/i.test(source))return {svg:sequence(id,source)};throw Error('Unknown diagram type')}};
})();
