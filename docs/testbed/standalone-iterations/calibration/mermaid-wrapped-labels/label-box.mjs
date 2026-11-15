// Runs in a browser. Exact complete labels may occupy adjacent aligned SVG text siblings.
export function findLabelBox(svg,label,variants=[],loop=false){
 const norm=s=>s.replace(/\s+/g,'');
 const wanted=[label,...variants,...(loop?['loop '+label,'['+label+']','loop ['+label+']']:[])].map(norm);
 const rect=e=>{const r=e.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height};};
 const contains=(a,b)=>b.left>=a.left-1&&b.right<=a.right+1&&b.top>=a.top-1&&b.bottom<=a.bottom+1;
 function visible(e){const b=rect(e);if(!(b.width>0&&b.height>0)||!contains(rect(svg),b)||e.closest('defs'))return false;
  for(const n of [e,...e.querySelectorAll('*')]){const s=getComputedStyle(n);if(s.visibility!=='visible'||s.display==='none'||Number(s.opacity)===0||s.fill==='transparent'||s.fill==='rgba(0, 0, 0, 0)'||Number(s.fillOpacity)===0)return false;}
  for(let n=e;n&&n!==svg.parentElement;n=n.parentElement){const s=getComputedStyle(n);if(s.display==='none'||s.visibility!=='visible'||Number(s.opacity)===0)return false;
   if(s.clipPath!=='none'){const id=s.clipPath.match(/#([^"')]+)/)?.[1],clip=id&&svg.querySelector('[id="'+CSS.escape(id)+'"]');if(!clip||clip.children.length!==1||clip.firstElementChild.tagName.toLowerCase()!=='rect')return false;const r=clip.firstElementChild;const matrix=n.getScreenCTM?.();if(!matrix)return false;const x=r.x.baseVal.value,y=r.y.baseVal.value,w=r.width.baseVal.value,h=r.height.baseVal.value;const points=[[x,y],[x+w,y],[x,y+h],[x+w,y+h]].map(([x,y])=>new DOMPoint(x,y).matrixTransform(matrix));if(!contains({left:Math.min(...points.map(p=>p.x)),right:Math.max(...points.map(p=>p.x)),top:Math.min(...points.map(p=>p.y)),bottom:Math.max(...points.map(p=>p.y))},b))return false;}
  }return true;
 }
 const boxes=[];const add=nodes=>{if(!wanted.includes(norm(nodes.map(e=>e.textContent).join(' ')))||!nodes.every(visible))return;const rs=nodes.map(rect),left=Math.min(...rs.map(r=>r.left)),right=Math.max(...rs.map(r=>r.right)),top=Math.min(...rs.map(r=>r.top)),bottom=Math.max(...rs.map(r=>r.bottom));boxes.push({x:(left+right)/2,y:(top+bottom)/2,w:right-left,h:bottom-top});};
 for(const e of svg.querySelectorAll('text,tspan,p,span'))add([e]);
 for(const e of svg.querySelectorAll('text')){const group=[e];let last=e;for(let next=e.nextElementSibling;next?.tagName.toLowerCase()==='text';next=next.nextElementSibling){const a=rect(last),b=rect(next);if(b.top<a.bottom-2||b.top-a.bottom>Math.max(a.height,b.height)*1.5||!(Math.abs((a.left+a.right-b.left-b.right)/2)<2||Math.abs(a.left-b.left)<2))break;group.push(next);add(group);last=next;}}
 return boxes.sort((a,b)=>a.y-b.y)[0]||null;
}
