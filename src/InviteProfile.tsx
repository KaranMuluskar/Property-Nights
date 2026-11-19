import {lazy,Suspense,useState} from 'react';
import type {Game,Profile} from '../shared/game.js';
import {defaultPreferences,tokenColors,tokenOptions} from '../shared/profileOptions.js';
import {ProfileAvatar,ProfilePhoto} from './ProfilePhoto.js';
import {supports3D} from './PreferencesPanel.js';
import {TokenGlyph,tokenName} from './TokenGlyph.js';

const Showcase=lazy(()=>import('./MiniatureShowcase.js'));
export type Invitation={id:string;theme:Game['config']['theme'];status:Game['status'];seated:boolean};

export function InviteProfile({profile,invite,onSave,onPhoto,onContinue}:{
  profile:Profile;invite:Invitation;onSave:(profile:Profile)=>Promise<void>;onPhoto:(photo?:string)=>void;onContinue:()=>Promise<void>;
}){
  const [draft,setDraft]=useState(profile),[editing,setEditing]=useState(Boolean(profile.needsSetup)),[busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const shown=editing?draft:profile;
  const preferences=shown.preferences??defaultPreferences;
  const theme=invite.theme==='london'?'London Edition':'Thane Edition';
  async function submit(save:boolean){
    setBusy(true);setError('');
    try{
      if(save){await onSave(draft);setEditing(false);}
      else await onContinue();
    }catch(error){setError(error instanceof Error?error.message:'Could not continue. Try again.');}
    finally{setBusy(false);}
  }
  return <main className="invite-profile" aria-labelledby="invite-profile-title">
    <section className="invite-preview">
      <p className="eyebrow">{theme} · Room {invite.id}</p>
      <ProfileAvatar profile={shown} className="invite-portrait"/>
      <h1 id="invite-profile-title">{shown.name || 'Your player profile'}</h1>
      <p>{tokenName(shown.token)} <span className="invite-swatch" style={{backgroundColor:shown.color}}/> · {preferences.theme==='device'?'Follow device':preferences.theme==='dark'?'Dark':'Normal'}</p>
      {preferences.graphics!=='low'&&supports3D()?<Suspense fallback={<div className="invite-token"><TokenGlyph type={shown.token}/></div>}>
        <Showcase token={shown.token} color={shown.color} motion={preferences.motion==='full'}/>
      </Suspense>:<div className="invite-token" style={{color:shown.color}}><TokenGlyph type={shown.token}/></div>}
    </section>
    <section className="invite-actions">
      <h2>{profile.needsSetup?'Set up your player profile':editing?'Edit your profile':'Review your profile'}</h2>
      {editing?<form onSubmit={event=>{event.preventDefault();void submit(true)}}>
        <label>Username<input value={draft.name} required maxLength={24} onChange={e=>setDraft({...draft,name:e.target.value})}/></label>
        <div className="choices" aria-label="Player avatars">{['🎲','🦊','🐅','🦚','🌙','⭐','🚂','👑'].map(avatar=>
          <button key={avatar} type="button" aria-pressed={draft.avatar===avatar} onClick={()=>setDraft({...draft,avatar})}>{avatar}</button>)}</div>
        <ProfilePhoto photo={shown.photo} onSaved={photo=>{setDraft(current=>({...current,photo}));onPhoto(photo)}}/>
        <div className="invite-token-gallery" aria-label="Choose a token">{tokenOptions.map(([id,label])=>
          <button key={id} type="button" aria-pressed={draft.token===id} onClick={()=>setDraft({...draft,token:id})}>
            <TokenGlyph type={id}/><span>{label}</span>
          </button>)}</div>
        <div className="token-palette" aria-label="Token colors">{tokenColors.map(color=><button key={color} type="button" aria-label={'Token color '+color}
          aria-pressed={draft.color===color} style={{background:color}} onClick={()=>setDraft({...draft,color})}/>)}</div>
        <label>Appearance<select value={preferences.theme} onChange={e=>setDraft({...draft,preferences:{...preferences,theme:e.target.value as typeof preferences.theme}})}>
          <option value="normal">Normal</option><option value="dark">Dark</option><option value="device">Follow device</option>
        </select></label>
        <label>Graphics<select value={preferences.graphics} onChange={e=>setDraft({...draft,preferences:{...preferences,graphics:e.target.value as typeof preferences.graphics}})}>
          <option value="auto">Automatic</option><option value="high">High</option><option value="medium">Medium</option><option value="low">Low</option>
        </select></label>
        <button type="submit" className="primary" disabled={busy||!draft.name.trim()}>Save profile</button>
        {!profile.needsSetup&&<button type="button" disabled={busy} onClick={()=>{setEditing(false);setError('')}}>Back to review</button>}
      </form>:<>
        <button className="primary" disabled={busy} onClick={()=>void submit(false)}>Continue to Lobby</button>
        <button disabled={busy} onClick={()=>{setDraft(profile);setEditing(true);setError('')}}>Edit Profile</button>
      </>}
      {error&&<p role="alert">{error}</p>}
    </section>
  </main>;
}
