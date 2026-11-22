import {expect,it} from 'vitest';
import {act,createGame,fromProfile,type Game,type Profile} from './game.js';
import {charge,discountRent,pledged,sellToBank} from './economy.js';

const profile=(id:string):Profile=>({id,name:id,avatar:'⭐',color:'#996632',token:'car',games:0,wins:0});
function setup(){
  let g=createGame('WP3',profile('a'));
  for(const id of ['b','c'])g.players.push(fromProfile(profile(id)));
  for(const p of g.players)g=act(g,p.id,{type:'ready'});
  g=act(g,'a',{type:'start'});
  g.phase='negotiation';
  g.ownership['old-kent']='a';
  g.ownership['whitechapel']='b';
  return g;
}
function offer(g:Game,from:string,to:string,terms:unknown){return act(g,from,{type:'propose',data:{to,terms}})}
function sign(g:Game,from:string,to:string,terms:unknown){
  g=offer(g,from,to,terms);
  return act(g,to,{type:'respond',data:{id:g.economy!.agreements.at(-1)!.id,accept:true}});
}

it('charges only valid initiations, keeps counteroffers in the same thread and rejects stale signatures',()=>{
  let g=setup();
  expect(()=>offer(g,'a','b',{kind:'combined',give:{property:'whitechapel'},receive:{cash:450000}})).toThrow(/unavailable/);
  expect(g.economy!.initiations).toBeUndefined();
  g=offer(g,'a','b',{kind:'combined',receive:{property:'whitechapel'},give:{cash:600000}});
  const original=g.economy!.agreements.at(-1)!;
  g=act(g,'b',{type:'respond',data:{id:original.id,counter:{terms:{kind:'combined',give:{property:'whitechapel'},receive:{cash:650000}}}}});
  const revision=g.economy!.agreements.at(-1)!;
  expect(revision).toMatchObject({thread:original.thread,revision:2,signatures:['b']});
  expect(g.economy!.initiations).toEqual({a:1});
  expect(()=>act(g,'b',{type:'respond',data:{id:original.id,accept:true}})).toThrow();
  expect(g.ownership.whitechapel).toBe('b');
  g=act(JSON.parse(JSON.stringify(g)),'a',{type:'respond',data:{id:revision.id,accept:true}});
  expect(g.ownership.whitechapel).toBe('a');
  expect(g.players[0].cash).toBe(11350000);
  expect(()=>act(g,'a',{type:'respond',data:{id:revision.id,accept:true}})).toThrow();
  for(const cash of [200000,300000])g=offer(g,'a','b',{kind:'combined',give:{cash}});
  expect(()=>offer(g,'a','b',{kind:'combined',give:{cash:400000}})).toThrow(/three initiations/);
});

it('allows a player to withdraw readiness until every active player has voted',()=>{
  let g=setup();
  g=act(g,'a',{type:'continue'});
  g=act(g,'a',{type:'continue',data:{ready:false}});
  g=act(g,'b',{type:'continue'});
  g=act(g,'c',{type:'continue'});
  expect(g.phase).toBe('negotiation');
  expect(act(g,'a',{type:'continue'}).phase).toBe('roll');
});

it('exchanges two deeds only after the recipient signs, with price and buildings intact',()=>{
  let g=setup();
  g.buildings['old-kent']=2;
  g=offer(g,'a','b',{kind:'combined',give:{cash:0,property:'old-kent'},receive:{cash:0,property:'whitechapel'}});
  const offerId=g.economy!.agreements.at(-1)!.id;
  expect(g.ownership).toMatchObject({'old-kent':'a',whitechapel:'b'});
  expect(()=>act(g,'c',{type:'respond',data:{id:offerId,accept:true}})).toThrow();
  g=act(g,'b',{type:'respond',data:{id:offerId,accept:true}});
  expect(g.ownership).toMatchObject({'old-kent':'b',whitechapel:'a'});
  expect(g.players.map(player=>player.cash)).toEqual([12_000_000,12_000_000,12_000_000]);
  expect(g.buildings['old-kent']).toBe(2);
});

it('counters two-for-one as one-for-two and transfers every deed and a separate secured loan atomically',()=>{
  let g=setup();
  g.ownership.whitechapel='a';
  g.ownership.rail1='b';
  g.ownership.bow='b';
  const terms={kind:'combined',give:{properties:['old-kent','whitechapel']},receive:{properties:['rail1']}};
  expect(()=>offer(g,'a','b',{...terms,give:{properties:['old-kent','old-kent']}})).toThrow(/only once/);
  g=offer(g,'a','b',terms);
  const original=g.economy!.agreements.at(-1)!;
  const loan={borrower:'b',principal:200_000,feePercent:20,instalments:4,collateral:['bow']};
  g=act(g,'b',{type:'respond',data:{id:original.id,counter:{terms:{...terms,give:terms.receive,receive:{...terms.give,cash:300_000},loan}}}});
  expect(g.ownership).toMatchObject({'old-kent':'a',whitechapel:'a',rail1:'b',bow:'b'});
  const id=g.economy!.agreements.at(-1)!.id;
  const unavailable=act(g,'a',{type:'bankLoan',data:{principal:100_000,crossings:3,collateral:['old-kent']}});
  expect(()=>act(unavailable,'a',{type:'respond',data:{id,accept:true}})).toThrow(/unavailable/);
  expect(unavailable.ownership).toEqual(g.ownership);
  g=act(JSON.parse(JSON.stringify(g)),'a',{type:'respond',data:{id,accept:true}});
  expect(g.ownership).toMatchObject({'old-kent':'b',whitechapel:'b',rail1:'a',bow:'b'});
  expect(g.economy!.loans[0]).toMatchObject({lender:'a',borrower:'b',remaining:240_000,installments:4,collateral:['bow']});
  expect(g.players.map(p=>p.cash)).toEqual([11_500_000,12_500_000,12_000_000]);
});

it('applies a signed discount before splitting collected rent without increasing the money supply',()=>{
  let g=setup();
  const property='old-kent';
  g=sign(g,'a','b',{kind:'combined',give:{},receive:{},share:{property,owner:'a',recipient:'b',percent:20,rounds:3,category:'rent'}});
  g=sign(g,'a','c',{kind:'rent',discount:{owner:'a',payer:'c',property,percent:30,rounds:3}});
  const discounted=discountRent(g,1_000_000,'c','a',property);
  expect(discounted).toBe(700_000);
  charge(g,g.players[2],g.players[0],discounted,'rent',()=>{},undefined,property);
  expect(g.players.map(p=>p.cash)).toEqual([12_560_000,12_140_000,11_300_000]);
  expect(g.players.reduce((n,p)=>n+p.cash,0)).toBe(36_000_000);
});

it('splits gross proceeds once and releases a separate secured player loan on repayment',()=>{
  let g=setup();
  const property='old-kent';
  g=sign(g,'a','b',{kind:'revenue',share:{property,owner:'a',recipient:'b',percent:20,rounds:3,category:'proceeds'}});
  g=sign(g,'b','c',{kind:'loan',borrower:'b',principal:200_000,interestRate:25,instalments:3,collateral:['whitechapel']});
  expect(pledged(g,'whitechapel')).toBe(true);
  expect(g.economy!.loans[0].remaining).toBe(250000);
  expect(()=>sellToBank(g,g.players[1],'whitechapel',()=>{})).toThrow();
  g=act(g,'b',{type:'repay',data:{id:g.economy!.loans[0].id}});
  expect(pledged(g,'whitechapel')).toBe(false);
  sellToBank(g,g.players[0],property,()=>{});
  expect(g.players[0].cash).toBe(12_360_000);
  expect(g.players[1].cash).toBe(12_040_000);
  expect(g.economy!.endedShares).toHaveLength(1);
});
