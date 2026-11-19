import assert from 'node:assert/strict';
import {io,type Socket} from 'socket.io-client';
import type {Action,Game,Profile} from '../shared/game.js';

const root=process.env.WP2_TEST_URL??'http://127.0.0.1:3001';
async function client(name:string){
  let cookie='';
  async function request(path:string,method='GET',body?:unknown){
    const response=await fetch(root+'/api'+path,{method,headers:{'Content-Type':'application/json',cookie},body:body===undefined?undefined:JSON.stringify(body)});
    if(response.headers.has('set-cookie'))cookie=response.headers.get('set-cookie')!.split(';')[0];
    const data=await response.json();
    if(!response.ok)throw Error(data.error);
    return data;
  }
  await request('/auth/dev','POST',{name});
  const profile=await request('/me') as Profile;
  const socket=io(root,{autoConnect:false,extraHeaders:{cookie},transports:['websocket']});
  await connect(socket);
  return {request,profile,socket};
}
async function connect(socket:Socket){
  await new Promise<void>((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('Socket connection timed out')),5000);
    socket.once('connect',()=>{clearTimeout(timer);resolve()});
    socket.connect();
  });
}
type Client=Awaited<ReturnType<typeof client>>;
const clients:Client[]=[];
try{
  clients.push(await client('WP2 Alice'),await client('WP2 Bob'),await client('WP2 Charlie'));
  const [a,b,c]=clients;
  const {id}=await a.request('/games','POST',{theme:'london'});
  const path='/games/'+id;
  const state=async(who:Client=b)=>await who.request(path) as Game;
  async function join(who:Client){
    const response=await who.socket.timeout(3500).emitWithAck('join',id);
    assert.equal(response.ok,true);
  }
  async function send(who:Client,action:Action,requestId=crypto.randomUUID()){
    return await who.socket.timeout(3500).emitWithAck('action',{gameId:id,action,requestId});
  }
  async function action(who:Client,type:Action['type'],data?:unknown){
    const response=await send(who,{type,data});
    assert.equal(response.ok,true,response.error);
    return response;
  }
  for(const who of [b,c])await who.request(path+'/join','POST');
  for(const who of clients)await join(who);
  await action(a,'config',{size:52});
  for(const who of clients)await action(who,'ready');
  await action(a,'start');
  let g=await state();
  assert.equal(g.config.theme,'london');
  assert.equal(g.config.size,52);
  assert.equal(g.players.length,3);

  await action(a,'roll');
  g=await state(c);
  assert.equal(g.phase,'move');
  assert.equal(g.players[0].position,0);
  assert.ok(g.lastRoll);
  const roll=g.lastRoll;
  assert.ok((await send(b,{type:'move'})).error);
  a.socket.disconnect();
  assert.equal((await state(a)).phase,'move');
  await connect(a.socket);await join(a);
  const movementId=crypto.randomUUID();
  const first=await send(a,{type:'move'},movementId);
  assert.equal(first.ok,true);
  assert.deepEqual(await send(a,{type:'move'},movementId),first);
  assert.ok((await send(a,{type:'move'})).error);
  g=await state();
  assert.equal(g.players[0].position,roll[0]+roll[1]);

  let voted=false;
  for(let attempt=0;attempt<220;attempt++){
    g=await state();
    if(g.phase==='negotiation'){
      if(voted)break;
      for(const who of clients)await action(who,'continue');
      continue;
    }
    const acting=clients.find(who=>who.profile.id===g.players[g.turn].id)!;
    if(g.pending?.type==='purchase'){
      await action(acting,'decline');
    }else if(g.pending?.type==='auctionVote'){
      for(const voter of g.pending.voters){
        if((await state()).pending?.type!=='auctionVote')break;
        await action(clients.find(who=>who.profile.id===voter)!,'voteAuction',{yes:!voted});
      }
    }else if(g.pending?.type==='auction'){
      const peers=clients.filter(who=>who!==acting);
      c.socket.disconnect();
      assert.equal((await state()).pending?.type,'auction');
      await connect(c.socket);await join(c);
      await action(acting,'bid',{value:'600',unit:'K'});
      for(const who of peers)await action(who,'pass');
      voted=true;
    }else if(g.phase==='roll')await action(acting,'roll');
    else if(g.phase==='move')await action(acting,'move');
    else if(g.phase==='end')await action(acting,'end');
  }
  g=await state();
  assert.equal(g.phase,'negotiation');
  assert.equal(g.economy?.lapComplete?.length,clients.length);
  assert.ok(voted,'No bank auction was exercised');

  await action(a,'propose',{to:b.profile.id,terms:{kind:'loan',principal:1_200_000,instalments:6,feePercent:0,borrower:b.profile.id}});
  b.socket.disconnect();
  g=await state(c);
  assert.equal(g.phase,'negotiation');
  const agreement=g.economy!.agreements.at(-1)!;
  assert.equal(agreement.status,'pending');
  await connect(b.socket);await join(b);
  await action(b,'respond',{id:agreement.id,accept:true});
  await action(c,'chat',{text:'WP-2 table check'});
  for(const who of clients)await action(who,'continue');
  g=await state(a);
  assert.ok(g.phase==='end'||g.phase==='roll');
  assert.equal(g.economy!.agreements.at(-1)!.signatures.length,2);
  assert.equal(g.economy!.loans[0].remaining,1_200_000);
  assert.equal(g.economy!.chat.at(-1)!.text,'WP-2 table check');
  assert.deepEqual((await state(c)).economy,g.economy);
  console.log('WP-2 three-client smoke passed',id,'movement/reconnect, duplicate rejection, vote, K bid, negotiation/reconnect, saved loan and chat.');
}finally{
  for(const who of clients)who.socket.disconnect();
}
