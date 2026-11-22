import {tokenOptions,defaultPreferences,validPreferences} from '../shared/profileOptions.js';
import {retireBankApprovals} from '../shared/economy.js';
import {installAuthBridge} from './authBridge.js';
import express from 'express';import http from 'node:http';import crypto from 'node:crypto';import {DatabaseSync} from 'node:sqlite';import {existsSync,mkdirSync} from 'node:fs';import {resolve} from 'node:path';import {Server} from 'socket.io';import {CodeChallengeMethod,OAuth2Client} from 'google-auth-library';import {act,createGame,defaultConfig,fromProfile,type Game,type Profile,type Action} from '../shared/game.js';
if(existsSync(resolve(process.cwd(),'.env')))process.loadEnvFile(resolve(process.cwd(),'.env'));
const root=process.cwd();
const dataDirectory=resolve(process.env.PROPERTY_NIGHTS_DATA_DIRECTORY||resolve(root,'data'));
mkdirSync(dataDirectory,{recursive:true});
const db=new DatabaseSync(resolve(dataDirectory,'property-nights.sqlite'));
db.exec('PRAGMA busy_timeout=5000;PRAGMA journal_mode=WAL;CREATE TABLE IF NOT EXISTS profiles(id TEXT PRIMARY KEY,google_id TEXT UNIQUE,name TEXT,avatar TEXT,color TEXT,token TEXT,games INTEGER DEFAULT 0,wins INTEGER DEFAULT 0);CREATE TABLE IF NOT EXISTS sessions(id TEXT PRIMARY KEY,account TEXT,expires INTEGER);CREATE TABLE IF NOT EXISTS profile_settings(account TEXT PRIMARY KEY, json TEXT NOT NULL);CREATE TABLE IF NOT EXISTS oauth_attempts(state TEXT PRIMARY KEY, verifier TEXT NOT NULL, room TEXT, expires INTEGER NOT NULL);CREATE TABLE IF NOT EXISTS profile_photos(account TEXT PRIMARY KEY, jpeg BLOB NOT NULL, updated INTEGER NOT NULL);CREATE TABLE IF NOT EXISTS games(id TEXT PRIMARY KEY,host TEXT,status TEXT,json TEXT,updated INTEGER);');
db.exec('CREATE TABLE IF NOT EXISTS pending_profile_setup(account TEXT PRIMARY KEY);');
const port=Number(process.env.PORT||3001),base=new URL(process.env.BASE_URL||'http://127.0.0.1:3001').origin;const devAuth=process.env.DEV_AUTH==='true';const clientId=process.env.GOOGLE_CLIENT_ID||'',clientSecret=process.env.GOOGLE_CLIENT_SECRET||'';const oauth=new OAuth2Client(clientId,clientSecret,base+'/api/auth/google/callback');const app=express();app.disable('x-powered-by');app.set('trust proxy',false);app.use(express.json({limit:'150kb'}));
const hostControl=process.env.PN_HOST_CONTROL;
const isTunnelOrigin=(origin:string)=>/^https:\/\/[a-z0-9-]+\.trycloudflare\.com$/.test(origin);
let publicOrigin=isTunnelOrigin(base)?base:'';
let hostedRoomOpened=false;
const sessionCookie={httpOnly:true,sameSite:'lax' as const,secure:Boolean(hostControl)||base.startsWith('https:'),path:'/'};
const googleEnabled=Boolean(clientId&&clientSecret)&&!hostControl&&!publicOrigin;
const oauthCookie={...sessionCookie,path:'/api/auth/google/callback'};
const photoVersion=db.prepare('SELECT updated FROM profile_photos WHERE account=?');

function cookies(raw=''){
  return Object.fromEntries(raw.split(';').flatMap(part=>{
    const split=part.indexOf('=');
    if(split<0)return [];
    try{return [[part.slice(0,split).trim(),decodeURIComponent(part.slice(split+1))]];}
    catch{return [];}
  }));
}

function photoUrl(account:string){
  const row=photoVersion.get(account) as {updated:number}|undefined;
  return row ? '/api/profile/photo/'+account+'?v='+row.updated : undefined;
}

function me(raw=''):Profile|null{
  const sid=cookies(raw).pn_session;
  if(!sid)return null;
  const found=db.prepare('SELECT account FROM sessions WHERE id=? AND expires>?').get(sid,Date.now()) as {account:string}|undefined;
  if(!found)return null;
  const profile=db.prepare('SELECT id,name,avatar,color,token,games,wins FROM profiles WHERE id=?').get(found.account) as Profile|undefined;
  if(!profile)return null;
  const saved=db.prepare('SELECT json FROM profile_settings WHERE account=?').get(profile.id) as {json:string}|undefined;
  const needsSetup=Boolean(db.prepare('SELECT 1 FROM pending_profile_setup WHERE account=?').get(profile.id));
  return {...profile,needsSetup,photo:photoUrl(profile.id),preferences:saved?JSON.parse(saved.json):defaultPreferences};
}

function session(res:express.Response,id:string){
  const sid=crypto.randomBytes(32).toString('hex');
  db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(sid,id,Date.now()+30*86400000);
  res.cookie('pn_session',sid,{...sessionCookie,maxAge:30*86400000});
}

function requireMe(req:express.Request,res:express.Response):Profile|null{
  const profile=me(req.headers.cookie);
  if(!profile)res.status(401).json({error:'Sign in required'});
  return profile;
}

function localLoginAvailable(req:express.Request){
  return devAuth&&['localhost','127.0.0.1','::1'].includes(req.hostname.toLowerCase())&&!req.headers['x-forwarded-for'];
}

function lobbyCode(value:unknown){
  return typeof value==='string'&&/^(?:[a-f0-9]{8}|[a-f0-9]{12})$/i.test(value) ? value.toUpperCase() : null;
}

function returnToGame(room:string|null,error?:string){
  const url=new URL(base);
  if(room)url.searchParams.set('game',room);
  if(error)url.searchParams.set('authError',error);
  return url.toString();
}

function googleSession(res:express.Response,subject:string,name:string){
  const id=crypto.randomUUID();
  db.exec('BEGIN IMMEDIATE');
  try{
    const created=db.prepare('INSERT INTO profiles(id,google_id,name,avatar,color,token) VALUES(?,?,?,?,?,?) ON CONFLICT(google_id) DO NOTHING')
      .run(id,subject,name.trim().slice(0,24)||'Player','🎲','#d9a965','car');
    if(created.changes)db.prepare('INSERT INTO pending_profile_setup VALUES(?)').run(id);
    db.exec('COMMIT');
  }catch(error){db.exec('ROLLBACK');throw error;}
  const account=db.prepare('SELECT id FROM profiles WHERE google_id=?').get(subject) as {id:string};
  session(res,account.id);
}
const bridgeEnabled=Boolean(hostControl||publicOrigin)&&installAuthBridge(app,{
  gameOrigin:()=>publicOrigin,room:lobbyCode,cookie:(req,key)=>cookies(req.headers.cookie)[key],signIn:googleSession
});
app.get('/api/me',(req,res)=>res.set('Cache-Control','no-store').json(me(req.headers.cookie)));
app.get('/api/auth/options',(req,res)=>res.json({google:googleEnabled||Boolean(bridgeEnabled&&publicOrigin),local:localLoginAvailable(req),callbackUrl:(publicOrigin||base)+'/api/auth/google/callback'}));

app.get('/api/auth/google',async(req,res)=>{
  const room=lobbyCode(req.query.game);
  res.set('Cache-Control','no-store');
  if(bridgeEnabled&&publicOrigin)return res.redirect('/api/auth/bridge/start'+(room?'?game='+room:''));
  if(!googleEnabled)return res.redirect(returnToGame(room,'unavailable'));
  if(req.get('host')!==new URL(base).host){
    const url=new URL('/api/auth/google',base);
    if(room)url.searchParams.set('game',room);
    return res.redirect(url.toString());
  }
  const state=crypto.randomBytes(32).toString('hex');
  const {codeVerifier,codeChallenge}=await oauth.generateCodeVerifierAsync();
  db.prepare('DELETE FROM oauth_attempts WHERE expires<=?').run(Date.now());
  db.prepare('INSERT INTO oauth_attempts VALUES(?,?,?,?)').run(state,codeVerifier,room,Date.now()+600000);
  res.cookie('pn_oauth',state,{...oauthCookie,maxAge:600000});
  res.redirect(oauth.generateAuthUrl({
    scope:['openid','profile'],state,prompt:'select_account',
    code_challenge:codeChallenge,code_challenge_method:CodeChallengeMethod.S256
  }));
});

app.get('/api/auth/google/callback',async(req,res)=>{
  const {state,code}=req.query;
  res.set('Cache-Control','no-store');
  if(!googleEnabled||typeof state!=='string'||state!==cookies(req.headers.cookie).pn_oauth){
    return res.redirect(returnToGame(null,'expired'));
  }
  res.clearCookie('pn_oauth',oauthCookie);
  const attempt=db.prepare('DELETE FROM oauth_attempts WHERE state=? AND expires>? RETURNING verifier,room')
    .get(state,Date.now()) as {verifier:string;room:string|null}|undefined;
  if(!attempt)return res.redirect(returnToGame(null,'expired'));
  if(typeof code!=='string'||!code)return res.redirect(returnToGame(attempt.room,'cancelled'));
  try{
    const {tokens}=await oauth.getToken({code,codeVerifier:attempt.verifier});
    if(!tokens.id_token)throw Error('Google did not return an ID token');
    const ticket=await oauth.verifyIdToken({idToken:tokens.id_token,audience:clientId});
    const info=ticket.getPayload();
    if(!info?.sub)throw Error('Google did not return an account subject');
    googleSession(res,info.sub,info.name??'Player');
    res.redirect(returnToGame(attempt.room));
  }catch(error){
    console.error('Google sign-in failed',error instanceof Error?error.name:'Unknown error');
    res.redirect(returnToGame(attempt.room,'failed'));
  }
});
app.post('/api/auth/dev',(req,res)=>{if(!localLoginAvailable(req))return res.status(403).json({error:'Local development login only'});const name=String(req.body.name||'Player').trim().slice(0,24);if(!name)return res.status(400).json({error:'Name required'});const id=crypto.randomUUID();db.prepare('INSERT INTO profiles(id,google_id,name,avatar,color,token) VALUES(?,?,?,?,?,?)').run(id,'dev:'+id,name,'🎲','#d9a965','car');session(res,id);res.json(db.prepare('SELECT id,name,avatar,color,token,games,wins FROM profiles WHERE id=?').get(id));});
app.post('/api/logout',(req,res)=>{const sid=cookies(req.headers.cookie).pn_session;if(sid)db.prepare('DELETE FROM sessions WHERE id=?').run(sid);res.clearCookie('pn_session',sessionCookie);res.json({ok:true});});
app.post('/api/profile',(req,res)=>{const p=requireMe(req,res);if(!p)return;const name=String(req.body.name||'').trim().slice(0,24),avatar=String(req.body.avatar||'').slice(0,8),color=String(req.body.color||''),token=String(req.body.token||'');if(!name||!/^#[0-9a-fA-F]{6}$/.test(color)||!tokenOptions.some(([id])=>id===token)||!avatar)return res.status(400).json({error:'Invalid profile'});const preferences=req.body.preferences;
 if(preferences!==undefined&&!validPreferences(preferences))return res.status(400).json({error:'Invalid preferences'});
 db.prepare('UPDATE profiles SET name=?,avatar=?,color=?,token=? WHERE id=?').run(name,avatar,color,token,p.id);
 if(preferences)db.prepare('INSERT INTO profile_settings VALUES(?,?) ON CONFLICT(account) DO UPDATE SET json=excluded.json').run(p.id,JSON.stringify(preferences));
 db.prepare('DELETE FROM pending_profile_setup WHERE account=?').run(p.id);
 const room=lobbyCode(req.body.room),game=room?getGame(room):null;
 const player=game?.players.find(x=>x.id===p.id);
 if(game?.status==='lobby'&&player){
   Object.assign(player,{name,avatar,color,token});game.version++;save(game);io.to(game.id).emit('state',visible(game));
 }
 res.json(me(req.headers.cookie));});
app.get('/api/profile/photo/:account',(req,res)=>{
  if(!requireMe(req,res))return;
  const row=db.prepare('SELECT jpeg FROM profile_photos WHERE account=?').get(req.params.account) as {jpeg:Uint8Array}|undefined;
  if(!row)return res.sendStatus(404);
  res.set({'Content-Type':'image/jpeg','X-Content-Type-Options':'nosniff','Cache-Control':'private, max-age=0, must-revalidate'});
  res.send(Buffer.from(row.jpeg));
});
app.put('/api/profile/photo',express.raw({type:'image/jpeg',limit:'100kb'}),(req,res)=>{
  const profile=requireMe(req,res);
  if(!profile)return;
  const jpeg=req.body;
  if(!Buffer.isBuffer(jpeg)||jpeg.length<4||jpeg.readUInt16BE(0)!==0xffd8||jpeg.readUInt16BE(jpeg.length-2)!==0xffd9){
    return res.status(400).json({error:'Upload a JPEG photo under 100 KB'});
  }
  db.prepare('INSERT INTO profile_photos VALUES(?,?,?) ON CONFLICT(account) DO UPDATE SET jpeg=excluded.jpeg,updated=excluded.updated')
    .run(profile.id,jpeg,Date.now());
  res.json(me(req.headers.cookie));
});
app.delete('/api/profile/photo',(req,res)=>{
  const profile=requireMe(req,res);
  if(!profile)return;
  db.prepare('DELETE FROM profile_photos WHERE account=?').run(profile.id);
  res.json(me(req.headers.cookie));
});

function getGame(id:string){const r=db.prepare('SELECT json FROM games WHERE id=?').get(id) as {json:string}|undefined;if(!r)return null;const g=JSON.parse(r.json) as Game;g.config={...defaultConfig,...g.config};retireBankApprovals(g);return g;}function save(g:Game){db.prepare('INSERT INTO games VALUES(?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET status=excluded.status,json=excluded.json,updated=excluded.updated').run(g.id,g.host,g.status,JSON.stringify(g),Date.now());}function visible(g:Game){return {...g,players:g.players.map(p=>({...p,photo:photoUrl(p.id),connected:io.sockets.adapter.rooms.get(g.id)?.size?Array.from(io.sockets.adapter.rooms.get(g.id)!).some(sid=>io.sockets.sockets.get(sid)?.data.account===p.id):false}))};}
app.use('/api/host-control',(req,res,next)=>{
  const provided=req.get('X-Host-Control');
  if(!hostControl||!/^[a-f0-9]{64}$/.test(hostControl)||!provided||req.get('Host')!=='127.0.0.1:'+port||req.headers['cf-connecting-ip']||req.headers['x-forwarded-for']||
    !/^[a-f0-9]{64}$/.test(provided)||!crypto.timingSafeEqual(Buffer.from(provided),Buffer.from(hostControl)))return res.sendStatus(404);
  next();
});
app.get('/api/host-control/owners',(_req,res)=>{
  res.json(db.prepare("SELECT id,name FROM profiles WHERE google_id NOT LIKE 'dev:%' ORDER BY name").all());
});
app.post('/api/host-control/origin',(req,res)=>{
  const origin=req.body?.origin;
  if(!bridgeEnabled||typeof origin!=='string'||!isTunnelOrigin(origin)||(hostedRoomOpened&&publicOrigin!==origin))
    return res.status(400).json({error:'Invalid public sign-in origin'});
  publicOrigin=origin;
  res.json({ok:true});
});
app.post('/api/host-control/open',(req,res)=>{
  const owner=db.prepare("SELECT id,name,avatar,color,token,games,wins FROM profiles WHERE id=? AND google_id NOT LIKE 'dev:%'").get(String(req.body?.owner??'')) as Profile|undefined;
  if(!owner)return res.status(400).json({error:'Choose your saved Google profile'});
  const resume=lobbyCode(req.body?.room);
  if(req.body?.room&&!resume)return res.status(400).json({error:'Enter a valid saved room code'});
  if(resume){
    const saved=getGame(resume);
    if(!saved||saved.host!==owner.id||saved.status==='finished')return res.status(404).json({error:'Saved match not found for this owner'});
    const only=req.body.hostOnly===true;
    const seated=saved.players.some(p=>p.id===owner.id);
    if(seated===only){
      if(saved.status!=='lobby')return res.status(409).json({error:seated?'Resume this match with Host & Play to keep the original host seat.':'Resume this match with Host Only to keep the original seats.'});
      if(!only&&saved.players.length>=saved.config.maxPlayers)return res.status(409).json({error:'The lobby is full. Resume with Host Only to keep all seats.'});
      saved.players=only?saved.players.filter(p=>p.id!==owner.id):[fromProfile(owner),...saved.players];
      if(!saved.players.some(p=>p.id===saved.config.banker))saved.config.banker=only?'':owner.id;
      saved.version++;
    }
    saved.hostOnly=only;
    if(!req.body.validateOnly){save(saved);hostedRoomOpened=true;}
    return res.json(visible(saved));
  }
  const id=crypto.randomBytes(6).toString('hex').toUpperCase();
  const g=createGame(id,owner),capacity=Number(req.body?.capacity),policy=Number(req.body?.starting);
  const {size=capacity<=5?40:52,debtLimit=defaultConfig.debtLimit,incomeTax=defaultConfig.incomeTax,superTax=defaultConfig.superTax,
    ending=defaultConfig.ending,finalRound=defaultConfig.finalRound}=req.body;
  const taxes=[0,500_000,1_000_000,2_000_000,3_000_000,5_000_000];
  if(!Number.isInteger(capacity)||capacity<2||capacity>10||![12,15].includes(policy)||![40,52].includes(size)||
    !['london','thane'].includes(req.body?.theme)||![2_000_000,3_000_000,4_000_000,5_000_000].includes(debtLimit)||
    !taxes.includes(incomeTax)||!taxes.includes(superTax)||!['host','rounds','sellout'].includes(ending)||
    ![6,9,12,15,18,24].includes(finalRound))return res.status(400).json({error:'Invalid game settings'});
  g.config={...g.config,size,maxPlayers:capacity,theme:req.body.theme,startingBalance:policy*1_000_000,debtLimit,incomeTax,superTax,ending,finalRound};
  if(req.body.hostOnly===true){g.hostOnly=true;g.players=[];g.config.banker='';}
  if(!req.body.validateOnly){save(g);hostedRoomOpened=true;}
  res.json(visible(g));
});
app.get('/api/host-control/:id',(req,res)=>{
  const g=getGame(req.params.id);if(!g)return res.sendStatus(404);res.json(visible(g));
});
app.post('/api/host-control/:id/save',(req,res)=>{
  const g=getGame(req.params.id);
  if(!g)return res.status(404).json({error:'Match not found'});
  save(g);
  res.json({ok:true});
});
app.post('/api/host-control/:id/start',(req,res)=>{
  const g=getGame(req.params.id);if(!g)return res.sendStatus(404);
  try{
    const updated=act(g,g.host,{type:'start'});
    if(!updated.config.banker)updated.config.banker=updated.players[0].id;
    save(updated);io.to(g.id).emit('state',visible(updated));res.json(visible(updated));
  }catch(error){res.status(409).json({error:error instanceof Error?error.message:'Cannot start this match'});}
});
app.post('/api/host-control/:id/finish',(req,res)=>{
  const g=getGame(req.params.id);if(!g)return res.sendStatus(404);
  try{
    const updated=act(g,g.host,{type:'finish'});
    db.exec('BEGIN IMMEDIATE');
    try{save(updated);recordResult(g,updated);db.exec('COMMIT');}
    catch(error){db.exec('ROLLBACK');throw error;}
    io.to(g.id).emit('state',visible(updated));res.json(visible(updated));
  }catch(error){res.status(409).json({error:error instanceof Error?error.message:'Cannot end this match'});}
});
function recordResult(before:Game,after:Game){
  if(after.status!=='finished'||before.status==='finished')return;
  const update=db.prepare('UPDATE profiles SET games=games+1,wins=wins+? WHERE id=?');
  for(const p of after.players)update.run((after.winnerMembers??[after.winner]).includes(p.id)?1:0,p.id);
}
app.get('/api/games',(req,res)=>{const p=requireMe(req,res);if(!p)return;const rows=db.prepare("SELECT json FROM games WHERE EXISTS (SELECT 1 FROM json_each(games.json,'$.players') AS player WHERE json_extract(player.value,'$.id')=?) ORDER BY updated DESC LIMIT 30").all(p.id) as {json:string}[];res.json(rows.map(x=>JSON.parse(x.json) as Game).map(g=>({id:g.id,status:g.status,theme:g.config.theme,size:g.config.size,players:g.players.length})));});
app.post('/api/games',(req,res)=>{const p=requireMe(req,res);if(!p)return;const id=crypto.randomBytes(6).toString('hex').toUpperCase();const g=createGame(id,p);if(req.body?.theme==='thane'||req.body?.theme==='london')g.config.theme=req.body.theme;save(g);res.json(visible(g));});
app.get('/api/games/:id/invitation',(req,res)=>{
  const p=requireMe(req,res);if(!p)return;
  const id=lobbyCode(req.params.id),g=id?getGame(id):null;
  if(!g)return res.status(404).json({error:'Invite room not found'});
  if(g.hostOnly&&p.id===g.host)return res.status(409).json({error:'This account is hosting without a player seat. Manage the game from the launcher.'});
  const seated=g.players.some(player=>player.id===p.id);
  if(!seated&&(g.status!=='lobby'||g.players.length>=g.config.maxPlayers))return res.status(409).json({error:'Lobby is full or started'});
  res.set('Cache-Control','no-store').json({id:g.id,theme:g.config.theme,status:g.status,seated});
});
app.post('/api/games/:id/join',(req,res)=>{
  const p=requireMe(req,res);if(!p)return;
  const id=lobbyCode(req.params.id),g=id?getGame(id):null;
  if(!g)return res.status(404).json({error:'Lobby not found'});
  if(g.hostOnly&&p.id===g.host)return res.status(409).json({error:'This account is hosting without a player seat.'});
  if(p.needsSetup)return res.status(409).json({error:'Save your player profile before joining the lobby.'});
  const seated=g.players.find(player=>player.id===p.id);
  if(!seated){
    if(g.status!=='lobby'||g.players.length>=g.config.maxPlayers)return res.status(409).json({error:'Lobby is full or started'});
    g.players.push(fromProfile(p));g.version++;save(g);
  }else if(g.status==='lobby'&&(seated.name!==p.name||seated.avatar!==p.avatar||seated.color!==p.color||seated.token!==p.token)){
    Object.assign(seated,{name:p.name,avatar:p.avatar,color:p.color,token:p.token});g.version++;save(g);
  }
  const state=visible(g);
  io.to(g.id).emit('state',state);res.json(state);
});
app.get('/api/games/:id',(req,res)=>{const p=requireMe(req,res);if(!p)return;const g=getGame(req.params.id.toUpperCase());if(!g||!g.players.some(x=>x.id===p.id))return res.status(404).json({error:'Game not found'});res.json(visible(g));});
const server=http.createServer(app);const io=new Server(server,{cors:{origin:(origin,done)=>done(null,!origin||origin===base||origin===publicOrigin),credentials:true}});io.use((socket,next)=>{const p=me(socket.handshake.headers.cookie);if(!p)return next(Error('Unauthorized'));socket.data.account=p.id;next();});io.on('connection',socket=>{socket.on('join',(id:string,ack?:Function)=>{const g=getGame(String(id).toUpperCase());if(!g||!g.players.some(p=>p.id===socket.data.account))return ack?.({error:'Not a player'});socket.join(g.id);io.to(g.id).emit('state',visible(g));ack?.({ok:true});});socket.on('action',(msg:{gameId:string;action:Action;requestId:string},ack?:Function)=>{try{const id=String(msg.gameId).toUpperCase();if(!socket.rooms.has(id))throw Error('Join the lobby first');const rid=String(msg.requestId||'');if(!/^[a-zA-Z0-9-]{8,80}$/.test(rid))throw Error('Invalid request ID');db.exec('CREATE TABLE IF NOT EXISTS requests(id TEXT PRIMARY KEY,response TEXT)');const old=db.prepare('SELECT response FROM requests WHERE id=?').get(socket.data.account+':'+rid) as {response:string}|undefined;if(old)return ack?.(JSON.parse(old.response));db.exec('BEGIN IMMEDIATE');try{const g=getGame(id);if(!g)throw Error('Game not found');const updated=act(g,socket.data.account,msg.action);save(updated);recordResult(g,updated);const response={ok:true,version:updated.version};db.prepare('INSERT INTO requests VALUES(?,?)').run(socket.data.account+':'+rid,JSON.stringify(response));db.exec('COMMIT');io.to(id).emit('state',visible(updated));ack?.(response);}catch(e){db.exec('ROLLBACK');throw e;}}catch(e){ack?.({error:e instanceof Error?e.message:'Action failed'});}});let leaving:string[]=[];socket.on('disconnecting',()=>{leaving=[...socket.rooms];});socket.on('disconnect',()=>{for(const room of leaving){const g=getGame(room);if(g)io.to(room).emit('state',visible(g));}});});
app.use(express.static(resolve(root,'dist')));app.get('/{*path}',(req,res)=>{if(existsSync(resolve(root,'dist','index.html')))res.sendFile(resolve(root,'dist','index.html'));else res.status(404).send('Run pnpm dev for the development UI.');});server.listen(port,'127.0.0.1',()=>console.log(`Property Nights server on http://127.0.0.1:${port}`));
