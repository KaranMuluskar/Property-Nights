import type {Preferences} from './profileOptions.js';
import {eventCards,type EventDeck} from './eventCards.js';
import {
  balance,bankValue,changeCash,charge,collectInstallments,deed,discountRent,earlyRepay,economy,
  creditPropertyIncome,endPropertyShares,executeAgreement,groupOf,lookupPlayer,mortgaged,normalizeTerms,pledged,recordPurchase,sameUnit,sellToBank,settleDebt,
  INITIATIONS_PER_SESSION,issueBankLoan,retireBankApprovals,type Agreement,type Economy
} from './economy.js';
import {parseBid,type Auction,type AuctionVote} from './auction.js';
import {board,money,name,type Size,type Theme,type Space} from './board.js';
export type Profile={preferences?:Preferences;needsSetup?:boolean;id:string;name:string;avatar:string;photo?:string;color:string;token:string;games:number;wins:number};
export type Player={id:string;name:string;avatar:string;photo?:string;color:string;token:string;cash:number;position:number;jail:number;freeCard:number;bankrupt:boolean;ready:boolean;connected:boolean};
export type Config={size:Size;theme:Theme;startingBalance:number;goReward:number;incomeTax:number;superTax:number;debtLimit:number;ending:'host'|'rounds'|'sellout';finalRound:number;banker:string;maxPlayers:number};
export type Pending={type:'purchase';space:number}|AuctionVote|Auction|null;
export type Game={id:string;host:string;hostOnly?:boolean;status:'lobby'|'playing'|'finished';config:Config;players:Player[];turn:number;phase:'roll'|'move'|'resolve'|'end'|'negotiation';economy?:Economy;winnerMembers?:string[];pending:Pending;lastRoll:[number,number]|null;doubles:number;extraRoll:boolean;ownership:Record<string,string>;buildings:Record<string,number>;history:string[];historySequence?:number;deck:number;eventDecks?:Record<EventDeck,number>;winner:string|null;version:number};
export const defaultConfig:Config={size:40,theme:'thane',startingBalance:12000000,goReward:2000000,incomeTax:2000000,superTax:1000000,debtLimit:2_000_000,ending:'host',finalRound:12,banker:'',maxPlayers:10};
export function createGame(id:string,host:Profile):Game{return {id,host:host.id,status:'lobby',config:{...defaultConfig,banker:host.id},players:[fromProfile(host)],turn:0,phase:'roll',pending:null,lastRoll:null,doubles:0,extraRoll:false,ownership:{},buildings:{},history:[],deck:0,winner:null,version:0};}
export function fromProfile(p:Profile):Player{return{id:p.id,name:p.name,avatar:p.avatar,color:p.color,token:p.token,cash:0,position:0,jail:0,freeCard:0,bankrupt:false,ready:false,connected:false};}
const note=(g:Game,s:string)=>{g.history.unshift(s);g.history=g.history.slice(0,80);g.historySequence=(g.historySequence??0)+1;};
const active=(g:Game)=>g.players[g.turn];
const spaces=(g:Game)=>board(g.config.size);
export const asset=(s:Space)=>['property','rail','utility'].includes(s.kind);
export function ownedGroup(g:Game,s:Space){
  const owner=g.ownership[s.id];
  if(!s.group||!owner)return false;
  return spaces(g).filter(x=>x.group===s.group).every(x=>{
    const peer=g.ownership[x.id];
    return Boolean(peer)&&sameUnit(g,owner,peer);
  });
}
export function rent(g:Game,s:Space,dice:number){if(s.kind==='property'){const level=g.buildings[s.id]||0;return level? s.rents![level] :s.rents![0]*(ownedGroup(g,s)?2:1);}if(s.kind==='rail'){const n=spaces(g).filter(x=>x.kind==='rail'&&g.ownership[x.id]===g.ownership[s.id]).length;return [0,250000,500000,1000000,2000000][n];}if(s.kind==='utility'){const n=spaces(g).filter(x=>x.kind==='utility'&&g.ownership[x.id]===g.ownership[s.id]).length;return dice*([0,40000,100000,140000,180000][n]);}return 0;}
function deedConstructionIssue(g:Game,id:string,playerId:string){
  const deed=spaces(g).find(space=>space.id===id);
  const player=g.players.find(p=>p.id===playerId);
  if(!player||deed?.kind!=='property'||g.ownership[id]!==playerId)return 'Choose a property you own.';
  if(pledged(g,id))return 'Repay the secured loan to release this deed.';
  if(!ownedGroup(g,deed))return 'Complete the color group first.';
  const level=g.buildings[id]??0;
  if(level>=5)return 'This property already has a hotel.';
  if(spaces(g).some(peer=>peer.group===deed.group&&(g.buildings[peer.id]??0)<level))return 'Build evenly across the color group first.';
  if(balance(g,player)<deed.houseCost!)return 'Insufficient cash. The next upgrade costs '+money(deed.houseCost!)+'.';
}
export function canBuild(g:Game,id:string,playerId:string){return !deedConstructionIssue(g,id,playerId)}
export function constructionIssue(g:Game,id:string,playerId:string){
  if(g.status!=='playing')return 'Construction is available during a match.';
  if(g.phase==='negotiation'||g.pending?.type==='auction'&&g.pending.seller)return 'Construction resumes after negotiation.';
  if(active(g).id!==playerId)return 'Wait for your turn.';
  if(g.economy?.debts.some(debt=>sameUnit(g,debt.from,playerId)))return 'Resolve outstanding payments before building.';
  if(g.phase!=='roll'&&g.phase!=='end')return 'Resolve your roll and landing before building.';
  return deedConstructionIssue(g,id,playerId);
}
function pay(g:Game,from:Player,to:Player|null,amount:number,reason:string){
  charge(g,from,to,amount,reason,text=>note(g,text));
}
function payGo(g:Game,p:Player){
  changeCash(g,p,g.config.goReward);
  note(g,`${p.name} passed GO and received ${g.config.goReward.toLocaleString()}.`);
  collectInstallments(g,p,text=>note(g,text));
}
function advance(g:Game,p:Player,steps:number){
  const next=p.position+steps;
  const e=economy(g),laps=e.lapSteps??={},completed=e.lapComplete??=[];
  const walked=Object.hasOwn(laps,p.id)?laps[p.id]:0;
  if(next>=g.config.size&&walked+g.config.size-p.position>=g.config.size&&!completed.includes(p.id)){
    completed.push(p.id);
    note(g,`${p.name} completed their negotiation lap.`);
  }
  Object.defineProperty(laps,p.id,{value:Math.min(g.config.size,walked+steps),enumerable:true,writable:true,configurable:true});
  p.position=next%g.config.size;
  if(next>=g.config.size)payGo(g,p);
}
function sendToJail(g:Game,p:Player){
  p.position=spaces(g).findIndex(s=>s.kind==='jail');
  p.jail=3;
  g.extraRoll=false;
}
export const auctionMajority=(voters:number)=>Math.floor(voters/2)+1;
function offerAuctionVote(g:Game,space:number,landingPlayer:string){
  const voters=g.players.filter(p=>!p.bankrupt&&p.id!==landingPlayer).map(p=>p.id);
  if(voters.length===0){g.pending=null;g.phase='end';return;}
  const yesRequired=auctionMajority(voters.length);
  g.pending={type:'auctionVote',space,voters,yesRequired,votes:{}};
  g.phase='resolve';
  note(g,`Auction vote for ${name(spaces(g)[space],g.config.theme)}. ${yesRequired} of ${voters.length} Yes votes needed.`);
}

function castAuctionVote(g:Game,actor:string,yes:unknown){
  const vote=g.pending;
  if(vote?.type!=='auctionVote'||!vote.voters.includes(actor)||Object.hasOwn(vote.votes,actor)||typeof yes!=='boolean'){
    throw Error('You cannot vote on this auction');
  }
  vote.votes[actor]=yes;
  const ballots=Object.values(vote.votes);
  const support=ballots.filter(Boolean).length;
  vote.yesRequired=auctionMajority(vote.voters.length);
  const approved=support>=vote.yesRequired;
  if(!approved&&support+vote.voters.length-ballots.length>=vote.yesRequired)return;
  g.pending=approved?{type:'auction',space:vote.space,bid:0,leader:null,passed:[]}:null;
  g.phase=approved?'resolve':'end';
  note(g,`Auction ${approved?'approved':'rejected'} for ${name(spaces(g)[vote.space],g.config.theme)} (${support}/${vote.voters.length} Yes).`);
}

function recordRoll(g:Game,p:Player,dice:[number,number]){
  const [d1,d2]=dice;
  if(!dice.every(d=>Number.isInteger(d)&&d>=1&&d<=6))throw Error('Invalid server dice');
  g.lastRoll=dice;
  const doubles=d1===d2;
  g.extraRoll=d1===6&&d2===6;
  g.phase='end';
  note(g,`${p.name} rolled ${d1} + ${d2} = ${d1+d2}.`);
  if(p.jail){
    if(doubles){p.jail=0;g.extraRoll=false;note(g,`${p.name} rolled doubles and left jail.`);}
    else{
      p.jail--;
      if(p.jail){note(g,`${p.name} remains in jail.`);return;}
      pay(g,p,null,500000,'jail release');
      if(p.bankrupt){finishIfNeeded(g);return;}
    }
  }
  g.doubles=doubles?g.doubles+1:0;
  if(g.doubles>=3){
    sendToJail(g,p);
    note(g,`${p.name} rolled three doubles and went to jail.`);
    return;
  }
  g.phase='move';
}

function drawEventCard(g:Game,p:Player,deck:EventDeck){
  // Existing saves carried one cursor for the old eight-card rotation.
  const legacyCursor=g.deck%8;
  const cursors=g.eventDecks??={chance:legacyCursor,community:legacyCursor};
  const cards=eventCards[deck];
  const index=cursors[deck]%cards.length;
  const card=cards[index];
  cursors[deck]=(index+1)%cards.length;
  const label=deck==='chance'?'Chance':'Community Chest';
  note(g,`${p.name} drew ${label}: ${card.text}`);
  switch(card.effect){
    case 'go':p.position=0;payGo(g,p);break;
    case 'jail':sendToJail(g,p);break;
    case 'jailPass':p.freeCard++;break;
    case 'cash':
      if(card.amount>0)changeCash(g,p,card.amount);
      else pay(g,p,null,-card.amount,label);
      break;
  }
}

function rentQuote(g:Game,p:Player,s:Space,dice:number){
  const owner=g.ownership[s.id];
  if(!owner||sameUnit(g,p.id,owner)||mortgaged(g,s.id))return;
  const receiver=g.players.find(player=>player.id===owner);
  if(!receiver)return;
  const original=rent(g,s,dice);
  const amount=discountRent(g,original,p.id,owner,s.id);
  if(amount>0)return {receiver,original,amount};
}

export function pendingRentQuote(g:Game,p:Player){
  if(g.phase!=='move'||g.players[g.turn]?.id!==p.id||!g.lastRoll)return;
  const steps=g.lastRoll[0]+g.lastRoll[1];
  const next=p.position+steps;
  const space=spaces(g)[next%g.config.size];
  const quote=rentQuote(g,p,space,steps);
  if(!quote)return;
  let cash=balance(g,p);
  if(next>=g.config.size){
    const afterGo=structuredClone(g),borrower=afterGo.players[g.turn];
    payGo(afterGo,borrower);
    cash=balance(afterGo,borrower);
  }
  const projected=cash-quote.amount;
  return {space,amount:quote.amount,projected,shortfall:Math.max(0,-g.config.debtLimit-projected)};
}

function land(g:Game,p:Player,dice:number){
  const s=spaces(g)[p.position];
  if(asset(s)){
    if(!g.ownership[s.id]){
      if(balance(g,p)<s.price!||economy(g).resale.includes(s.id)){
        offerAuctionVote(g,p.position,p.id);
        return;
      }
      g.pending={type:'purchase',space:p.position};
      g.phase='resolve';
      note(g,p.name+' may buy '+name(s,g.config.theme)+'.');
    }else{
      const quote=rentQuote(g,p,s,dice);
      if(!quote)return;
      const title=name(s,g.config.theme);
      if(quote.amount<quote.original)note(g,title+' · original rent '+money(quote.original)+' · discount '+money(quote.original-quote.amount)+' · due '+money(quote.amount)+'.');
      charge(g,p,quote.receiver,quote.amount,title,text=>note(g,text),undefined,s.id);
    }
  }else if(s.kind==='jail'){
    note(g,p.name+' is just visiting jail.');
  }else if(s.kind==='gotojail'){
    sendToJail(g,p);
    note(g,p.name+' went to jail.');
  }else if(s.kind==='incomeTax'||s.kind==='superTax'){
    pay(g,p,null,s.kind==='incomeTax'?g.config.incomeTax:g.config.superTax,name(s,g.config.theme));
  }else if(s.kind==='event'){
    drawEventCard(g,p,s.event==='community'?'community':'chance');
  }
}
function next(g:Game){
  const e=economy(g),player=active(g);
  if(!e.roundTurns.includes(player.id))e.roundTurns.push(player.id);
  let tried=0;
  do{g.turn=(g.turn+1)%g.players.length;tried++;}while(active(g).bankrupt&&tried<g.players.length);
  g.phase='roll';g.pending=null;g.lastRoll=null;g.doubles=0;g.extraRoll=false;
  if(g.players.some(p=>!p.bankrupt&&!e.roundTurns.includes(p.id)))return;
  e.round++;
  e.roundTurns=[];
}
function beginLapNegotiation(g:Game){
  if(g.status!=='playing'||g.pending||(g.phase!=='roll'&&g.phase!=='end'))return;
  const e=economy(g),players=g.players.filter(p=>!p.bankrupt);
  if(e.debts.length||players.length<2||players.some(p=>!e.lapComplete?.includes(p.id)))return;
  e.afterNegotiation=g.phase;
  g.phase='negotiation';e.ready=[];e.initiations={};
  note(g,'Negotiation opened after every active player completed a lap.');
}
function finishIfNeeded(g:Game,manual=false){
  if(g.status!=='playing')return;
  const e=economy(g);
  const activePlayers=g.players.filter(p=>!p.bankrupt);
  const units=new Map<string,Player[]>();
  for(const p of activePlayers){
    const key=groupOf(g,p.id)?.id??p.id;
    const unit=units.get(key)??[];
    unit.push(p);units.set(key,unit);
  }
  const ended=g.config.ending==='rounds'&&e.round>=g.config.finalRound||
    g.config.ending==='sellout'&&spaces(g).filter(asset).every(s=>e.everBought.includes(s.id));
  if(manual&&g.config.ending!=='host'&&!ended)throw Error('The selected ending condition has not been reached');
  if(!manual&&!ended&&(units.size>1||!g.players.some(p=>p.bankrupt)))return;
  if(g.pending||e.debts.length||e.agreements.some(a=>a.status==='pending')){
    if(manual)throw Error('Resolve open votes, transactions, and debts first');
    return;
  }
  const ranked=[...units.values()].map(players=>{
    const ids=players.map(p=>p.id);
    const titles=spaces(g).filter(s=>ids.includes(g.ownership[s.id]));
    return {ids,cash:balance(g,players[0]),count:titles.length,value:titles.reduce((sum,s)=>sum+bankValue(g,s),0)};
  }).filter(unit=>unit.cash>=0&&!e.loans.some(loan=>loan.remaining>0&&unit.ids.includes(loan.borrower)));
  ranked.sort((a,b)=>b.count-a.count||b.cash-a.cash||b.value-a.value);
  if(!ranked.length&&units.size){
    if(manual)throw Error('No solvent player or coalition is eligible to win');
    return;
  }
  g.status='finished';
  g.winnerMembers=ranked[0]?.ids??[];
  g.winner=g.winnerMembers[0]??null;
  const winners=g.winnerMembers.map(id=>g.players.find(p=>p.id===id)?.name).join(' & ');
  note(g,winners?`${winners} won by deeds, then cash and asset value.`:'Match ended without a winner.');
}

function beginAgreement(g:Game,p:Player,data:any,previous?:Agreement){
  const e=economy(g),to=lookupPlayer(g,previous?.from??String(data?.to??''));
  if(p.id===to.id)throw Error('Choose another player');
  if(e.agreements.filter(a=>a.status==='pending').length>=40)throw Error('Resolve existing proposals first');
  const terms=normalizeTerms(g,p.id,to.id,data?.terms);
  if(g.phase!=='negotiation'&&!e.debts.length)throw Error('Wait for negotiations or a recovery session');
  const message=String(data?.note??'').trim().slice(0,320);
  if(terms.kind==='adjustment'&&!message)throw Error('Banker corrections require an explanation');
  const id=`agreement:${g.version}`;
  const agreement:Agreement={id,from:p.id,to:to.id,terms,note:message,signatures:[p.id],status:'pending',thread:previous?.thread??previous?.id??id,revision:(previous?.revision??(previous?1:0))+1};
  if(!previous&&e.agreements.some(a=>a.status==='pending'&&a.from===p.id&&a.to===to.id&&a.note===message&&JSON.stringify(a.terms)===JSON.stringify(terms))){
    throw Error('That offer is already pending');
  }
  // Verify current funds, title ownership and collateral before consuming an initiation.
  executeAgreement(structuredClone(g),structuredClone(agreement));
  if(previous)previous.status='superseded';
  else if(g.phase==='negotiation'){
    const used=e.initiations??={};
    if((used[p.id]??0)>=INITIATIONS_PER_SESSION)throw Error('You have used all three initiations this session');
    used[p.id]=(used[p.id]??0)+1;
  }
  e.agreements.push(agreement);
  e.ready=[];
  note(g,`${p.name} signed and sent a ${previous?'counteroffer':'proposal'} to ${to.name}.`);
}
function respondToAgreement(g:Game,p:Player,data:any){
  const e=economy(g),agreement=e.agreements.find(a=>a.id===data?.id&&a.status==='pending');
  if(!agreement||(agreement.to!==p.id&&agreement.from!==p.id))throw Error('Agreement unavailable');
  if(data?.counter){
    if(agreement.to!==p.id)throw Error('Only the recipient can counter this revision');
    beginAgreement(g,p,data.counter,agreement);
    return;
  }
  if(data?.accept===false){
    agreement.status='declined';
    note(g,`${p.name} closed the proposal.`);
    return;
  }
  if(agreement.to!==p.id||data?.accept!==true)throw Error('Only the recipient may countersign');
  executeAgreement(g,agreement,text=>note(g,text));
  agreement.signatures.push(p.id);
  e.ready=[];
  if(agreement.terms.kind==='adjustment'){
    note(g,`Banker correction for ${p.name}: ${money(agreement.terms.amount)}. ${agreement.note}`);
  }else note(g,`${p.name} signed the ${agreement.terms.kind} agreement.`);
}
export type Action={type:'ready'|'config'|'start'|'roll'|'move'|'buy'|'decline'|'voteAuction'|'bid'|'pass'|'build'|'end'|'useCard'|'finish'|'chat'|'continue'|'sellBank'|'auctionOwned'|'propose'|'respond'|'repay'|'settleDebt'|'bankLoan'|'save';data?:any};
function startMatch(g:Game,actor:string){
  if(g.host!==actor)throw Error('Host only');
  if(g.status!=='lobby'||g.players.length<2||g.players.some(p=>!p.ready))throw Error('Need 2–10 ready players');
  g.status='playing';
  for(const p of g.players){p.cash=g.config.startingBalance;p.position=0;p.jail=0;}
  note(g,'The match begins.');
}
export function act(source:Game,actor:string,a:Action,rollDice=()=>[1+Math.floor(Math.random()*6),1+Math.floor(Math.random()*6)] as [number,number]):Game{const g:Game=structuredClone(source);
 if(!g.economy){const initialized=economy(g);initialized.everBought=Object.keys(g.ownership);}
 const e=economy(g);
 retireBankApprovals(g);
 if(a.type==='save'){
   if(g.host!==actor)throw Error('Only the host can save this match');
   return g;
 }
 if(a.type==='start'){startMatch(g,actor);g.version++;return g;}
 if(a.type==='finish'){
   if(g.host!==actor)throw Error('Host only');
   if(g.status!=='playing')throw Error('No active match');
   finishIfNeeded(g,true);g.version++;return g;
 }
 const p=g.players.find(x=>x.id===actor);if(!p)throw Error('Not in this lobby');const requireTurn=()=>{if(active(g).id!==actor)throw Error('Wait for your turn');};const requireHost=()=>{if(g.host!==actor)throw Error('Host only');};
 const indebted=()=>e.debts.some(d=>sameUnit(g,d.from,p.id));
 const requireMarket=()=>{if(p.bankrupt||(g.phase!=='negotiation'&&!e.debts.length))throw Error('Wait for negotiations or a recovery session');};
 const requireClear=()=>{if(indebted())throw Error('Resolve outstanding obligations first');};
 if(g.status!=='playing'&&!['ready','config','start','chat'].includes(a.type))throw Error('The match has finished');
 if(p.bankrupt&&a.type!=='chat'&&a.type!=='end')throw Error('Bankrupt players cannot transact');
 if(a.type==='ready'){if(g.status!=='lobby')throw Error('Match already started');p.ready=!p.ready;}
 else if(a.type==='config'){requireHost();if(g.status!=='lobby')throw Error('Match already started');const x=a.data||{};if(x.size===40||x.size===52)g.config.size=x.size;if(x.theme==='thane'||x.theme==='london')g.config.theme=x.theme;if([2_000_000,3_000_000,4_000_000,5_000_000].includes(x.debtLimit))g.config.debtLimit=x.debtLimit;

 if(['host','rounds','sellout'].includes(x.ending))g.config.ending=x.ending;
 if([6,9,12,15,18,24].includes(x.finalRound))g.config.finalRound=x.finalRound;if([12000000,15000000].includes(x.startingBalance))g.config.startingBalance=x.startingBalance;if([0,500000,1000000,2000000,3000000,5000000].includes(x.incomeTax))g.config.incomeTax=x.incomeTax;if([0,500000,1000000,2000000,3000000,5000000].includes(x.superTax))g.config.superTax=x.superTax;if(Number.isInteger(x.maxPlayers)&&x.maxPlayers>=2&&x.maxPlayers<=10&&x.maxPlayers>=g.players.length)g.config.maxPlayers=x.maxPlayers;if(g.players.some(q=>q.id===x.banker))g.config.banker=x.banker;}
 else if(a.type==='roll'){
   requireTurn();
   if(g.status!=='playing'||g.phase!=='roll')throw Error('Cannot roll now');
   requireClear();
   recordRoll(g,p,rollDice());
 }
 else if(a.type==='move'){
   requireTurn();
   if(g.status!=='playing'||g.phase!=='move'||!g.lastRoll||p.bankrupt)throw Error('No movement is pending');
   requireClear();
   const steps=g.lastRoll[0]+g.lastRoll[1];
   g.phase='end';
   advance(g,p,steps);
   land(g,p,steps);
   finishIfNeeded(g);
 }
 else if(a.type==='buy'){requireTurn();if(g.pending?.type!=='purchase')throw Error('No pending deed');const s=spaces(g)[g.pending.space];requireClear();if(g.ownership[s.id]||balance(g,p)<s.price!||e.resale.includes(s.id))throw Error('Cannot afford this deed');pay(g,p,null,s.price!,'purchase');g.ownership[s.id]=p.id;recordPurchase(g,s.id);g.pending=null;g.phase='end';note(g,`${p.name} bought ${name(s,g.config.theme)}.`);}
 else if(a.type==='decline'){
   requireTurn();
   if(g.pending?.type!=='purchase')throw Error('No pending deed');
   offerAuctionVote(g,g.pending.space,p.id);
 }
 else if(a.type==='voteAuction'){castAuctionVote(g,actor,a.data?.yes);}
 else if(a.type==='bid'||a.type==='pass'){
   const auction=g.pending;
   if(auction?.type!=='auction')throw Error('No auction');
   if(p.bankrupt||auction.seller&&sameUnit(g,p.id,auction.seller)||auction.passed.includes(actor))throw Error('Not eligible');
   const space=spaces(g)[auction.space];
   if(a.type==='bid'){
     const bid=parseBid(a.data?.value,a.data?.unit,auction.bid);
     if(bid>balance(g,p)||indebted())throw Error('Bid must fit your available cash');
     if(!auction.seller&&e.resale.includes(space.id)&&bid<Math.max(bankValue(g,space),e.reserves?.[space.id]??0))throw Error('Bid must meet the bank resale reserve');
     auction.bid=bid;auction.leader=actor;
     note(g,`${p.name} bids ${money(bid)}.`);
   }else{
     if(auction.leader===actor)throw Error('The leading bidder cannot pass');
     auction.passed.push(actor);
     note(g,`${p.name} passes.`);
   }
   const bidders=g.players.filter(x=>!x.bankrupt&&!(auction.seller&&sameUnit(g,x.id,auction.seller))&&!auction.passed.includes(x.id));
   const units=new Set(bidders.map(x=>groupOf(g,x.id)?.id??x.id));
   if((auction.leader&&units.size===1)||!bidders.length){
     if(auction.leader){
       const winner=lookupPlayer(g,auction.leader),seller=auction.seller?lookupPlayer(g,auction.seller):null;
       if(balance(g,winner)<auction.bid||seller&&(g.ownership[space.id]!==seller.id||pledged(g,space.id)))throw Error('The auction terms changed');
       changeCash(g,winner,-auction.bid);
       if(seller){creditPropertyIncome(g,seller,auction.bid,space.id,'proceeds',text=>note(g,text));endPropertyShares(g,space.id);}
       g.ownership[space.id]=winner.id;
       recordPurchase(g,space.id);
       note(g,`${winner.name} won ${name(space,g.config.theme)}.`);
     }
     g.pending=null;
     g.phase=auction.seller?'negotiation':'end';
   }
 }
 else if(a.type==='build'){
   const id=String(a.data?.id),issue=constructionIssue(g,id,actor);
   if(issue)throw Error(issue);
   const s=spaces(g).find(space=>space.id===id)!;
   pay(g,p,null,s.houseCost!,'construction');g.buildings[id]=(g.buildings[id]??0)+1;note(g,`${p.name} built on ${name(s,g.config.theme)}.`);
 }
 else if(a.type==='end'){requireTurn();requireClear();if(g.phase!=='end'||g.pending)throw Error('Resolve your turn first');if(g.extraRoll&&!p.bankrupt){g.phase='roll';g.extraRoll=false;g.lastRoll=null;}else next(g);finishIfNeeded(g);}
 else if(a.type==='useCard'){requireTurn();if(!p.jail||!p.freeCard||g.phase!=='roll')throw Error('No jail release card available');p.freeCard--;p.jail=0;note(g,`${p.name} used a jail release card.`);}
 else if(a.type==='continue'){
   if(g.phase==='negotiation'&&a.data?.ready===false){
     e.ready=e.ready.filter(id=>id!==actor);
     g.version++;
     return g;
   }
   if(g.phase!=='negotiation'||g.pending||e.debts.length||e.agreements.some(a=>a.status==='pending'))throw Error('Resolve pending transactions first');
   if(!e.ready.includes(actor))e.ready.push(actor);
   if(g.players.every(x=>x.bankrupt||e.ready.includes(x.id))){
     g.phase=e.afterNegotiation??'roll';e.ready=[];e.lapSteps={};e.lapComplete=[];
     delete e.afterNegotiation;
     note(g,'All active players are ready. Regular turns resume.');
   }
 }
 else if(a.type==='sellBank'){
   requireMarket();
   if(g.pending?.type==='auction')throw Error('Finish the active auction first');
   sellToBank(g,p,String(a.data?.id),text=>note(g,text));e.ready=[];
 }
 else if(a.type==='auctionOwned'){
   if(g.phase!=='negotiation'||g.pending)throw Error('An owner auction can only open during negotiations');
   const space=deed(g,String(a.data?.id));
   if(g.ownership[space.id]!==actor||pledged(g,space.id))throw Error('The deed is unavailable');
   if(!g.players.some(q=>!q.bankrupt&&!sameUnit(g,p.id,q.id)))throw Error('There are no eligible bidders');
   g.pending={type:'auction',space:spaces(g).findIndex(s=>s.id===space.id),bid:0,leader:null,passed:[],seller:p.id};
   e.ready=[];
   note(g,`${p.name} opened an auction for ${name(space,g.config.theme)}.`);
 }
 else if(a.type==='bankLoan')issueBankLoan(g,p,a.data,text=>note(g,text));
 else if(a.type==='propose'){
   requireMarket();
   beginAgreement(g,p,a.data);
 }
 else if(a.type==='respond'){
   if(g.pending?.type==='auction'&&a.data?.accept)throw Error('Finish the active auction before transferring money or deeds');
   respondToAgreement(g,p,a.data);
 }
 else if(a.type==='repay'){
   if(g.pending?.type==='auction')throw Error('Finish the active auction first');
   earlyRepay(g,p,String(a.data?.id));
   note(g,`${p.name} repaid a loan early.`);
 }
 else if(a.type==='settleDebt'){
   if(g.pending?.type==='auction')throw Error('Finish the active auction first');
   settleDebt(g,p,text=>note(g,text));
   if(active(g).bankrupt){g.phase='end';g.pending=null;g.extraRoll=false;next(g);}
   finishIfNeeded(g);
 }
 else if(a.type==='chat'){
   const message=String(a.data?.text??'').trim();
   if(!message||message.length>280)throw Error('Write a message of 1–280 characters');
   e.chat.push({id:`chat:${g.version}`,from:actor,text:message});
   e.chat=e.chat.slice(-80);
 }

 else throw Error('Unknown action');
 if(a.type!=='chat'&&a.type!=='roll'&&g.phase!=='move')finishIfNeeded(g);
 if(['move','buy','decline','voteAuction','bid','pass','settleDebt','respond','end'].includes(a.type))beginLapNegotiation(g);
 g.version++;return g;
}
