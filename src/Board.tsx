import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, RoundedBox, ContactShadows } from '@react-three/drei';
import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { CanvasTexture, SRGBColorSpace, Vector3 } from 'three';
import { board, colors, money, name, type Space, type Theme } from '../shared/board.js';
import type { Game, Player } from '../shared/game.js';
import PropertyEmblem from './PropertyEmblem.js';
import { tileLayout, tokenLayout } from './boardLayout.js';

import {TableFrame,walnutGrain} from './BoardMaterials.js';
import {TokenModel,MoveRing} from './PlayerToken.js';
import {paintEventIcon} from './eventArtwork.js';
import PremiumDie from './PremiumDie.js';
import {MiniatureModel} from './MiniatureModel.js';
import {SpaceMiniature} from './SpaceMiniature.js';
import {TokenGlyph,tokenName} from './TokenGlyph.js';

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
  c.save();
  c.translate(512,512);
  c.rotate(-Math.PI*.19);
  c.fillStyle='#593036';c.fillRect(-348,-107,696,214);
  c.strokeStyle='#be985b';c.lineWidth=5;c.strokeRect(-338,-97,676,194);
  c.strokeStyle='#e1ba725a';c.lineWidth=1;c.strokeRect(-328,-87,656,174);
  c.fillStyle='#fae9bd';c.textAlign='center';c.shadowColor='#0a231b';c.shadowBlur=11;c.shadowOffsetY=4;
  c.font='700 81px Georgia';c.fillText('PROPERTY NIGHTS',0,2,620);
  c.shadowBlur=0;c.shadowOffsetY=0;c.fillStyle='#e1c990';c.font='700 25px Georgia';
  c.fillText(theme==='thane'?'THANE EDITION':'LONDON EDITION',0,51);
  c.restore();
  for(const [x,y,symbol] of [[240,236,'?'],[787,786,'◇']] as const){
    c.save();c.translate(x,y);c.rotate(-.45);
    c.fillStyle='#0b26205a';c.fillRect(-72,-51,144,102);
    c.strokeStyle='#a78f5770';c.lineWidth=3;c.strokeRect(-72,-51,144,102);
    c.strokeStyle='#a78f573a';c.lineWidth=1;c.strokeRect(-65,-44,130,88);
    c.fillStyle='#e5c7809a';c.textAlign='center';c.font='700 50px Georgia';c.fillText(symbol,0,16);
    c.restore();
  }
  const t=new CanvasTexture(canvas);t.colorSpace=SRGBColorSpace;textureCache.set(key,t);return t;
}
function point(index:number,size:number){
  const {x,z}=tileLayout(index,size);
  return [x*BOARD_SPAN,z*BOARD_SPAN];
}
function Building({hotel,x}:{hotel:boolean;x:number}){
  const ref=useRef<any>(null);
  useFrame((_,delta)=>{if(ref.current)ref.current.scale.setScalar(Math.min(1,ref.current.scale.x+delta*4))});
  return <group ref={ref} position={[x,.10,.48]} scale={.01}>
    <RoundedBox args={[hotel?.36:.141,.035,hotel?.18:.128]} position={[0,.015,0]} radius={.012} smoothness={2}>
      <meshStandardMaterial color={hotel?'#a34e44':'#467650'} roughness={.61}/>
    </RoundedBox>
    <MiniatureModel asset={hotel?'commercial/building-n':'suburban/building-type-h'}
      bounds={hotel?[.33,.32,.17]:[.134,.16,.118]} at={[0,.031,0]} shadow/>
  </group>;
}
function CornerScene({kind}:{kind:Space['kind']}){return <group position={[0,.105,kind==='jail'?-.10:.18]} scale={1.25}>
  {kind==='go'&&<><mesh position={[0,.02,0]} rotation={[-Math.PI/2,0,0]}><planeGeometry args={[.48,.31]}/><meshStandardMaterial color="#164e4c"/></mesh><mesh position={[-.07,.055,0]}><boxGeometry args={[.23,.05,.09]}/><meshStandardMaterial color="#e4bf70" metalness={.35}/></mesh><mesh position={[.13,.055,0]} rotation={[0,0,-Math.PI/2]}><coneGeometry args={[.12,.21,3]}/><meshStandardMaterial color="#e4bf70" metalness={.35}/></mesh></>}
  {kind==='free'&&<>
    <RoundedBox args={[.62,.045,.42]} position={[0,.018,0]} radius={.02} smoothness={2} receiveShadow><meshStandardMaterial color="#40504f" roughness={.91}/></RoundedBox>
    {[-.19,0,.19].map(x=><mesh key={x} position={[x,.043,0]}><boxGeometry args={[.011,.006,.32]}/><meshStandardMaterial color="#e8d6af"/></mesh>)}
    <MiniatureModel asset="racetrack/vehicle-vintage-racer" bounds={[.15,.15,.29]} at={[-.093,.045,0]} shadow/>
    <MiniatureModel asset="suburban/tree-small" bounds={[.13,.19,.12]} at={[.221,.047,-.15]} shadow/>
  </>}
  {kind==='jail'&&<><mesh position={[0,.025,0]}><boxGeometry args={[.45,.05,.34]}/><meshStandardMaterial color="#526569"/></mesh>{[-.19,-.095,0,.095,.19].map(x=><mesh key={x} position={[x,.18,.12]}><cylinderGeometry args={[.012,.012,.31,6]}/><meshStandardMaterial color="#263c42" metalness={.45}/></mesh>)}<mesh position={[0,.34,.12]}><boxGeometry args={[.45,.035,.05]}/><meshStandardMaterial color="#253c41"/></mesh></>}
  {kind==='gotojail'&&<><mesh position={[0,.025,0]}><boxGeometry args={[.5,.04,.32]}/><meshStandardMaterial color="#ded0a8"/></mesh>{[-.18,.18].map(x=><mesh key={x} position={[x,.14,.05]}><boxGeometry args={[.035,.25,.035]}/><meshStandardMaterial color="#3b4b50"/></mesh>)}<MiniatureModel asset="roads/construction-barrier" bounds={[.48,.23,.11]} at={[0,.055,.11]} shadow/><mesh position={[0,.32,-.07]}><coneGeometry args={[.07,.15,5]}/><meshStandardMaterial color="#da985c"/></mesh>{[-.18,.18].map(x=><group key={x} position={[x,.08,-.13]}><mesh position={[0,.11,0]}><cylinderGeometry args={[.04,.055,.16,7]}/><meshStandardMaterial color="#35618a"/></mesh><mesh position={[0,.22,0]}><sphereGeometry args={[.055,8,6]}/><meshStandardMaterial color="#d9b98b"/></mesh><mesh position={[0,.28,0]}><coneGeometry args={[.065,.06,6]}/><meshStandardMaterial color="#273e56"/></mesh></group>)}</>}
</group>}
const eventTextures = new Map<string, CanvasTexture>();
function EventIcon({community,side,width}:{community:boolean;side:number;width:number}){
  const key=community?'community':String(side);
  let texture=eventTextures.get(key);
  if(!texture){
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=160;
    paintEventIcon(canvas.getContext('2d')!,community,side,80,80,154);
    texture=new CanvasTexture(canvas);
    texture.colorSpace=SRGBColorSpace;
    eventTextures.set(key,texture);
  }
  const size=width*.81;
  return <group position={[0,.092,.205]}>
    <RoundedBox args={[size*.83,.026,size*.80]} position={[-.014,.014,.013]} radius={.01} smoothness={2} castShadow>
      <meshStandardMaterial color={community?'#33686b':'#7f5b59'} roughness={.65}/>
    </RoundedBox>
    <group position={[.016,.036,-.013]} rotation={[0,-.08,0]}>
      <RoundedBox args={[size*.86,.024,size*.83]} radius={.01} smoothness={2} castShadow receiveShadow>
        <meshStandardMaterial color="#f4ead1" roughness={.68}/>
      </RoundedBox>
      <mesh position={[0,.014,0]} rotation={[-Math.PI/2,0,0]}>
        <planeGeometry args={[size*.95,size*.95]}/>
        <meshBasicMaterial map={texture} transparent alphaTest={.15} toneMapped={false}/>
      </mesh>
    </group>
  </group>;
}
function Tile({s,i,g,onSelect,selected,detail}:{s:Space;i:number;g:Game;onSelect:(i:number)=>void;selected:boolean;detail:boolean}){const [hover,setHover]=useState(false),tileRef=useRef<any>(null),layout=tileLayout(i,g.config.size,s.kind),w=layout.width*BOARD_SPAN,d=layout.depth*BOARD_SPAN,owner=g.players.find(p=>p.id===g.ownership[s.id]),level=g.buildings[s.id]||0;const taxAmount=s.kind==='incomeTax'?g.config.incomeTax:s.kind==='superTax'?g.config.superTax:0;const texture=useMemo(()=>tileTexture(s,g.config.theme,taxAmount),[s.id,s.group,g.config.theme,taxAmount]);useFrame((_,delta)=>{if(tileRef.current)tileRef.current.position.y+=( (hover||selected?.11:.02)-tileRef.current.position.y)*Math.min(1,delta*12)});return <group ref={tileRef} position={[layout.x*BOARD_SPAN,.02,layout.z*BOARD_SPAN]} rotation={[0,-layout.angle,0]} onClick={e=>{if(e.delta<=5){e.stopPropagation();onSelect(i)}}} onPointerOver={e=>{e.stopPropagation();setHover(true);document.body.style.cursor='pointer'}} onPointerOut={()=>{setHover(false);document.body.style.cursor='auto'}}><RoundedBox position={[0,-.036,0]} args={[w-.024,.208,d-.024]} radius={.055} smoothness={detail?4:2} castShadow receiveShadow>
  <meshPhysicalMaterial map={walnutGrain()} color={hover||selected?'#f5cf92':'#c08e74'} roughness={.43} clearcoat={.65} clearcoatRoughness={.31}/>
</RoundedBox><RoundedBox position={[0,.062,0]} args={[w-.08,.045,d-.08]} radius={.021} smoothness={2} receiveShadow>
  <meshStandardMaterial color={hover||selected?'#efc675':'#aa7848'} metalness={.38} roughness={.48}/>
</RoundedBox><mesh position={[0,.086,0]} receiveShadow rotation={[-Math.PI/2,0,0]}><planeGeometry args={[w-.121,d-.121]}/><meshStandardMaterial map={texture} roughness={.87}/></mesh>{owner&&<mesh position={[0,.107,d/2-.055]}><boxGeometry args={[w-.09,.035,.055]}/><meshStandardMaterial color={owner.color} emissive={owner.color} emissiveIntensity={.22}/></mesh>}{level>0&&<group>{Array.from({length:level===5?1:level},(_,j)=><Building key={j} hotel={level===5} x={(j-((level===5?1:level)-1)/2)*.17}/>)}</group>}{s.kind==='property'&&<PropertyEmblem s={s} theme={g.config.theme} small={g.config.size===52} detail={detail}/>}{s.kind==='event'&&<EventIcon community={s.event==='community'} side={Math.floor(i*4/g.config.size)} width={w}/>}{['go','jail','free','gotojail'].includes(s.kind)&&<CornerScene kind={s.kind}/>}{['rail','utility','incomeTax','superTax'].includes(s.kind)&&<SpaceMiniature space={s} compact={g.config.size===52} detail={detail}/>}</group>}
function Token({player,index,size,highlighted,onMove,badge}:{player:Player;index:number;size:number;highlighted:boolean;onMove?:()=>void;badge:()=>HTMLSpanElement|undefined}){
  const ref=useRef<any>(null),current=useRef(player.position);
  const marker=useMemo(()=>new Vector3(),[]);
  const initial=useRef(tokenLayout(player.position,size,Boolean(player.jail),index)).current;
  useFrame(({camera,size:viewport},delta)=>{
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
    const label=badge();
    if(label){
      marker.set(token.position.x,token.position.y+.55,token.position.z).project(camera);
      const visible=marker.z>-1&&marker.z<1&&Math.abs(marker.x)<1&&Math.abs(marker.y)<1;
      label.style.visibility=visible?'visible':'hidden';
      if(visible){
        const x=(marker.x*.5+.5)*viewport.width+(index%3-1)*22;
        const y=(.5-marker.y*.5)*viewport.height-Math.floor(index/3)*8;
        label.style.transform=`translate3d(${x}px,${y}px,0) translate(-50%,-50%)`;
      }
    }
  });
  return <group ref={ref} position={[initial.x*BOARD_SPAN,.12,initial.z*BOARD_SPAN]}
    scale={player.position===size/4?.62:.81} onClick={onMove?e=>{if(e.delta<=5){e.stopPropagation();onMove()}}:undefined}>
    <mesh position={[0,.025,0]}>
      <cylinderGeometry args={[.177,.193,.05,16]}/>
      <meshStandardMaterial color={player.color} metalness={.25} roughness={.48}/>
    </mesh>
    <TokenModel type={player.token} color={player.color}/>
    {highlighted&&<MoveRing/>}
    {onMove&&<mesh position={[0,.16,0]}><sphereGeometry args={[.29,7,6]}/><meshBasicMaterial visible={false}/></mesh>}
  </group>;
}
function CameraFocus({selected,size,controls}:{selected:number|null;size:number;controls:RefObject<any>}){const time=useRef(0);useEffect(()=>{time.current=selected===null?0:1.1},[selected]);useFrame((state,delta)=>{if(time.current<=0||selected===null||!controls.current)return;time.current=Math.max(0,time.current-delta);const [x,z]=point(selected,size),ease=Math.min(1,delta*3);controls.current.target.lerp(new Vector3(x*.7,0,z*.7),ease);state.camera.position.lerp(new Vector3(x+7,10,z+8),ease);controls.current.update()});return null;}
export default function Board3D({g,onSelect,onMove,quality='high'}:{g:Game;onSelect:(i:number)=>void;onMove?:()=>void;quality?:'high'|'medium'}){const [cameraKey,setCameraKey]=useState(0),[selected,setSelected]=useState<number|null>(null),controls=useRef<any>(null),spaces=board(g.config.size),center=useMemo(()=>centerTexture(g.config.theme),[g.config.theme]);
  const badges=useRef<Record<string,HTMLSpanElement>>({});
  const tokenPlayers=g.players.filter(p=>!p.bankrupt);
  return <div className="board-shell"><button className="camera" onClick={()=>{setSelected(null);setCameraKey(k=>k+1)}}>⌖ Reset view</button><Canvas key={cameraKey} shadows={quality==='high'} camera={{position:[10.2,14.3,12.9],fov:35}} dpr={quality==='high'?[1,1.75]:[1,1.2]}><hemisphereLight intensity={quality==='high'?1.36:1.4} color="#f6e8d7" groundColor="#514048"/><directionalLight castShadow={quality==='high'} shadow-mapSize-width={1024} shadow-mapSize-height={1024} shadow-normalBias={.022} shadow-camera-left={-8} shadow-camera-right={8} shadow-camera-top={8} shadow-camera-bottom={-8} position={[-4,9,5]} intensity={quality==='high'?2.32:1.95} color="#ffe9c3"/><directionalLight position={[5,7,-6]} intensity={.58} color="#9ec8be"/><TableFrame/><mesh position={[0,-.12,0]} receiveShadow><boxGeometry args={[BOARD_SPAN,.10,BOARD_SPAN]}/><meshStandardMaterial color="#38271e" roughness={.68}/></mesh><mesh position={[0,-.018,0]}><boxGeometry args={[8.095,.11,8.095]}/><meshStandardMaterial color="#0c3527" roughness={.94}/></mesh><mesh position={[0,.04,0]} receiveShadow rotation={[-Math.PI/2,0,0]}><planeGeometry args={[8.07,8.07]}/><meshStandardMaterial map={center} roughness={.78}/></mesh>{spaces.map((s,i)=><Tile key={s.id} s={s} i={i} g={g} selected={selected===i} detail={quality==='high'} onSelect={n=>{setSelected(n);onSelect(n)}}/>)}{tokenPlayers.map(p=><Token key={p.id} player={p} badge={()=>badges.current[p.id]} index={tokenPlayers.filter(other=>other.position===p.position&&Boolean(other.jail)===Boolean(p.jail)).indexOf(p)} size={g.config.size} highlighted={g.phase==='move'&&g.players[g.turn]?.id===p.id} onMove={g.phase==='move'&&g.players[g.turn]?.id===p.id?onMove:undefined}/>)}<PremiumDie value={g.lastRoll?.[0]||1} trigger={`${g.turn}-${g.doubles}-${g.lastRoll?.join('-')||'idle'}`} x={-.5}/><PremiumDie value={g.lastRoll?.[1]||1} trigger={`${g.turn}-${g.doubles}-${g.lastRoll?.join('-')||'idle'}`} x={.5}/>{quality==='high'&&<ContactShadows position={[0,-.56,0]} opacity={.5} scale={15} blur={2.8} resolution={256} far={1.45}/>}<CameraFocus selected={selected} size={g.config.size} controls={controls}/><OrbitControls ref={controls} enablePan={true} enableDamping dampingFactor={.09} minDistance={3.5} maxDistance={32} minPolarAngle={.35} maxPolarAngle={1.2} target={[0,-.64,0]}/></Canvas><div className="high-token-layer">{tokenPlayers.map(player=><span key={player.id}
    ref={element=>{if(element)badges.current[player.id]=element;else delete badges.current[player.id]}}
    className={'high-token-badge '+(g.phase==='move'&&g.players[g.turn]?.id===player.id?'can-move':'')}
    style={{color:player.color}} aria-label={player.name+' · '+tokenName(player.token)}>
    <TokenGlyph type={player.token}/><b>{player.name.slice(0,2)}</b>
  </span>)}</div></div>}
