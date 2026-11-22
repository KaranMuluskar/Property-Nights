import crypto from 'node:crypto';
import express,{type Express,type Request,type Response} from 'express';
import {OAuth2Client} from 'google-auth-library';

const lifetime=5*60_000;
const certsUrl='https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

type Attempt={binding:string;room:string|null;expires:number;subject?:string;name?:string};

export function installAuthBridge(app:Express,options:{
  gameOrigin:()=>string;room:(value:unknown)=>string|null;
  cookie:(request:Request,name:string)=>string|undefined;
  signIn:(response:Response,subject:string,name:string)=>void;
}){
  const {gameOrigin}=options;
  const project=process.env.FIREBASE_PROJECT_ID;
  const rawKey=process.env.PN_BRIDGE_PRIVATE_KEY;
  if(!project||!/^[a-z][a-z0-9-]{4,29}$/.test(project)||!rawKey)return false;
  const broker='https://'+project+'.firebaseapp.com';
  const key=crypto.createPrivateKey({key:Buffer.from(rawKey,'base64'),type:'pkcs8',format:'der'});
  const attempts=new Map<string,Attempt>();
  const verifier=new OAuth2Client();
  let cached:{keys:Record<string,string>;until:number}|undefined;
  const cookieOptions={httpOnly:true,secure:true,sameSite:'lax' as const,path:'/api/auth/bridge'};
  const clean=()=>{for(const [id,item] of attempts)if(item.expires<=Date.now())attempts.delete(id)};

  app.use('/api/auth/bridge',(req,res,next)=>{
    const gameOrigin=options.gameOrigin();
    if(!gameOrigin||req.get('host')!==new URL(gameOrigin).host)return res.sendStatus(404);
    next();
  });
  app.get('/api/auth/bridge/start',(req,res)=>{
    const gameOrigin=options.gameOrigin();
    clean();
    if(attempts.size>=200)return res.status(429).send('Too many sign-in attempts. Try again shortly.');
    const state=crypto.randomBytes(24).toString('base64url');
    const binding=crypto.randomBytes(32).toString('base64url');
    const expires=Date.now()+lifetime;
    attempts.set(state,{binding,expires,room:options.room(req.query.game)});
    res.cookie('pn_bridge',binding,{...cookieOptions,maxAge:lifetime});
    const payload=Buffer.from(JSON.stringify({origin:gameOrigin,state,expires})).toString('base64url');
    const signature=crypto.sign('sha256',Buffer.from(payload),{key,dsaEncoding:'ieee-p1363'}).toString('base64url');
    res.set('Cache-Control','no-store').redirect(broker+'/#'+payload+'.'+signature);
  });

  app.post('/api/auth/bridge/token',express.urlencoded({extended:false,limit:'24kb'}),async(req,res)=>{
    clean();
    if(req.get('Origin')!==broker)return res.sendStatus(403);
    res.set({'Access-Control-Allow-Origin':broker,'Cache-Control':'no-store'});
    const {state,token}=req.body??{};
    const item=typeof state==='string'?attempts.get(state):undefined;
    if(!item||item.subject||typeof token!=='string'||token.length>16_000)return res.sendStatus(400);
    try{
      if(!cached||Date.now()>=cached.until){
        const response=await fetch(certsUrl,{signal:AbortSignal.timeout(8000)});
        if(!response.ok)throw Error('Could not obtain identity certificates');
        const seconds=Number(response.headers.get('Cache-Control')?.match(/max-age=(\d+)/)?.[1]??0);
        cached={keys:await response.json() as Record<string,string>,until:Date.now()+seconds*1000};
      }
      const ticket=await verifier.verifySignedJwtWithCertsAsync(token,cached.keys,project,['https://securetoken.google.com/'+project],3600);
      const claims=ticket.getPayload() as ({firebase?:{sign_in_provider?:string;identities?:Record<string,string[]>};auth_time?:number;name?:string}|undefined);
      const subject=claims?.firebase?.identities?.['google.com']?.[0];
      if(claims?.firebase?.sign_in_provider!=='google.com'||!subject||!/^\d{5,40}$/.test(subject)||
        !claims.auth_time||Math.abs(Date.now()/1000-claims.auth_time)>600||item.subject||item.expires<=Date.now()){
        return res.status(401).json({error:'Choose your Google account again'});
      }
      item.subject=subject;
      item.name=claims.name??'Player';
      res.json({ok:true});
    }catch{
      res.status(401).json({error:'Google credentials could not be verified'});
    }
  });

  app.get('/api/auth/bridge/finish',(req,res)=>{
    clean();
    const state=typeof req.query.state==='string'?req.query.state:'';
    const item=attempts.get(state);
    res.set('Cache-Control','no-store');
    if(!item?.subject||options.cookie(req,'pn_bridge')!==item.binding)return res.redirect('/?authError=expired');
    attempts.delete(state);
    res.clearCookie('pn_bridge',cookieOptions);
    options.signIn(res,item.subject,item.name??'Player');
    res.redirect(item.room?'/?game='+item.room:'/');
  });
  return true;
}
