import {describe,expect,it} from 'vitest';
import {board} from './board.js';
import {parseBid} from './auction.js';
import {balance,bankPlans,bankSchedule,bankValue,bankValueDetails,charge,collectInstallments,discountRent,economy,playerWealth,pledged} from './economy.js';
import {act,constructionIssue,createGame,fromProfile,type Game,type Profile} from './game.js';

const profile=(id:string):Profile=>({id,name:id,avatar:'🎲',color:'#aabbcc',token:'car',games:0,wins:0});
function started(count=3){
  let g=createGame('WP2TEST',profile('a'));
  for(const id of ['b','c'].slice(0,count-1))g.players.push(fromProfile(profile(id)));
  g.config.banker='b';
  for(const p of g.players)g=act(g,p.id,{type:'ready'});
  return act(g,'a',{type:'start'});
}
const edition=board(40);
const title=edition[1];
function sign(g:Game,from:string,to:string,terms:unknown,note=''){
  g=act(g,from,{type:'propose',data:{to,terms,note}});
  const id=g.economy!.agreements.at(-1)!.id;
  return act(JSON.parse(JSON.stringify(g)),to,{type:'respond',data:{id,accept:true}});
}
const borrow=(g:Game,actor:string,principal:number,crossings=3)=>act(g,actor,{type:'bankLoan',data:{principal,crossings,collateral:[title.id]}});

describe('WP-2 economy',()=>{
  it('uses integer K/M amounts and enforces bid increments',()=>{
    expect(parseBid('600','K',0)).toBe(600000);
    expect(parseBid('1.2','M',600000)).toBe(1200000);
    expect(parseBid('6','M',1200000)).toBe(6000000);
    expect(()=>parseBid('6','K',0)).toThrow();
    expect(()=>parseBid('1.25','M',1200000)).toThrow();
    expect(()=>parseBid('1e6','K',0)).toThrow();
  });

  it.each([40,52] as const)('opens negotiation after the last full lap and landing resolve on the %i-space board',size=>{
    let g=started();
    g.config.size=size;
    for(const actor of ['a','b','c']){g.phase='end';g=act(g,actor,{type:'end'});}
    expect(g.phase).toBe('roll');
    expect(g.economy?.round).toBe(1);
    g.players[0].position=g.players[1].position=size-2;
    g.players[2].position=size-1;
    g.economy!.lapSteps={a:size-2,b:size-2,c:size-1};
    for(const actor of ['a','b']){
      g=act(g,actor,{type:'roll'},()=>[1,1]);
      g=act(g,actor,{type:'move'});
      expect(g.phase).toBe('end');
      g=act(g,actor,{type:'end'});
    }
    g=act(JSON.parse(JSON.stringify(g)),'c',{type:'roll'},()=>[1,1]);
    g=act(g,'c',{type:'move'});
    expect(g.economy?.lapComplete).toEqual(['a','b','c']);
    expect(g.pending?.type).toBe('purchase');
    g=act(g,'c',{type:'buy'});
    expect(g.phase).toBe('negotiation');
    expect(()=>act(g,'a',{type:'roll'})).toThrow();
    for(const actor of ['a','b'])g=act(g,actor,{type:'continue'});
    g=JSON.parse(JSON.stringify(g));
    expect(g.phase).toBe('negotiation');
    g=act(g,'c',{type:'continue'});
    expect(g.phase).toBe('end');
    expect(g.players[g.turn].id).toBe('c');
    expect(g.economy?.lapComplete).toEqual([]);
    expect(g.economy?.lapSteps).toEqual({});
  });

  it('requires physical forward travel before GO counts as a negotiation lap',()=>{
    let g=started();
    g.players[0].position=39;
    g=act(g,'a',{type:'roll'},()=>[1,1]);
    g=act(g,'a',{type:'move'});
    expect(g.players[0].cash).toBe(14_000_000);
    expect(g.economy!.lapSteps).toEqual({a:2});
    expect(g.economy!.lapComplete).toEqual([]);
  });

  it('automatically lends to the former Bank Manager without charging other players',()=>{
    let g=started();
    g.ownership[title.id]='b';
    expect(()=>borrow(g,'a',200_000)).toThrow(/collateral/);
    expect(()=>borrow(g,'b',99_000_000)).toThrow(/exceeds the collateral/);
    g=borrow(g,'b',200_000);
    expect(g.players.map(player=>player.cash)).toEqual([12_000_000,12_200_000,12_000_000]);
    expect(g.economy!.loans[0]).toMatchObject({lender:null,remaining:220_000,installments:3});
    expect(pledged(g,title.id)).toBe(true);
  });

  it.each(bankPlans)('collects exactly %s installments from a restored loan',crossings=>{
    let g=started();
    g.ownership[title.id]='a';
    const principal=200_003;
    const schedule=bankSchedule(principal,crossings);
    g=JSON.parse(JSON.stringify(borrow(g,'a',principal,crossings)));
    const before=g.players[0].cash;
    for(let i=1;i<=crossings;i++){
      collectInstallments(g,g.players[0],()=>{});
      expect(g.economy!.loans[0].remaining).toBe(i===crossings?0:schedule.total-i*schedule.regular);
    }
    expect(g.players[0].cash).toBe(before-schedule.total);
    expect(pledged(g,title.id)).toBe(false);
    collectInstallments(g,g.players[0],()=>{});
    expect(g.players[0].cash).toBe(before-schedule.total);
  });

  it('pays rent once within the overdraft floor and records full rent beyond it',()=>{
    let g=started();
    g.config.debtLimit=3_000_000;
    g.players[0].cash=10_000;
    charge(g,g.players[0],g.players[1],3_000_000,'rent',()=>{},undefined,title.id);
    expect(g.players.map(p=>p.cash)).toEqual([-2_990_000,15_000_000,12_000_000]);
    expect(g.economy!.debts).toHaveLength(0);
    charge(g,g.players[0],g.players[1],10_000,'rent',()=>{},undefined,title.id);
    expect(g.players[0].cash).toBe(-3_000_000);
    charge(g,g.players[0],g.players[1],1,'rent',()=>{},undefined,title.id);
    expect(g.players[1].cash).toBe(15_010_000);
    expect(g.economy!.debts).toMatchObject([{amount:1,property:title.id}]);
  });

  it('retires unsigned legacy bank approvals and still collects existing loans',()=>{
    let g=started();
    g.economy!.agreements.push({id:'legacy',from:'a',to:'b',terms:{kind:'bankLoan',principal:100_000,preset:'fast',collateral:[title.id]},status:'pending',note:'',signatures:['a']});
    g.economy!.loans.push({id:'old-loan',borrower:'b',lender:null,remaining:110_000,installments:3,emi:36_667,collateral:[]});
    expect(()=>act(g,'b',{type:'save'})).toThrow(/host/);
    g=act(g,'a',{type:'save'});
    expect(g.economy!.agreements[0].status).toBe('declined');
    collectInstallments(g,g.players[1],()=>{});
    expect(g.economy!.loans[0].remaining).toBe(73_333);
  });

  it('uses the current development premium and counts each asset or liability only once',()=>{
    let g=started();
    g.ownership[title.id]='a';
    g.buildings[title.id]=5;
    g=borrow(g,'a',100_000);
    const [a,b]=g.players;
    a.cash=-10_000;
    const mortgage=g.economy!.loans[0];
    g.economy!.debts.push({id:'emi',from:'a',to:null,loan:mortgage.id,reason:'installment',amount:mortgage.emi});
    g.economy!.loans.push({id:'personal',borrower:'b',lender:'a',remaining:50_000,installments:1,emi:50_000,collateral:[]});
    const value=bankValueDetails(g,title);
    expect(value).toMatchObject({baseRate:75,developmentRate:75,total:1.5*title.price!});
    expect(playerWealth(g,a)).toMatchObject({cash:-10_000,receivables:50_000,mortgages:110_000,total:value.total-70_000});
    expect(playerWealth(g,b)).toMatchObject({loans:50_000});
    g.economy!.everBought=edition.filter(s=>s.price).map(s=>s.id);
    expect(bankValueDetails(g,title)).toMatchObject({baseRate:125,developmentRate:75,total:2*title.price!});
    g.economy!.coalitions.push({id:'coalition',members:['a','b'],split:60,cash:1_000_003});
    expect(playerWealth(g,a).receivables).toBe(0);
    expect(playerWealth(g,b).loans).toBe(0);
    expect(playerWealth(g,a).total+playerWealth(g,b).total).toBe(1_000_003+2*title.price!-110_000);
  });

  it('reports why Build is unavailable using the same rule as the server action',()=>{
    let g=started();
    g.ownership[title.id]='a';
    expect(constructionIssue(g,title.id,'a')).toMatch(/color group/);
    g.ownership.whitechapel='a';
    g.players[0].cash=100_000;
    expect(constructionIssue(g,title.id,'a')).toMatch(/500K/);
    expect(()=>act(g,'a',{type:'build',data:{id:title.id}})).toThrow(/500K/);
    g.players[0].cash=12_000_000;
    g=borrow(g,'a',200_000);
    expect(constructionIssue(g,title.id,'a')).toMatch(/release this deed/);
    g.phase='negotiation';
    expect(constructionIssue(g,title.id,'a')).toMatch(/after negotiation/);
  });

  it('uses flat building bonuses and blocks a bank buyback below the reserve',()=>{
    let g=started();
    g.phase='negotiation';
    g.ownership[title.id]='a';
    for(const [level,rate] of [[0,.75],[1,1.25],[4,1.25],[5,1.5]]){
      g.buildings[title.id]=level;expect(bankValue(g,title)).toBe(title.price!*rate);
    }
    g.economy!.everBought=edition.filter(s=>s.price).map(s=>s.id);
    expect(bankValue(g,title)).toBe(title.price!*2);
    g=act(g,'a',{type:'sellBank',data:{id:title.id}});
    expect(g.players[0].cash).toBe(12000000+title.price!*2);
    expect(g.ownership[title.id]).toBeUndefined();
    expect(g.economy?.reserves?.[title.id]).toBe(title.price!*2);
    g.phase='roll';g.players[0].position=39;
    g=act(g,'a',{type:'roll'},()=>[1,1]);g=act(g,'a',{type:'move'});
    expect(g.pending?.type).toBe('auctionVote');
    for(const id of ['b','c'])g=act(g,id,{type:'voteAuction',data:{yes:true}});
    expect(()=>act(g,'a',{type:'bid',data:{value:'100',unit:'K'}})).toThrow(/reserve/);
  });

  it('enforces the private-sale cap and atomically awards an uncapped owner auction',()=>{
    let g=started();
    g.phase='negotiation';g.ownership[title.id]='a';
    const terms={kind:'sale',property:title.id,cash:title.price!*2+1,deferred:0,instalments:1};
    expect(()=>sign(g,'a','b',terms)).toThrow(/200%/);
    g=sign(g,'a','b',{...terms,cash:title.price!*2});
    expect(g.ownership[title.id]).toBe('b');
    g=act(g,'b',{type:'auctionOwned',data:{id:title.id}});
    expect(()=>act(g,'b',{type:'bid',data:{value:'1',unit:'M'}})).toThrow();
    g=act(g,'a',{type:'bid',data:{value:'4',unit:'M'}});
    g=act(g,'c',{type:'pass'});
    expect(g.ownership[title.id]).toBe('a');
    expect(g.players[0].cash).toBe(12000000+title.price!*2-4000000);
    expect(g.phase).toBe('negotiation');
  });

  it('persists signed, scoped rent discounts and collects mortgage installments on GO',()=>{
    let g=started();
    g.phase='negotiation';g.ownership[title.id]='a';
    g=borrow(g,'a',300000);
    expect(pledged(g,title.id)).toBe(true);
    expect(()=>borrow(g,'a',100000)).toThrow();
    g=sign(g,'a','c',{kind:'rent',discount:{owner:'a',payer:'c',property:title.id,percent:25,rounds:2}});
    expect(discountRent(g,20000,'c','a',title.id)).toBe(15000);
    expect(discountRent(g,20000,'b','a',title.id)).toBe(20000);
    g.economy!.round=2;
    expect(discountRent(g,20000,'c','a',title.id)).toBe(20000);
    expect(act(g,'a',{type:'finish'}).winner).not.toBe('a');
    g.phase='roll';g.players[0].position=38;
    g=act(g,'a',{type:'roll'},()=>[1,1]);g=act(g,'a',{type:'move'});
    expect(g.players[0].cash).toBe(12000000+300000+2000000-110000);
    expect(g.economy!.loans[0]).toMatchObject({remaining:220000,installments:2});
    g=act(g,'a',{type:'repay',data:{id:g.economy!.loans[0].id}});
    expect(pledged(g,title.id)).toBe(false);
  });

  it('funds a player loan and requires signed coalition settlement',()=>{
    let g=started();
    g.phase='negotiation';
    g=sign(g,'a','b',{kind:'loan',principal:2000000,borrower:'a',feePercent:0,instalments:4});
    expect(g.players[0].cash).toBe(14000000);
    expect(g.players[1].cash).toBe(10000000);
    g=sign(g,'a','c',{kind:'coalition',split:60});
    expect(balance(g,g.players[0])).toBe(26000000);
    expect(balance(g,g.players[2])).toBe(26000000);
    expect(()=>sign(g,'b','c',{kind:'coalition',split:50})).toThrow();
    expect(()=>sign(g,'a','c',{kind:'dissolve'})).toThrow();
    g=act(g,'a',{type:'repay',data:{id:g.economy!.loans[0].id}});
    g=sign(g,'a','c',{kind:'dissolve'});
    expect(g.players[0].cash).toBe(14400000);
    expect(g.players[2].cash).toBe(9600000);
  });

  it('allows recovery and overdraft before bankruptcy',()=>{
    let g=started();
    g.players[0].cash=0;g.ownership[title.id]='a';
    charge(g,g.players[0],g.players[1],1000000,'rent',()=>{});
    expect(g.players[0].bankrupt).toBe(false);
    expect(()=>act(g,'a',{type:'settleDebt'})).toThrow(/available sales/);
    g=act(g,'a',{type:'sellBank',data:{id:title.id}});
    g=act(g,'a',{type:'settleDebt'});
    expect(g.players[0].cash).toBe(-550000);
    charge(g,g.players[0],null,2000000,'tax',()=>{});
    g=act(g,'a',{type:'settleDebt'});
    expect(g.players[0].bankrupt).toBe(true);
    expect(economy(g).debts).toHaveLength(0);
  });

  it('collects a signed rent discount on landing and requires creditor consent for a reduced payment',()=>{
    let g=started();
    g.phase='negotiation';g.ownership[title.id]='b';
    g=sign(g,'b','a',{kind:'rent',discount:{owner:'b',payer:'a',property:title.id,percent:50,rounds:2}});
    g.phase='roll';g.players[0].position=39;
    g=act(g,'a',{type:'roll'},()=>[1,1]);g=act(g,'a',{type:'move'});
    expect(g.players[0].cash).toBe(14000000-10000);
    expect(g.players[1].cash).toBe(12000000+10000);
    g.players[0].cash=50000;
    charge(g,g.players[0],g.players[1],100000,'rent',()=>{});
    const debt=g.economy!.debts[0].id;
    expect(()=>sign(g,'a','c',{kind:'settlement',debt,amount:40000})).toThrow(/creditor/);
    g=sign(g,'a','b',{kind:'settlement',debt,amount:40000});
    expect(g.players[0].cash).toBe(10000);
    expect(g.players[1].cash).toBe(12050000);
    expect(g.economy!.debts).toHaveLength(0);
  });
});
