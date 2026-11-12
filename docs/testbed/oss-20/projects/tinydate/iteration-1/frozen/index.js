export default function tinydate(pattern, custom={}) {
 const pad=(n,w=2)=>String(n).padStart(w,'0');
 const dict={YYYY:d=>pad(d.getFullYear(),4),YY:d=>pad(d.getFullYear()%100),MM:d=>pad(d.getMonth()+1),DD:d=>pad(d.getDate()),HH:d=>pad(d.getHours()),mm:d=>pad(d.getMinutes()),ss:d=>pad(d.getSeconds()),fff:d=>pad(d.getMilliseconds(),3),...custom};
 return (date=new Date())=>pattern.replace(/\{([^{}]+)\}/g,(_,key)=>dict[key](date));
}
