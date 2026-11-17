import {useEffect,useRef,useState} from 'react';
import {board,colors,money,name,type Space} from '../shared/board.js';
import type {Game} from '../shared/game.js';
import {locationSvg} from './locationArt.js';

const SIZE=1200, EDGE=62;
function location(i:number,count:number){const side=count/4,n=i%side,k=Math.floor(i/side),step=(SIZE-EDGE*2)/side,at=EDGE+(n+.5)*step;return k===0?[SIZE-at,SIZE-EDGE-step/2,0]:k===1?[EDGE+step/2,SIZE-at,1]:k===2?[at,EDGE+step/2,2]:[SIZE-EDGE-step/2,at,3] as const;}
function draw(g:Game,canvas:HTMLCanvasElement){const ctx=canvas.getContext('2d');if(!ctx)return;const c=ctx;const spaces=board(g.config.size),side=g.config.size/4,step=(SIZE-EDGE*2)/side,w=step-2;
  c.clearRect(0,0,SIZE,SIZE);c.fillStyle='#211516';c.fillRect(0,0,SIZE,SIZE);c.fillStyle='#68402b';c.fillRect(14,14,SIZE-28,SIZE-28);c.strokeStyle='#d6ae6d';c.lineWidth=9;c.strokeRect(28,28,SIZE-56,SIZE-56);
  const felt=c.createRadialGradient(600,470,40,600,600,730);felt.addColorStop(0,'#266a50');felt.addColorStop(1,'#0b342a');c.fillStyle=felt;c.fillRect(46,46,SIZE-92,SIZE-92);
  c.strokeStyle='#d4b77b';c.lineWidth=4;c.strokeRect(EDGE+step,EDGE+step,SIZE-2*(EDGE+step),SIZE-2*(EDGE+step));
  c.save();c.translate(600,600);c.rotate(-.25);c.fillStyle='#55282d';c.fillRect(-305,-104,610,208);c.strokeStyle='#d9b878';c.lineWidth=8;c.strokeRect(-305,-104,610,208);c.fillStyle='#f5e5bf';c.textAlign='center';c.font='bold 83px Georgia';c.fillText('PROPERTY',0,-8);c.fillText('NIGHTS',0,79);c.restore();
  c.textAlign='center';c.fillStyle='#ead3a1';c.font='bold 26px Georgia';c.fillText(g.config.theme.toUpperCase()+' EDITION',600,780);
  spaces.forEach((s,i)=>{const [x,y,k]=location(i,g.config.size);c.save();c.translate(x,y);c.rotate(k*Math.PI/2);c.shadowColor='#07150f88';c.shadowBlur=7;c.shadowOffsetY=4;c.fillStyle='#d8bd8c';c.fillRect(-w/2-2,-w/2-2,w+4,w+4);c.shadowBlur=0;c.shadowOffsetY=0;c.fillStyle='#fbf0d8';c.fillRect(-w/2,-w/2,w,w);c.strokeStyle='#27332d';c.lineWidth=2;c.strokeRect(-w/2,-w/2,w,w);
    c.fillStyle=s.group?colors[s.group]:s.kind==='go'?'#d2a85e':s.kind==='event'?'#71a6a2':'#788588';c.fillRect(-w/2+3,-w/2+3,w-6,Math.max(10,w*.18));
    c.fillStyle='#25332f';c.font=`bold ${Math.max(7,Math.min(12,w*.13))}px Georgia`;const label=name(s,g.config.theme),parts=label.split(' ');let rows:string[]=[];let row='';for(const part of parts){const next=row?row+' '+part:part;if(c.measureText(next).width>w-8&&row){rows.push(row);row=part;}else row=next;}if(row)rows.push(row);rows=rows.slice(0,3);rows.forEach((text,j)=>c.fillText(text,0,-w*.16+j*12,w-7));
    if(s.kind==='property'){const svg=new Image();svg.onload=()=>{draw(g,canvas)};const url='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(locationSvg(s.id,g.config.theme,colors[s.group||'']||'#789a90'));const cached=artCache.get(url);if(cached){c.drawImage(cached,-w*.35,0,w*.7,w*.37);}else if(!pending.has(url)){pending.add(url);svg.onload=()=>{artCache.set(url,svg);pending.delete(url);draw(g,canvas)};svg.src=url;}}
    else{c.font=`bold ${Math.max(17,w*.32)}px Georgia`;c.fillText(s.kind==='go'?'➜':s.kind==='jail'?'▥':s.kind==='free'?'Ⓟ':s.kind==='gotojail'?'⚑':s.kind==='event'?'?':s.kind==='rail'?'▰':s.kind==='utility'?'⚡':'$',0,w*.23);}
    if(s.price||s.kind==='incomeTax'||s.kind==='superTax'){c.font=`bold ${Math.max(8,w*.13)}px Georgia`;c.fillText(money(s.price||((s.kind==='incomeTax')?g.config.incomeTax:g.config.superTax)),0,w*.43);}
    const owner=g.players.find(p=>p.id===g.ownership[s.id]);if(owner){c.fillStyle=owner.color;c.fillRect(-w/2+3,w/2-8,w-6,5);}c.restore();});
  g.players.filter(p=>!p.bankrupt).forEach((p,i)=>{const [x,y]=location(p.position,g.config.size);c.beginPath();c.arc(x-10+i*7,y+10+i*5,Math.max(7,w*.12),0,Math.PI*2);c.fillStyle=p.color;c.fill();c.strokeStyle='#fff4d6';c.lineWidth=3;c.stroke();});
}
const artCache=new Map<string,HTMLImageElement>(),pending=new Set<string>();
export default function LowBoard({g,onSelect}:{g:Game;onSelect:(i:number)=>void}){
  const ref=useRef<HTMLCanvasElement>(null),viewport=useRef<HTMLDivElement>(null),drag=useRef<{x:number;y:number;ox:number;oy:number;moved:boolean}|null>(null),[zoom,setZoom]=useState(1),[offset,setOffset]=useState({x:0,y:0}),[side,setSide]=useState(0);
  const change=(delta:number)=>setZoom(v=>Math.max(1,Math.min(3,Math.round((v+delta)*100)/100)));
  useEffect(()=>{if(ref.current)draw(g,ref.current)},[g]);
  useEffect(()=>{const el=viewport.current;if(!el)return;const measure=()=>setSide(Math.max(1,Math.floor(Math.min(el.clientWidth,el.clientHeight-40))));measure();const observer=new ResizeObserver(measure);observer.observe(el);return()=>observer.disconnect()},[]);
  const hitSize=(SIZE-EDGE*2)/(g.config.size/4)/SIZE*100;
  return <div ref={viewport} className="low-viewport">
    <div className="low-zoom" aria-label="Board zoom controls"><button aria-label="Zoom out" disabled={zoom<=1} onClick={()=>change(-.35)}>−</button><span>{Math.round(zoom*100)}%</span><button aria-label="Zoom in" disabled={zoom>=3} onClick={()=>change(.35)}>+</button><button aria-label="Reset zoom" onClick={()=>{setZoom(1);setOffset({x:0,y:0})}}>⌖</button></div>
    <div className="low-stage" style={{width:side,height:side,transform:`translate(${offset.x}px,${offset.y}px) scale(${zoom})`}} onWheel={e=>{e.preventDefault();change(e.deltaY<0?.2:-.2)}} onPointerDown={e=>{drag.current={x:e.clientX,y:e.clientY,ox:offset.x,oy:offset.y,moved:false};if(e.target===e.currentTarget||e.target===ref.current)e.currentTarget.setPointerCapture(e.pointerId)}} onPointerMove={e=>{const d=drag.current;if(!d||zoom<=1)return;const dx=e.clientX-d.x,dy=e.clientY-d.y;if(Math.hypot(dx,dy)>5)d.moved=true;if(d.moved)setOffset({x:d.ox+dx,y:d.oy+dy})}} onPointerUp={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId)}}>
      <canvas ref={ref} width={SIZE} height={SIZE} className="low-board" aria-hidden="true"/>
      {board(g.config.size).map((s,i)=>{const [x,y]=location(i,g.config.size);return <button type="button" key={s.id} className="low-hit" style={{left:`${x/SIZE*100}%`,top:`${y/SIZE*100}%`,width:`${hitSize}%`,height:`${hitSize}%`}} aria-label={`Inspect ${name(s,g.config.theme)}`} onClick={()=>{if(drag.current?.moved){drag.current=null;return}drag.current=null;onSelect(i)}}/>})}
    </div>
  </div>;
}
