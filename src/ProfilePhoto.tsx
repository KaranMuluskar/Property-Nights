import {useState} from 'react';

type Avatar = {avatar:string; photo?:string};

export function ProfileAvatar({profile,className=''}:{profile?:Avatar;className?:string}){
  return <span className={'profile-avatar '+className}>
    {profile?.avatar}
    {profile?.photo&&<img key={profile.photo} src={profile.photo} alt="" onError={e=>{e.currentTarget.hidden=true}}/>}
  </span>;
}

async function preparePhoto(file:File){
  if(file.size>20*1024*1024)throw new Error('Choose a photo under 20 MB.');
  const bitmap=await createImageBitmap(file).catch(()=>{throw new Error('Choose a supported image such as JPEG, PNG, or WebP.')});
  try{
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=256;
    const ctx=canvas.getContext('2d')!;
    const size=Math.min(bitmap.width,bitmap.height);
    ctx.fillStyle='#f7efd9';
    ctx.fillRect(0,0,256,256);
    ctx.drawImage(bitmap,(bitmap.width-size)/2,(bitmap.height-size)/2,size,size,0,0,256,256);
    const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,'image/jpeg',.82));
    if(!blob||blob.size>100*1024)throw new Error('Could not prepare this photo. Try a smaller image.');
    return blob;
  }finally{bitmap.close()}
}

export function ProfilePhoto({photo,onSaved}:{photo?:string;onSaved:(photo?:string)=>void}){
  const [busy,setBusy]=useState(false),[status,setStatus]=useState('');
  async function change(file?:File){
    setBusy(true);
    setStatus('');
    try{
      const response=await fetch('/api/profile/photo',file?{
        method:'PUT',headers:{'Content-Type':'image/jpeg'},body:await preparePhoto(file)
      }:{method:'DELETE'});
      if(!response.ok)throw new Error('Could not save your profile photo.');
      onSaved((await response.json()).photo);
      setStatus(file?'Profile photo saved.':'Profile photo removed.');
    }catch(error){setStatus(error instanceof Error?error.message:'Could not save your profile photo.')}
    finally{setBusy(false)}
  }
  return <div className="profile-photo">
    <label htmlFor="profile-photo">Profile photo</label>
    <input id="profile-photo" type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" disabled={busy} onChange={e=>{
      const file=e.currentTarget.files?.[0];
      e.currentTarget.value='';
      if(file)void change(file);
    }}/>
    {photo&&<button type="button" onClick={()=>void change()} disabled={busy}>Use emoji instead</button>}
    <small role="status">{busy?'Saving photo…':status}</small>
  </div>;
}
