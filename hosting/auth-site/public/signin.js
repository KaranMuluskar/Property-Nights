import {initializeApp} from 'https://www.gstatic.com/firebasejs/11.8.1/firebase-app.js';
import {getAuth,GoogleAuthProvider,getRedirectResult,signInWithPopup,signInWithRedirect} from 'https://www.gstatic.com/firebasejs/11.8.1/firebase-auth.js';

const status=document.getElementById('status');
const button=document.getElementById('login');
const key='property-nights-attempt';
const decode=text=>Uint8Array.from(atob(text.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));

async function setup(){
  const response=await fetch('/config.json');
  if(!response.ok)throw Error('The host still needs to configure Google sign-in.');
  const config=await response.json();
  const raw=location.hash.slice(1)||sessionStorage.getItem(key)||'';
  const [payload,signature,extra]=raw.split('.');
  if(!payload||!signature||extra)throw Error('Open this page from a Property Nights invitation.');
  const publicKey=await crypto.subtle.importKey('jwk',config.bridgePublicKey,{name:'ECDSA',namedCurve:'P-256'},false,['verify']);
  const valid=await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},publicKey,decode(signature),new TextEncoder().encode(payload));
  const {origin,state,expires}=JSON.parse(new TextDecoder().decode(decode(payload)));
  if(!valid||!/^https:\/\/[a-z0-9-]+\.trycloudflare\.com$/.test(origin)||!/^[\w-]{32}$/.test(state)||expires<=Date.now()||expires>Date.now()+360000){
    throw Error('This invitation sign-in expired. Return to the original game link.');
  }
  sessionStorage.setItem(key,raw);
  history.replaceState(null,'','/');
  const auth=getAuth(initializeApp(config.firebase));
  const provider=new GoogleAuthProvider();
  provider.setCustomParameters({prompt:'select_account'});
  async function finish(user){
    status.textContent='Returning to your game…';
    const result=await fetch(origin+'/api/auth/bridge/token',{
      method:'POST',body:new URLSearchParams({state,token:await user.getIdToken()}),credentials:'omit'
    });
    if(!result.ok)throw Error('The game could not verify this sign-in. Reopen the invitation and try again.');
    sessionStorage.removeItem(key);
    location.replace(origin+'/api/auth/bridge/finish?state='+encodeURIComponent(state));
  }
  const redirect=await getRedirectResult(auth);
  if(redirect){await finish(redirect.user);return;}
  status.textContent='Sign in to return to your table.';
  button.hidden=false;
  button.onclick=async()=>{
    button.disabled=true;
    try{
      if(matchMedia('(pointer: coarse)').matches)await signInWithRedirect(auth,provider);
      else await finish((await signInWithPopup(auth,provider)).user);
    }catch(error){
      if(error.code==='auth/popup-blocked'){await signInWithRedirect(auth,provider);return;}
      status.textContent=error.code?'Google sign-in could not be completed. Try again.':error.message;
      button.disabled=false;
    }
  };
}
setup().catch(error=>{status.textContent=error.code?'Google sign-in could not be completed. Reopen your invitation.':error.message});
