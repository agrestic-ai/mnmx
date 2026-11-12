const pad=(n,width=2)=>String(n).padStart(width,'0');
const builtins={YYYY:d=>pad(d.getFullYear(),4),YY:d=>pad(d.getFullYear()%100),MM:d=>pad(d.getMonth()+1),DD:d=>pad(d.getDate()),HH:d=>pad(d.getHours()),mm:d=>pad(d.getMinutes()),ss:d=>pad(d.getSeconds()),fff:d=>pad(d.getMilliseconds(),3)};
export default function tinydate(pattern, customDictionary={}) { const dict={...builtins,...customDictionary}; return (date=new Date())=>pattern.replace(/{([^{}]+)}/g,(_,key)=>dict[key](date)); }
