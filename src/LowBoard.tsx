import {useEffect,useRef,useState} from 'react';
import {board,colors,money,name} from '../shared/board.js';
import type {Game} from '../shared/game.js';
import {paintEventIcon} from './eventArtwork.js';
import {locationSvg} from './locationArt.js';

import {CORNER_SIZE,tileLayout,tokenLayout} from './boardLayout.js';
import {TokenGlyph,tokenName} from './TokenGlyph.js';

const SIZE=1200, EDGE=62, SPAN=SIZE-EDGE*2;
const pixel=(n:number)=>SIZE/2+n*SPAN;

function draw(g:Game,canvas:HTMLCanvasElement){const ctx=canvas.getContext('2d');if(!ctx)return;const c=ctx;const spaces=board(g.config.size),step=CORNER_SIZE*SPAN;
  c.clearRect(0,0,SIZE,SIZE);
  c.fillStyle='#211516';
  c.fillRect(0,0,SIZE,SIZE);
  const walnut=c.createLinearGradient(0,0,SIZE,SIZE);
  walnut.addColorStop(0,'#935e41');walnut.addColorStop(.42,'#512a20');walnut.addColorStop(.76,'#774530');walnut.addColorStop(1,'#2e1916');
  c.fillStyle=walnut;c.beginPath();c.roundRect(10,10,SIZE-20,SIZE-20,28);c.fill();
  c.strokeStyle='#ad784c';c.lineWidth=7;c.stroke();
  c.strokeStyle='#d6ae6d';c.lineWidth=6;c.strokeRect(31,31,SIZE-62,SIZE-62);
  const felt=c.createRadialGradient(600,470,40,600,600,730);felt.addColorStop(0,'#266a50');felt.addColorStop(1,'#0b342a');c.fillStyle=felt;c.fillRect(46,46,SIZE-92,SIZE-92);
  c.strokeStyle='#d4b77b';c.lineWidth=4;c.strokeRect(EDGE+step,EDGE+step,SIZE-2*(EDGE+step),SIZE-2*(EDGE+step));
  c.save();c.translate(600,600);c.rotate(-.25);c.fillStyle='#55282d';c.fillRect(-305,-104,610,208);c.strokeStyle='#d9b878';c.lineWidth=8;c.strokeRect(-305,-104,610,208);c.fillStyle='#f5e5bf';c.textAlign='center';c.font='bold 83px Georgia';c.fillText('PROPERTY',0,-8);c.fillText('NIGHTS',0,79);c.restore();
  c.textAlign='center';c.fillStyle='#ead3a1';c.font='bold 26px Georgia';c.fillText(g.config.theme.toUpperCase()+' EDITION',600,780);
  spaces.forEach((s,i)=>{const tile=tileLayout(i,g.config.size,s.kind),w=tile.width*SPAN-9,h=tile.depth*SPAN-9;c.save();c.translate(pixel(tile.x),pixel(tile.z));c.rotate(tile.angle);c.shadowColor='#07150fa0';c.shadowBlur=6;c.shadowOffsetY=3;c.fillStyle='#593522';c.beginPath();c.roundRect(-w/2-3,-h/2-3,w+6,h+6,6);c.fill();c.shadowBlur=0;c.shadowOffsetY=0;
    const ivory=c.createLinearGradient(0,-h/2,0,h/2);ivory.addColorStop(0,'#fff7e1');ivory.addColorStop(1,'#e7d3ae');
    c.fillStyle=ivory;c.beginPath();c.roundRect(-w/2,-h/2,w,h,4);c.fill();
    c.strokeStyle='#b08050';c.lineWidth=2;c.stroke();
    c.fillStyle=s.group?colors[s.group]:s.kind==='go'?'#d2a85e':s.kind==='event'?'#71a6a2':'#788588';c.fillRect(-w/2+3,-h/2+3,w-6,Math.max(10,w*.18));
    c.fillStyle='#25332f';c.font=`bold ${Math.max(7,Math.min(12,w*.13))}px Georgia`;const label=s.kind==='jail'?'JAIL':name(s,g.config.theme),parts=label.split(' ');let rows:string[]=[];let row='';for(const part of parts){const next=row?row+' '+part:part;if(c.measureText(next).width>w-8&&row){rows.push(row);row=part;}else row=next;}if(row)rows.push(row);rows=rows.slice(0,3);rows.forEach((text,j)=>c.fillText(text,0,-h*.23+j*12,w-7));
    if(s.kind==='jail'){
      c.fillStyle='#c58254';c.fillRect(-w*.31,-h*.17,w*.62,h*.41);
      c.strokeStyle='#5c3c29';c.strokeRect(-w*.31,-h*.17,w*.62,h*.41);
      for(let bar=-2;bar<=2;bar++){const x=bar*w*.1;c.beginPath();c.moveTo(x,-h*.16);c.lineTo(x,h*.12);c.stroke();}
      c.font='bold 13px Georgia';c.fillStyle='#25332f';c.fillText('JUST VISITING',0,h*.41,w-6);
    }
    else if(s.kind==='property'){const svg=new Image();svg.onload=()=>{draw(g,canvas)};const url='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(locationSvg(s.id,g.config.theme,colors[s.group||'']||'#789a90'));const cached=artCache.get(url);if(cached){c.drawImage(cached,-w*.39,-h*.012,w*.78,h*.35);}else if(!pending.has(url)){pending.add(url);svg.onload=()=>{artCache.set(url,svg);pending.delete(url);draw(g,canvas)};svg.src=url;}}
    else if(s.kind==='event'){paintEventIcon(c,s.event==='community',Math.floor(i*4/g.config.size),0,h*.21,w*.89);}
    else{c.font=`bold ${Math.max(17,w*.32)}px Georgia`;c.fillText(s.kind==='go'?'➜':s.kind==='free'?'Ⓟ':s.kind==='gotojail'?'⚑':s.kind==='rail'?'▰':s.kind==='utility'?'⚡':'$',0,h*.22);}
    if(s.price||s.kind==='incomeTax'||s.kind==='superTax'){c.font=`bold ${Math.max(8,w*.13)}px Georgia`;c.fillText(money(s.price||((s.kind==='incomeTax')?g.config.incomeTax:g.config.superTax)),0,h*.43);}
    const owner=g.players.find(p=>p.id===g.ownership[s.id]);if(owner){c.fillStyle=owner.color;c.fillRect(-w/2+3,h/2-8,w-6,5);}c.restore();});
}
const artCache=new Map<string,HTMLImageElement>(),pending=new Set<string>();
export default function LowBoard({g,onSelect,onMove}:{g:Game;onSelect:(i:number)=>void;onMove?:()=>void}){
  const ref=useRef<HTMLCanvasElement>(null),viewport=useRef<HTMLDivElement>(null),drag=useRef<{x:number;y:number;ox:number;oy:number;moved:boolean}|null>(null),[zoom,setZoom]=useState(1),[offset,setOffset]=useState({x:0,y:0}),[side,setSide]=useState(0);
  const change=(delta:number)=>setZoom(v=>Math.max(1,Math.min(3,Math.round((v+delta)*100)/100)));
  useEffect(()=>{if(ref.current)draw(g,ref.current)},[g]);
  useEffect(()=>{const el=viewport.current;if(!el)return;const measure=()=>setSide(Math.max(1,Math.floor(Math.min(el.clientWidth,el.clientHeight-40))));measure();const observer=new ResizeObserver(measure);observer.observe(el);return()=>observer.disconnect()},[]);
  const [tokenInfo,setTokenInfo]=useState('');
  const players=g.players.filter(p=>!p.bankrupt);
  const active=g.phase==='move'?g.players[g.turn]:undefined;
  return <div ref={viewport} className="low-viewport">
    <div className="low-zoom" aria-label="Board zoom controls"><button aria-label="Zoom out" disabled={zoom<=1} onClick={()=>change(-.35)}>−</button><span>{Math.round(zoom*100)}%</span><button aria-label="Zoom in" disabled={zoom>=3} onClick={()=>change(.35)}>+</button><button aria-label="Reset zoom" onClick={()=>{setZoom(1);setOffset({x:0,y:0})}}>⌖</button></div>
    <div className="low-stage" style={{width:side,height:side,transform:`translate(${offset.x}px,${offset.y}px) scale(${zoom})`}} onWheel={e=>{e.preventDefault();change(e.deltaY<0?.2:-.2)}} onPointerDown={e=>{drag.current={x:e.clientX,y:e.clientY,ox:offset.x,oy:offset.y,moved:false};if(e.target===e.currentTarget||e.target===ref.current)e.currentTarget.setPointerCapture(e.pointerId)}} onPointerMove={e=>{const d=drag.current;if(!d||zoom<=1)return;const dx=e.clientX-d.x,dy=e.clientY-d.y;if(Math.hypot(dx,dy)>5)d.moved=true;if(d.moved)setOffset({x:d.ox+dx,y:d.oy+dy})}} onPointerUp={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId)}}>
      <canvas ref={ref} width={SIZE} height={SIZE} className="low-board" aria-hidden="true"/>
      {board(g.config.size).map((s,i)=>{const {x,z,width,depth,angle}=tileLayout(i,g.config.size,s.kind);const sideways=Math.abs(Math.sin(angle))>.5;return <button type="button" key={s.id} className="low-hit" style={{left:`${pixel(x)/SIZE*100}%`,top:`${pixel(z)/SIZE*100}%`,width:`${(sideways?depth:width)*SPAN/SIZE*100}%`,height:`${(sideways?width:depth)*SPAN/SIZE*100}%`}} aria-label={`Inspect ${name(s,g.config.theme)}`} onClick={()=>{if(drag.current?.moved){drag.current=null;return}drag.current=null;onSelect(i)}}/>})}
      {players.map(player=>{
        const group=players.filter(other=>other.position===player.position&&Boolean(other.jail)===Boolean(player.jail));
        const slot=group.indexOf(player),{x,z}=tokenLayout(player.position,g.config.size,Boolean(player.jail),slot);
        const spread=group.length>1?(slot%3-1)*9:0;
        const label=player.name+' · '+tokenName(player.token)+' · '+name(board(g.config.size)[player.position],g.config.theme);
        const highlighted=player.id===active?.id,selected=player.id===tokenInfo;
        return <button key={player.id} type="button"
          className={['low-token',highlighted?'can-move':'',group.length>3?'crowded':'',selected?'token-picked':''].filter(Boolean).join(' ')}
          style={{left:`calc(${pixel(x)/SIZE*100}% + ${spread}px)`,top:`${pixel(z)/SIZE*100}%`,color:player.color}}
          title={label} aria-label={highlighted&&onMove?'Move highlighted token · '+label:label}
          onClick={()=>{
            const dragged=drag.current?.moved;drag.current=null;
            if(dragged)return;
            if(highlighted&&onMove){onMove();setTokenInfo('')}else setTokenInfo(current=>current===player.id?'':player.id);
          }}>
          <TokenGlyph type={player.token}/>
          {selected&&<span className="board-token-name">{player.name}</span>}
        </button>;
      })}
    </div>
  </div>;
}
