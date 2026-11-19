import {lazy,Suspense,useEffect,useState} from 'react';
import type {Game} from '../shared/game.js';
import LowBoard from './LowBoard.js';

const Board3D=lazy(()=>import('./Board.js'));

type Quality='auto'|'high'|'medium'|'low';
function initialMode():Exclude<Quality,'auto'>{const nav=navigator as Navigator & {deviceMemory?:number};if(nav.deviceMemory&&nav.deviceMemory<=4)return 'low';if(nav.hardwareConcurrency&&nav.hardwareConcurrency<=4)return 'low';if(matchMedia('(pointer:coarse)').matches)return 'medium';return 'high';}
export default function BoardView({g,onSelect,onMove,preferred,allow3D=true}:{g:Game;onSelect:(i:number)=>void;onMove?:()=>void;preferred?:Quality;allow3D?:boolean}){
  const [choice,setChoice]=useState<Quality>(()=>{if(preferred&&preferred!=='auto')return preferred;const saved=localStorage.getItem('pn-graphics');return saved==='high'||saved==='medium'||saved==='low'?saved:'auto'});
  const [automatic,setAutomatic]=useState<Exclude<Quality,'auto'>>(initialMode);
  const mode=!allow3D?'low':choice==='auto'?automatic:choice;
  useEffect(()=>{if(choice!=='auto'||mode==='low')return;let frame=0,started=performance.now(),raf=0;const reset=()=>{frame=0;started=performance.now()};const sample=(now:number)=>{if(!document.hidden){frame++;if(now-started>6000){const fps=frame*1000/(now-started);if(now-started<10000&&fps<26)setAutomatic(v=>v==='high'?'medium':'low');reset()}}raf=requestAnimationFrame(sample)};document.addEventListener('visibilitychange',reset);raf=requestAnimationFrame(sample);return()=>{cancelAnimationFrame(raf);document.removeEventListener('visibilitychange',reset)}},[choice,mode]);
  return <div className="board-view"><div className="graphics-control"><label htmlFor="graphics-mode">Graphics</label><select id="graphics-mode" value={choice} onChange={e=>{const next=e.target.value as Quality;setChoice(next);localStorage.setItem('pn-graphics',next);if(next==='auto')setAutomatic(initialMode())}}><option value="auto">Auto · {automatic}</option><option value="high">High</option><option value="medium">Medium</option><option value="low">Low</option></select></div>{mode==='low'?<div className="board-shell low-shell"><LowBoard g={g} onSelect={onSelect} onMove={onMove}/></div>:<Suspense fallback={<div className="board-shell board-loading">Setting the table…</div>}><Board3D g={g} onSelect={onSelect} onMove={onMove} quality={mode}/></Suspense>}</div>;
}
