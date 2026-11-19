import {lazy,Suspense,useEffect,useRef,useState} from 'react';
import {defaultPreferences,tokenColors,tokenOptions} from '../shared/profileOptions.js';
import type {Profile} from '../shared/game.js';

const Miniature=lazy(()=>import('./MiniatureShowcase.js'));
let canRender:boolean|undefined;
export function supports3D(){
  if(canRender!==undefined)return canRender;
  try{
    const gl=document.createElement('canvas').getContext('webgl2');
    canRender=Boolean(gl);
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
  }catch{canRender=false}
  return canRender;
}
export function PreferencesPanel({profile,onSave,onClose,playerEdits}:{profile:Profile;onSave:(profile:Profile)=>void;onClose:()=>void;playerEdits:boolean}){
  const [draft,setDraft]=useState(profile);
  const preferences=draft.preferences??defaultPreferences;
  const ref=useRef<HTMLDialogElement>(null);
  useEffect(()=>{const dialog=ref.current;dialog?.showModal();return()=>dialog?.close()},[]);
  return <dialog className="modal preference-sheet" ref={ref} aria-labelledby="pref-title" onCancel={event=>{event.preventDefault();onClose()}}>
    <button className="close" aria-label="Close settings" onClick={onClose}>×</button>
    <h2 id="pref-title">Settings</h2>
    {playerEdits&&<>
      <label>Token<select value={draft.token} onChange={e=>setDraft({...draft,token:e.target.value})}>{tokenOptions.map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
      {preferences.graphics!=='low'&&supports3D()&&<Suspense fallback={null}><Miniature token={draft.token} color={draft.color} motion={preferences.motion==='full'}/></Suspense>}
      <div className="token-palette">{tokenColors.map(color=><button key={color} aria-label={'Token color '+color} aria-pressed={draft.color===color} style={{backgroundColor:color}} onClick={()=>setDraft({...draft,color})}/>)}</div>
    </>}
    <label>Appearance<select value={preferences.theme} onChange={e=>setDraft({...draft,preferences:{...preferences,theme:e.target.value as typeof preferences.theme}})}><option value="normal">Normal</option><option value="dark">Dark</option><option value="device">Follow device</option></select></label>
    <label>Graphics<select value={preferences.graphics} onChange={e=>setDraft({...draft,preferences:{...preferences,graphics:e.target.value as typeof preferences.graphics}})}><option value="auto">Automatic</option><option value="high">High</option><option value="medium">Medium</option><option value="low">Low</option></select></label>
    <label>Animation<select value={preferences.motion} onChange={e=>setDraft({...draft,preferences:{...preferences,motion:e.target.value as typeof preferences.motion}})}><option value="full">Full</option><option value="reduced">Reduced</option></select></label>
    <label>Game sound · {preferences.volume}%<input type="range" min="0" max="100" value={preferences.volume} onChange={e=>setDraft({...draft,preferences:{...preferences,volume:Number(e.target.value)}})}/></label>
    <button className="primary" onClick={()=>onSave(draft)}>Save settings</button>
  </dialog>;
}

export function useTableSound(event:string|undefined,volume:number){
  const audio=useRef<AudioContext>(null),previous=useRef<string|undefined>(undefined);
  useEffect(()=>{
    if(!volume)return;
    const unlock=()=>{
      if(!audio.current&&window.AudioContext)audio.current=new AudioContext();
      void audio.current?.resume();
    };
    document.addEventListener('pointerdown',unlock);
    return()=>document.removeEventListener('pointerdown',unlock);
  },[volume]);
  useEffect(()=>{
    const last=previous.current;previous.current=event;
    const ctx=audio.current;
    if(!last||!event||event===last||!ctx||ctx.state!=='running'||!volume)return;
    const tones=/wins|won|bought|signed|built/i.test(event)?[392,494,587]:/rolled|auction|negotiation|paid|bankrupt|received/i.test(event)?[261,330]:[];
    tones.forEach((frequency,i)=>{
      const oscillator=ctx.createOscillator(),gain=ctx.createGain(),start=ctx.currentTime+.04+i*.085;
      oscillator.type='sine';oscillator.frequency.value=frequency;
      gain.gain.setValueAtTime(.001,start);
      gain.gain.exponentialRampToValueAtTime(Math.max(.002,volume*.00065),start+.021);
      gain.gain.exponentialRampToValueAtTime(.001,start+.13);
      oscillator.connect(gain);gain.connect(ctx.destination);oscillator.start(start);oscillator.stop(start+.14);
    });
  },[event,volume]);
}
