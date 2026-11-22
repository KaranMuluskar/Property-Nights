import {spawn} from 'node:child_process';
import {createHash,createPrivateKey,createPublicKey,randomBytes} from 'node:crypto';
import {existsSync} from 'node:fs';
import {createServer} from 'node:net';
import {mkdir,rename,rm,writeFile} from 'node:fs/promises';
import {createInterface} from 'node:readline';
import {resolve} from 'node:path';
import {DatabaseSync} from 'node:sqlite';

const message=(value)=>process.stdout.write(JSON.stringify(value)+'\n');
const root=process.cwd();
if(existsSync('.env'))process.loadEnvFile('.env');
const hostKey=randomBytes(32).toString('hex');
let port,local;
let tunnel,server,room,publicOrigin,monitor,tunnelDiagnostic;
let stopping=false,working=false;

async function request(url,options={}){
  return fetch(url,{signal:AbortSignal.timeout(7000),...options});
}
async function cloudflared(){
  const folder=resolve(root,'hosting','bin');
  const bin=resolve(folder,'cloudflared.exe');
  if(existsSync(bin))return bin;
  await mkdir(folder,{recursive:true});
  const response=await request('https://api.github.com/repos/cloudflare/cloudflared/releases/latest',{
    headers:{'User-Agent':'Property-Nights-Launcher'}
  });
  if(!response.ok)throw Error('Cloudflare release data is unavailable');
  const release=await response.json();
  const cpu=process.arch==='arm64'?'arm64':'amd64';
  const asset=release.assets?.find(a=>a.name==='cloudflared-windows-'+cpu+'.exe');
  if(!asset||!/^sha256:[a-f0-9]{64}$/.test(asset.digest??''))throw Error('The official Cloudflare download checksum is unavailable');
  const download=await request(asset.browser_download_url,{signal:AbortSignal.timeout(90000)});
  if(!download.ok)throw Error('Could not download Cloudflare Tunnel');
  const bytes=Buffer.from(await download.arrayBuffer());
  if('sha256:'+createHash('sha256').update(bytes).digest('hex')!==asset.digest)throw Error('Cloudflare Tunnel download failed integrity verification');
  const staging=bin+'.'+process.pid+'.tmp';
  try{await writeFile(staging,bytes,{flag:'wx'});await rename(staging,bin);}
  finally{await rm(staging,{force:true});}
  return bin;
}
async function brokerReady(){
  const project=process.env.FIREBASE_PROJECT_ID,key=process.env.PN_BRIDGE_PRIVATE_KEY;
  if(!project||!/^[a-z][a-z0-9-]{4,29}$/.test(project)||!key)throw Error('Set up and deploy the fixed Firebase sign-in page first. See hosting/README.md.');
  const domain=project+'.firebaseapp.com';
  const response=await request('https://'+domain+'/config.json');
  if(!response.ok)throw Error('Firebase sign-in page is not deployed');
  const config=await response.json();
  const localKey=createPublicKey(createPrivateKey({key:Buffer.from(key,'base64'),type:'pkcs8',format:'der'})).export({format:'jwk'});
  if(config.firebase?.projectId!==project||config.firebase?.authDomain!==domain||
    config.bridgePublicKey?.x!==localKey.x||config.bridgePublicKey?.y!==localKey.y)throw Error('The hosted Firebase sign-in configuration does not match this laptop');
}
function spawnTunnel(bin){
  return new Promise((resolve,reject)=>{
    tunnelDiagnostic='';
    const child=spawn(bin,['tunnel','--url',local,'--protocol','http2'],{windowsHide:true,stdio:['ignore','pipe','pipe']});
    tunnel=child;
    let origin,registered=false;
    const timer=setTimeout(()=>reject(Error('Timed out waiting for Cloudflare to register the tunnel')),40000);
    const fail=()=>{clearTimeout(timer);reject(Error('Cloudflare Tunnel stopped before registering the invite'))};
    const inspect=line=>{
      if(/\b(?:ERR|WRN)\b/.test(line))tunnelDiagnostic=line.replace(/https?:\/\/[^\s"]+/g,'[address]').slice(0,220);
      const url=line.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com\b/)?.[0];
      if(url)origin=url;
      if(line.includes('Registered tunnel connection'))registered=true;
      if(origin&&registered){clearTimeout(timer);resolve(origin);}
    };
    for(const stream of [child.stdout,child.stderr])createInterface({input:stream}).on('line',inspect);
    child.once('error',fail);
    child.once('exit',()=>{
      fail();
      if(!stopping&&room)void stop().then(()=>message({error:'Cloudflare Tunnel disconnected. Restart hosting to create a new link.'}));
    });
  });
}
async function control(suffix,body){
  const r=await request(local+'/api/host-control/'+suffix,{
    method:body?'POST':'GET',headers:{'X-Host-Control':hostKey,'Content-Type':'application/json'},
    body:body?JSON.stringify(body):undefined
  });
  const result=await r.json().catch(()=>null);
  if(!r.ok)throw Error(result?.error??'The game server did not accept the host command');
  return result;
}
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function savedMatches(){
  const dbPath=resolve(process.env.PROPERTY_NIGHTS_DATA_DIRECTORY||resolve(root,'data'),'property-nights.sqlite');
  if(!existsSync(dbPath))return {owners:[],saves:[]};
  const db=new DatabaseSync(dbPath,{readOnly:true});
  try{
    db.exec('PRAGMA busy_timeout=2000');
    const owners=db.prepare("SELECT id,name FROM profiles WHERE google_id NOT LIKE 'dev:%' ORDER BY name").all();
    const saves=db.prepare("SELECT id,host,status,json_extract(json,'$.config.theme') AS theme,updated FROM games WHERE status IN ('lobby','playing') ORDER BY updated DESC").all();
    return {owners,saves};
  }finally{db.close();}
}
function freePort(){
  return new Promise((resolve,reject)=>{
    const probe=createServer().once('error',reject).listen(0,'127.0.0.1',()=>{
      const port=probe.address().port;
      probe.close(error=>error?reject(error):resolve(port));
    });
  });
}
async function verifyPublic(origin,routeRegisteredAt){
  let available=false,diagnostic='No response';
  // Let Cloudflare publish the just-registered hostname before asking local DNS.
  const publicationDelay=6500-(Date.now()-routeRegisteredAt);
  if(publicationDelay>0)await pause(publicationDelay);
  const deadline=Date.now()+28000;
  while(!available&&Date.now()<deadline){
    try{
      const response=await request(origin+'/api/auth/options',{signal:AbortSignal.timeout(3200)});
      diagnostic='HTTP '+response.status;
      if(response.ok){
        const auth=await response.json();
        available=Boolean(auth.google&&!auth.local&&auth.callbackUrl===origin+'/api/auth/google/callback');
        if(!available)diagnostic='Google sign-in is unavailable on the public endpoint';
        else{
          const page=await request(origin+'/',{signal:AbortSignal.timeout(3200)});
          available=page.ok&&(await page.text()).includes('<title>Property Nights</title>');
          if(!available)diagnostic='The public endpoint could not serve Property Nights';
        }
      }
    }catch(error){available=false;diagnostic=error.cause?.code??error.name;}
    if(!available)await pause(650);
  }
  if(!available)throw Error('Public game verification failed ('+diagnostic+').'+(tunnelDiagnostic?' '+tunnelDiagnostic:''));
}
async function openPublicRoute(){
  const bin=await cloudflared();
  for(let attempt=1;attempt<=2;attempt++){
    message({status:attempt===1?'Starting Cloudflare Quick Tunnel':'Requesting a fresh invite after the first route failed',connection:'Server online · HTTPS tunnel connecting'});
    try{
      const origin=await spawnTunnel(bin);
      const routeRegisteredAt=Date.now();
      await control('origin',{origin});
      await verifyPublic(origin,routeRegisteredAt);
      if(tunnel?.exitCode!==null)throw Error('The public tunnel closed before the room opened');
      return origin;
    }catch(error){
      if(tunnel?.exitCode===null)tunnel.kill();
      tunnel=undefined;
      if(attempt===2)throw error;
    }
  }
}
async function launch(settings){
  if(working||room)return;
  working=true;
  stopping=false;
  try{
    if(!existsSync('dist/index.html'))throw Error('The game build is missing. Build Property Nights before hosting.');
    port=await freePort();
    local='http://127.0.0.1:'+port;
    message({status:'Starting the local game server',connection:'Server starting · HTTPS tunnel offline'});
    server=spawn(process.execPath,['--import','tsx','server/index.ts'],{
      cwd:root,windowsHide:true,stdio:['ignore','ignore','ignore'],
      env:{...process.env,BASE_URL:local,PORT:String(port),DEV_AUTH:'false',PN_HOST_CONTROL:hostKey}
    });
    let spawnError;
    server.once('error',error=>{spawnError=error;});
    server.once('exit',()=>{
      if(!stopping&&room)void stop().then(()=>message({error:'The game server stopped. Reopen the saved room to resume.'}));
    });
    let owners;
    for(let i=0;i<25&&!owners;i++){
      if(spawnError)throw Error('Could not start the local game server: '+spawnError.message);
      if(server.exitCode!==null)throw Error('The local game server exited');
      owners=await control('owners').catch(()=>null);
      if(!owners)await pause(260);
    }
    if(!owners)throw Error('The local game server did not become ready');
    if(!owners.length)throw Error('Sign in locally once with your Google account before hosting');
    const owner=owners.find(p=>p.id===settings.owner)||owners.find(p=>p.id===process.env.PN_HOST_ACCOUNT);
    if(!owner&&owners.length!==1){message({owners});throw Error('Choose your Google profile and press Host again');}
    const chosen=(owner??owners[0]).id;
    const matchSettings={...settings,owner:chosen};
    message({owners,owner:chosen});
    await control('open',{...matchSettings,validateOnly:true});
    message({status:'Checking the Firebase sign-in page',connection:'Server online · HTTPS tunnel offline'});
    await brokerReady();
    publicOrigin=await openPublicRoute();
    const game=await control('open',matchSettings);
    room=game.id;
    const invite=publicOrigin+'/?game='+room;
    const playingHost=!game.hostOnly&&game.players.some(player=>player.id===game.host);
    const mode=playingHost?'Host & Play':'Host Only';
    const config=game.config;
    message({status:'Hosting '+room,connection:'Server online · HTTPS tunnel online',
      match:[mode,config.theme,config.size+' spaces',config.maxPlayers+' seats',config.startingBalance/1e6+'M start'].join(' · '),
      invite,room,play:playingHost});
    monitor=setInterval(async()=>{
      const active=room;
      if(!active)return;
      try{
        const game=await control(active);
        if(room===active)message({
          players:game.players.map(p=>p.name+(p.connected?' · online':' · offline')+(p.ready?' · ready':'')),
          participantCount:game.players.filter(p=>p.connected).length+' connected · '+game.players.length+' of '+game.config.maxPlayers+' seats taken',
          canStart:game.status==='lobby'&&game.players.length>=2&&game.players.every(p=>p.ready),
          playing:game.status==='playing',
        });
      }catch{}
    },2500);
  }catch(error){await stop();message({error:error.message});}
  finally{working=false;}
}
async function stop(){
  stopping=true;clearInterval(monitor);room=undefined;
  const children=[tunnel,server].filter(Boolean);
  for(const child of children){if(child.exitCode===null)child.kill();}
  tunnel=undefined;server=undefined;
  message({status:'Hosting stopped',connection:'Server offline · HTTPS tunnel offline',clear:true});
}
const stdin=createInterface({input:process.stdin});
stdin.on('line',async line=>{
  try{
    const command=JSON.parse(line);
    if(command.action==='host')await launch(command.settings);
    if(command.action==='start'&&room)await control(room+'/start',{});
    if(command.action==='finish'&&room)await control(room+'/finish',{});
    if(command.action==='save'&&room){
      await control(room+'/save',{});
      message({status:'Match '+room+' saved'});
    }
    if(command.action==='stop'&&!working){
      const saved=room;
      try{if(saved)await control(saved+'/save',{});}
      finally{await stop();}
      message({...savedMatches(),...(saved?{status:'Match '+saved+' saved · hosting stopped'}:{})});
    }
  }catch(error){message({error:error.message});}
});
stdin.on('close',async()=>{await stop();process.exit();});
message({status:'Ready to host'});
try{message(savedMatches());}
catch{message({error:'Could not read profiles and saved matches'});}
