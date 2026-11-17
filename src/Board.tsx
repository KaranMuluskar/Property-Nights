import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, RoundedBox, ContactShadows, Text } from '@react-three/drei';
import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { CanvasTexture, SRGBColorSpace, Vector3 } from 'three';
import { board, colors, money, name, type Space, type Theme } from '../shared/board.js';
import type { Game, Player } from '../shared/game.js';
import PropertyEmblem from './PropertyEmblem.js';
import { tileLayout, tokenLayout } from './boardLayout.js';

import {TableFrame,walnutGrain} from './BoardMaterials.js';
import PremiumDie from './PremiumDie.js';

const BOARD_SPAN = 10.7;

const textureCache=new Map<string,CanvasTexture>();
function tileTexture(s:Space,theme:Theme,taxAmount=0){const key=s.id+theme+(s.group||'')+taxAmount;const cached=textureCache.get(key);if(cached)return cached;
  const canvas=document.createElement('canvas');canvas.width=384;canvas.height=384;const c=canvas.getContext('2d')!;c.scale(.75,.75);
  const ivory=c.createLinearGradient(0,0,500,512);
  ivory.addColorStop(0,'#fffae9');ivory.addColorStop(.68,'#f1e3c7');ivory.addColorStop(1,'#dfc9a5');
  c.fillStyle=ivory;c.fillRect(0,0,512,512);
  c.strokeStyle='#543b2d';c.lineWidth=14;c.strokeRect(7,7,498,498);
  c.strokeStyle='#b78e50';c.lineWidth=3;c.strokeRect(18,18,476,476);
  const band=s.group?colors[s.group]:s.kind==='go'?'#c7a35f':s.kind==='event'?'#75a8a5':'#677d82';
  c.fillStyle=band;c.fillRect(13,13,486,89);c.fillStyle='#25393a';c.fillRect(13,101,486,7);
  const label=s.kind==='jail'?'JAIL':name(s,theme);const words=label.split(' ');const lines:string[]=[];let line='';c.font='700 44px Georgia';for(const word of words){const test=line?line+' '+word:word;if(c.measureText(test).width>430&&line){lines.push(line);line=word;}else line=test;}if(line)lines.push(line);
  const fontSize=lines.length>2?36:lines.length===2?42:48;c.font=`700 ${fontSize}px Georgia`;c.textAlign='center';c.fillStyle='#22383b';const start=lines.length===1?183:lines.length===2?161:134;lines.forEach((v,i)=>c.fillText(v,256,start+i*(fontSize+5),440));
  c.strokeStyle='#d7cdb5';c.lineWidth=3;c.beginPath();c.moveTo(90,244);c.lineTo(422,244);c.stroke();
  if(s.kind==='jail'){
    c.fillStyle='#c58254';c.fillRect(99,205,314,197);
    c.strokeStyle='#604430';c.lineWidth=6;c.strokeRect(99,205,314,197);
    c.fillStyle='#22383b';c.font='700 37px Georgia';c.fillText('JUST VISITING',256,469);
  }
  if(s.price||taxAmount){c.fillStyle='#f7efd9';c.fillRect(150,462,212,41);c.strokeStyle='#29383a';c.lineWidth=3;c.strokeRect(150,462,212,41);c.fillStyle='#22383b';c.font='700 29px Georgia';c.fillText(money(s.price||taxAmount),256,493);}
  const t=new CanvasTexture(canvas);t.colorSpace=SRGBColorSpace;t.anisotropy=4;textureCache.set(key,t);
  return t;
}
function centerTexture(theme:Theme){
  const key='center-'+theme,cached=textureCache.get(key);if(cached)return cached;
  const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=1024;const c=canvas.getContext('2d')!;
  c.fillStyle='#123e31';c.fillRect(0,0,1024,1024);
  const glow=c.createRadialGradient(512,380,80,512,512,720);glow.addColorStop(0,'#2e7357');glow.addColorStop(.6,'#1a5039');glow.addColorStop(1,'#082a20');c.fillStyle=glow;c.fillRect(0,0,1024,1024);
  const grain=c.getImageData(0,0,1024,1024);
  let seed=41;
  for(let i=0;i<grain.data.length;i+=4){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const fiber=(seed>>>28)-8;
    for(let channel=0;channel<3;channel++)grain.data[i+channel]+=fiber;
  }
  c.putImageData(grain,0,0);
  // Deterministic woven marks keep the felt crisp without a downloaded texture.
  c.strokeStyle='#b6c7980d';c.lineWidth=1;
  for(let i=0;i<1024;i+=7){c.beginPath();c.moveTo(i,0);c.lineTo(i+48,1024);c.stroke();c.beginPath();c.moveTo(0,i);c.lineTo(1024,i+48);c.stroke();}
  c.strokeStyle='#cda963';c.lineWidth=9;c.strokeRect(35,35,954,954);c.strokeStyle='#b9955655';c.lineWidth=2;c.strokeRect(56,56,912,912);
  c.fillStyle='#51282b';c.fillRect(143,371,738,282);c.strokeStyle='#d5af69';c.lineWidth=10;c.strokeRect(155,383,714,258);
  c.fillStyle='#f7e5bb';c.textAlign='center';c.shadowColor='#0a231b';c.shadowBlur=14;c.shadowOffsetY=5;c.font='700 108px Georgia';c.fillText('PROPERTY',512,490);c.fillText('NIGHTS',512,596);c.shadowBlur=0;c.shadowOffsetY=0;
  c.fillStyle='#e1c990';c.font='700 33px Georgia';c.fillText(theme==='thane'?'THANE EDITION':'LONDON EDITION',512,716);
  c.font='23px Georgia';c.fillText('A CITY · A TABLE · A STORY',512,766);
  for(const [x,y,symbol] of [[161,165,'?'],[864,165,'◆'],[161,862,'◆'],[864,862,'?']] as const){
    c.save();c.translate(x,y);c.rotate(x<500?-.18:.18);c.fillStyle='#f9edcf';c.fillRect(-59,-75,118,150);c.strokeStyle='#426b5d';c.lineWidth=7;c.strokeRect(-59,-75,118,150);c.fillStyle='#426b5d';c.font='700 92px Georgia';c.fillText(symbol,0,29);c.restore();
  }
  const t=new CanvasTexture(canvas);t.colorSpace=SRGBColorSpace;textureCache.set(key,t);return t;
}
function point(index:number,size:number){
  const {x,z}=tileLayout(index,size);
  return [x*BOARD_SPAN,z*BOARD_SPAN];
}
function Building({hotel,x}:{hotel:boolean;x:number}){const ref=useRef<any>(null);useFrame((_,delta)=>{if(ref.current){const n=Math.min(1,ref.current.scale.x+delta*4);ref.current.scale.setScalar(n);}});return <group ref={ref} position={[x,.23,.3]} scale={.01}><mesh castShadow position={[0,hotel?.14:.08,0]}><boxGeometry args={[hotel?.21:.13,hotel?.28:.16,hotel?.16:.12]}/><meshStandardMaterial color={hotel?'#bd6f59':'#63a184'} roughness={.55}/></mesh><mesh castShadow position={[0,hotel?.3:.18,0]} rotation={[0,Math.PI/4,0]}><coneGeometry args={[hotel?.17:.1,.13,4]}/><meshStandardMaterial color="#d9bd84"/></mesh></group>}
function CornerScene({kind}:{kind:Space['kind']}){return <group position={[0,.105,kind==='jail'?-.10:.18]} scale={1.25}>
  {kind==='go'&&<><mesh position={[0,.02,0]} rotation={[-Math.PI/2,0,0]}><planeGeometry args={[.48,.31]}/><meshStandardMaterial color="#164e4c"/></mesh><mesh position={[-.07,.055,0]}><boxGeometry args={[.23,.05,.09]}/><meshStandardMaterial color="#e4bf70" metalness={.35}/></mesh><mesh position={[.13,.055,0]} rotation={[0,0,-Math.PI/2]}><coneGeometry args={[.12,.21,3]}/><meshStandardMaterial color="#e4bf70" metalness={.35}/></mesh></>}
  {kind==='free'&&<><mesh position={[0,.02,0]}><boxGeometry args={[.51,.04,.37]}/><meshStandardMaterial color="#354949"/></mesh>{[-.16,0,.16].map(x=><mesh key={x} position={[x,.046,0]}><boxGeometry args={[.012,.006,.28]}/><meshStandardMaterial color="#f2e6bf"/></mesh>)}<mesh position={[-.08,.095,0]}><boxGeometry args={[.11,.065,.19]}/><meshStandardMaterial color="#d6a76d"/></mesh><mesh position={[-.08,.15,-.015]}><boxGeometry args={[.095,.05,.1]}/><meshStandardMaterial color="#f0d2a0"/></mesh><mesh position={[.22,.14,-.15]}><boxGeometry args={[.04,.22,.04]}/><meshStandardMaterial color="#d8b46f"/></mesh><mesh position={[.22,.25,-.15]}><boxGeometry args={[.15,.11,.025]}/><meshStandardMaterial color="#d8b46f"/></mesh></>}
  {kind==='jail'&&<><mesh position={[0,.025,0]}><boxGeometry args={[.45,.05,.34]}/><meshStandardMaterial color="#526569"/></mesh>{[-.19,-.095,0,.095,.19].map(x=><mesh key={x} position={[x,.18,.12]}><cylinderGeometry args={[.012,.012,.31,6]}/><meshStandardMaterial color="#263c42" metalness={.45}/></mesh>)}<mesh position={[0,.34,.12]}><boxGeometry args={[.45,.035,.05]}/><meshStandardMaterial color="#253c41"/></mesh></>}
  {kind==='gotojail'&&<><mesh position={[0,.025,0]}><boxGeometry args={[.5,.04,.32]}/><meshStandardMaterial color="#ded0a8"/></mesh>{[-.18,.18].map(x=><mesh key={x} position={[x,.14,.05]}><boxGeometry args={[.035,.25,.035]}/><meshStandardMaterial color="#3b4b50"/></mesh>)}<mesh position={[0,.24,.05]} rotation={[0,0,-.08]}><boxGeometry args={[.46,.09,.04]}/><meshStandardMaterial color="#b65c54"/></mesh><mesh position={[0,.32,-.07]}><coneGeometry args={[.07,.15,5]}/><meshStandardMaterial color="#da985c"/></mesh>{[-.18,.18].map(x=><group key={x} position={[x,.08,-.13]}><mesh position={[0,.11,0]}><cylinderGeometry args={[.04,.055,.16,7]}/><meshStandardMaterial color="#35618a"/></mesh><mesh position={[0,.22,0]}><sphereGeometry args={[.055,8,6]}/><meshStandardMaterial color="#d9b98b"/></mesh><mesh position={[0,.28,0]}><coneGeometry args={[.065,.06,6]}/><meshStandardMaterial color="#273e56"/></mesh></group>)}</>}
</group>}
function SpaceScene({s,small}:{s:Space;small:boolean}){return <group position={[0,.17,.28]} scale={small?.7:1}>
  {s.kind==='rail'&&<><mesh position={[0,.02,0]}><boxGeometry args={[.47,.035,.3]}/><meshStandardMaterial color="#596a68"/></mesh><mesh position={[0,.13,0]}><boxGeometry args={[.3,.16,.17]}/><meshStandardMaterial color="#3e6d73" metalness={.3}/></mesh><mesh position={[-.08,.24,0]}><boxGeometry args={[.13,.07,.17]}/><meshStandardMaterial color="#d6b477"/></mesh>{[-.14,.12].map(x=><mesh key={x} position={[x,.055,.11]} rotation={[Math.PI/2,0,0]}><cylinderGeometry args={[.04,.04,.02,8]}/><meshStandardMaterial color="#26363c"/></mesh>)}</>}
  {s.kind==='utility'&&<><mesh position={[0,.02,0]}><boxGeometry args={[.4,.035,.3]}/><meshStandardMaterial color="#d5dfd7"/></mesh>{s.id.includes('water')||s.id==='utility2'?<><mesh position={[0,.15,0]}><cylinderGeometry args={[.12,.12,.23,10]}/><meshStandardMaterial color="#76aeb4"/></mesh><mesh position={[0,.28,0]}><coneGeometry args={[.14,.1,10]}/><meshStandardMaterial color="#d1e0d7"/></mesh></>:<><mesh position={[0,.19,0]}><cylinderGeometry args={[.025,.04,.35,6]}/><meshStandardMaterial color="#637c7b"/></mesh><mesh position={[0,.33,0]}><boxGeometry args={[.36,.025,.03]}/><meshStandardMaterial color="#637c7b"/></mesh>{[-.14,.14].map(x=><mesh key={x} position={[x,.27,0]}><cylinderGeometry args={[.028,.028,.1,6]}/><meshStandardMaterial color="#d6b578"/></mesh>)}</>}</>}
  {s.kind==='event'&&(s.event==='community'?<><mesh position={[0,.09,0]}><boxGeometry args={[.32,.15,.23]}/><meshStandardMaterial color="#8c6349"/></mesh><mesh position={[0,.19,0]}><boxGeometry args={[.35,.055,.25]}/><meshStandardMaterial color="#c99e67"/></mesh><mesh position={[0,.14,.13]}><boxGeometry args={[.055,.1,.018]}/><meshStandardMaterial color="#e7cc88" metalness={.4}/></mesh></>:<><mesh position={[-.055,.05,.01]} rotation={[0,-.16,.1]}><boxGeometry args={[.29,.035,.36]}/><meshStandardMaterial color="#ddc48e"/></mesh><mesh position={[.055,.08,-.01]} rotation={[0,.16,-.1]}><boxGeometry args={[.29,.035,.36]}/><meshStandardMaterial color="#e9e1c8"/></mesh><Text position={[.055,.11,-.01]} rotation={[-Math.PI/2,0,0]} fontSize={.2} color="#8a654a">?</Text></>)}
  {(s.kind==='incomeTax'||s.kind==='superTax')&&<><mesh position={[0,.025,0]}><boxGeometry args={[.45,.04,.3]}/><meshStandardMaterial color="#e1d1a8"/></mesh><mesh position={[0,.17,0]}><boxGeometry args={[.37,s.kind==='superTax'?.27:.19,.21]}/><meshStandardMaterial color={s.kind==='superTax'?'#617c78':'#80998d'}/></mesh><mesh position={[0,s.kind==='superTax'?.325:.27,0]} rotation={[0,Math.PI/4,0]}><coneGeometry args={[.25,.1,4]}/><meshStandardMaterial color="#d3ad73"/></mesh>{[-.12,0,.12].map(x=><mesh key={x} position={[x,.14,.113]}><boxGeometry args={[.055,.13,.016]}/><meshStandardMaterial color="#f5e8c9"/></mesh>)}</>}
</group>}
function Tile({s,i,g,onSelect,selected,detail}:{s:Space;i:number;g:Game;onSelect:(i:number)=>void;selected:boolean;detail:boolean}){const [hover,setHover]=useState(false),tileRef=useRef<any>(null),layout=tileLayout(i,g.config.size,s.kind),w=layout.width*BOARD_SPAN,d=layout.depth*BOARD_SPAN,owner=g.players.find(p=>p.id===g.ownership[s.id]),level=g.buildings[s.id]||0;const taxAmount=s.kind==='incomeTax'?g.config.incomeTax:s.kind==='superTax'?g.config.superTax:0;const texture=useMemo(()=>tileTexture(s,g.config.theme,taxAmount),[s.id,s.group,g.config.theme,taxAmount]);useFrame((_,delta)=>{if(tileRef.current)tileRef.current.position.y+=( (hover||selected?.11:.02)-tileRef.current.position.y)*Math.min(1,delta*12)});return <group ref={tileRef} position={[layout.x*BOARD_SPAN,.02,layout.z*BOARD_SPAN]} rotation={[0,-layout.angle,0]} onClick={e=>{e.stopPropagation();onSelect(i)}} onPointerOver={e=>{e.stopPropagation();setHover(true);document.body.style.cursor='pointer'}} onPointerOut={()=>{setHover(false);document.body.style.cursor='auto'}}><RoundedBox position={[0,-.036,0]} args={[w-.024,.208,d-.024]} radius={.055} smoothness={detail?4:2} castShadow receiveShadow>
  <meshPhysicalMaterial map={walnutGrain()} color={hover||selected?'#f5cf92':'#c08e74'} roughness={.43} clearcoat={.65} clearcoatRoughness={.31}/>
</RoundedBox><RoundedBox position={[0,.062,0]} args={[w-.08,.045,d-.08]} radius={.021} smoothness={2} receiveShadow>
  <meshStandardMaterial color={hover||selected?'#efc675':'#aa7848'} metalness={.38} roughness={.48}/>
</RoundedBox><mesh position={[0,.086,0]} receiveShadow rotation={[-Math.PI/2,0,0]}><planeGeometry args={[w-.121,d-.121]}/><meshStandardMaterial map={texture} roughness={.87}/></mesh>{owner&&<mesh position={[0,.107,d/2-.055]}><boxGeometry args={[w-.09,.035,.055]}/><meshStandardMaterial color={owner.color} emissive={owner.color} emissiveIntensity={.22}/></mesh>}{level>0&&<group position={[0,0,.07]}>{Array.from({length:level===5?1:level},(_,j)=><Building key={j} hotel={level===5} x={(j-((level===5?1:level)-1)/2)*.17}/>)}</group>}{s.kind==='property'&&<PropertyEmblem s={s} theme={g.config.theme} small={g.config.size===52} detail={detail}/>}{['go','jail','free','gotojail'].includes(s.kind)&&<CornerScene kind={s.kind}/>}{['rail','utility','event','incomeTax','superTax'].includes(s.kind)&&<SpaceScene s={s} small={g.config.size===52}/>}</group>}
function Token({player,index,size}:{player:Player;index:number;size:number}){
  const ref=useRef<any>(null),current=useRef(player.position);
  const initial=useRef(tokenLayout(player.position,size,Boolean(player.jail),index)).current;
  useFrame((_,delta)=>{
    const token=ref.current;
    if(!token)return;
    const remaining=(player.position-current.current+size)%size;
    if(player.jail||remaining>12)current.current=player.position;
    const moving=current.current!==player.position;
    const next=moving?(current.current+1)%size:player.position;
    const target=tokenLayout(next,size,!moving&&Boolean(player.jail),index);
    const dx=target.x*BOARD_SPAN-token.position.x,dz=target.z*BOARD_SPAN-token.position.z;
    const distance=Math.hypot(dx,dz),step=Math.min(distance,delta*5);
    if(distance>0){token.position.x+=dx/distance*step;token.position.z+=dz/distance*step;}
    if(moving&&distance<=step+.001)current.current=next;
  });
  const mat=<meshStandardMaterial color={player.color} metalness={.65} roughness={.24}/>;return <group ref={ref} position={[initial.x*BOARD_SPAN,.12,initial.z*BOARD_SPAN]} scale={player.position===size/4?.52:.66}><mesh position={[0,.025,0]}><cylinderGeometry args={[.18,.2,.06,12]}/><meshStandardMaterial color="#e9cf90" metalness={.7}/></mesh>{player.token==='car'&&<><mesh position={[0,.14,0]}><boxGeometry args={[.28,.12,.15]}/>{mat}</mesh><mesh position={[0,.23,0]}><boxGeometry args={[.14,.09,.14]}/>{mat}</mesh></>}{player.token==='tower'&&<><mesh position={[0,.24,0]}><cylinderGeometry args={[.08,.13,.39,6]}/>{mat}</mesh><mesh position={[0,.49,0]}><coneGeometry args={[.13,.16,6]}/><meshStandardMaterial color="#eacb83"/></mesh></>}{player.token==='phone'&&<><mesh position={[0,.25,0]}><boxGeometry args={[.16,.34,.06]}/>{mat}</mesh><mesh position={[0,.25,.034]}><planeGeometry args={[.12,.25]}/><meshStandardMaterial color="#a7d5ca"/></mesh></>}{player.token==='burger'&&<><mesh position={[0,.22,0]}><sphereGeometry args={[.17,12,8,0,Math.PI*2,0,Math.PI/2]}/>{mat}</mesh><mesh position={[0,.17,0]}><cylinderGeometry args={[.17,.17,.045,12]}/><meshStandardMaterial color="#795341"/></mesh></>}{player.token==='train'&&<><mesh position={[0,.19,0]}><boxGeometry args={[.3,.19,.16]}/>{mat}</mesh><mesh position={[.09,.33,0]}><boxGeometry args={[.1,.1,.16]}/>{mat}</mesh></>}{player.token==='crown'&&<><mesh position={[0,.21,0]}><cylinderGeometry args={[.16,.14,.18,7]}/>{mat}</mesh>{[-.1,0,.1].map(x=><mesh key={x} position={[x,.37,0]}><coneGeometry args={[.06,.16,5]}/><meshStandardMaterial color="#f1d48e"/></mesh>)}</>}</group>}
function CameraFocus({selected,size,controls}:{selected:number|null;size:number;controls:RefObject<any>}){const time=useRef(0);useEffect(()=>{time.current=selected===null?0:1.1},[selected]);useFrame((state,delta)=>{if(time.current<=0||selected===null||!controls.current)return;time.current=Math.max(0,time.current-delta);const [x,z]=point(selected,size),ease=Math.min(1,delta*3);controls.current.target.lerp(new Vector3(x*.7,0,z*.7),ease);state.camera.position.lerp(new Vector3(x+7,10,z+8),ease);controls.current.update()});return null;}
export default function Board3D({g,onSelect,quality='high'}:{g:Game;onSelect:(i:number)=>void;quality?:'high'|'medium'}){const [cameraKey,setCameraKey]=useState(0),[selected,setSelected]=useState<number|null>(null),controls=useRef<any>(null),spaces=board(g.config.size),center=useMemo(()=>centerTexture(g.config.theme),[g.config.theme]);return <div className="board-shell"><button className="camera" onClick={()=>{setSelected(null);setCameraKey(k=>k+1)}}>⌖ Reset view</button><Canvas key={cameraKey} shadows={quality==='high'} camera={{position:[12,14,13],fov:44}} dpr={quality==='high'?[1,1.75]:[1,1.2]}><color attach="background" args={['#301b20']}/><ambientLight intensity={quality==='high'?1.16:1.32}/><directionalLight castShadow={quality==='high'} shadow-mapSize-width={1024} shadow-mapSize-height={1024} shadow-normalBias={.022} shadow-camera-left={-8} shadow-camera-right={8} shadow-camera-top={8} shadow-camera-bottom={-8} position={[-3,10,6]} intensity={quality==='high'?2.15:1.75} color="#ffe9c3"/><pointLight position={[0,5,0]} intensity={.55} color="#f8d89a"/><TableFrame/><mesh position={[0,-.12,0]} receiveShadow><boxGeometry args={[BOARD_SPAN,.10,BOARD_SPAN]}/><meshStandardMaterial color="#38271e" roughness={.68}/></mesh><mesh position={[0,-.018,0]}><boxGeometry args={[8.095,.11,8.095]}/><meshStandardMaterial color="#0c3527" roughness={.94}/></mesh><mesh position={[0,.04,0]} receiveShadow rotation={[-Math.PI/2,0,0]}><planeGeometry args={[8.07,8.07]}/><meshStandardMaterial map={center} roughness={.78}/></mesh>{spaces.map((s,i)=><Tile key={s.id} s={s} i={i} g={g} selected={selected===i} detail={quality==='high'} onSelect={n=>{setSelected(n);onSelect(n)}}/>)}{g.players.filter(p=>!p.bankrupt).map(p=><Token key={p.id} player={p} index={g.players.filter(other=>!other.bankrupt&&other.position===p.position&&Boolean(other.jail)===Boolean(p.jail)).indexOf(p)} size={g.config.size}/>)}<PremiumDie value={g.lastRoll?.[0]||1} trigger={`${g.turn}-${g.doubles}-${g.lastRoll?.join('-')||'idle'}`} x={-.5}/><PremiumDie value={g.lastRoll?.[1]||1} trigger={`${g.turn}-${g.doubles}-${g.lastRoll?.join('-')||'idle'}`} x={.5}/>{quality==='high'&&<ContactShadows position={[0,-.56,0]} opacity={.3} scale={13} blur={2.5}/>}<CameraFocus selected={selected} size={g.config.size} controls={controls}/><OrbitControls ref={controls} enablePan={true} enableDamping dampingFactor={.09} minDistance={3.5} maxDistance={32} minPolarAngle={.35} maxPolarAngle={1.2} target={[0,0,0]}/></Canvas></div>}
