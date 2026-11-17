import {board,name,type Space} from './board.js';
import type {Game,Player} from './game.js';

export type Concession = {payer:string;owner:string;property?:string;percent:25|50;rounds:number};
export type Terms =
  | {kind:'sale';property:string;swap?:string;cash:number;deferred:number;instalments:number;discount?:Concession}
  | {kind:'rent';discount:Concession}
  | {kind:'loan';principal:number;feePercent:number;instalments:number;borrower:string;discount?:Concession}
  | {kind:'bankLoan';principal:number;preset:'fast'|'flexible';collateral:string[]}
  | {kind:'coalition';split:50|60|70}
  | {kind:'dissolve'}
  | {kind:'adjustment';amount:number}
  | {kind:'settlement';debt:string;amount:number};

export type Agreement={
  id:string;from:string;to:string;terms:Terms;note:string;signatures:string[];
  status:'pending'|'executed'|'declined';round?:number;
};
export type Loan={id:string;borrower:string;lender:string|null;remaining:number;installments:number;emi:number;collateral:string[]};
export type Coalition={id:string;members:[string,string];split:50|60|70;cash:number};
export type Obligation={id:string;from:string;to:string|null;amount:number;reason:string;loan?:string};
export type Economy={
  round:number;roundTurns:string[];ready:string[];everBought:string[];resale:string[];
  reserves?:Record<string,number>;
  agreements:Agreement[];loans:Loan[];coalitions:Coalition[];debts:Obligation[];
  chat:{id:string;from:string;text:string}[];
};

export const emptyEconomy=():Economy=>({
  round:0,roundTurns:[],ready:[],everBought:[],resale:[],agreements:[],loans:[],coalitions:[],debts:[],chat:[]
});
export const economy=(g:Game)=>g.economy??=emptyEconomy();
export const groupOf=(g:Game,id:string)=>g.economy?.coalitions.find(c=>c.members.includes(id));
export const balance=(g:Game,p:Player)=>groupOf(g,p.id)?.cash??p.cash;

export function changeCash(g:Game,p:Player,amount:number){
  const group=groupOf(g,p.id);
  const updated=balance(g,p)+amount;
  if(!Number.isSafeInteger(updated))throw Error('Balance is outside the supported range');
  if(group)group.cash=updated;
  else p.cash=updated;
}

export function sameUnit(g:Game,a:string,b:string){
  return a===b||Boolean(groupOf(g,a)?.members.includes(b));
}

export function lookupPlayer(g:Game,id:string){
  const p=g.players.find(p=>p.id===id&&!p.bankrupt);
  if(!p)throw Error('Choose an active player');
  return p;
}

export function deed(g:Game,id:string){
  const space=board(g.config.size).find(s=>s.id===id&&s.price);
  if(!space)throw Error('Choose a valid deed');
  return space;
}

export function pledged(g:Game,id:string){
  return Boolean(g.economy?.loans.some(loan=>loan.remaining>0&&loan.collateral.includes(id)));
}

export function recordPurchase(g:Game,id:string){
  const e=economy(g);
  if(!e.everBought.includes(id))e.everBought.push(id);
  e.resale=e.resale.filter(deed=>deed!==id);
  if(e.reserves)delete e.reserves[id];
}

export function bankValue(g:Game,space:Space){
  const soldOut=board(g.config.size).filter(s=>s.price).every(s=>g.economy?.everBought.includes(s.id));
  const level=g.buildings[space.id]??0;
  return Math.floor(space.price!*((soldOut?125:75)+(level===5?75:level>0?50:0))/100);
}

export function sellToBank(g:Game,actor:Player,id:string,log:(text:string)=>void){
  const space=deed(g,id);
  if(g.ownership[id]!==actor.id||pledged(g,id))throw Error('This deed cannot be sold');
  const proceeds=bankValue(g,space);
  delete g.ownership[id];
  delete g.buildings[id];
  const e=economy(g);
  e.resale.push(id);
  (e.reserves??={})[id]=proceeds;
  changeCash(g,actor,proceeds);
  log(`${actor.name} sold ${name(space,g.config.theme)} to the bank for ${proceeds.toLocaleString()}.`);
}

export function discountRent(g:Game,amount:number,payer:string,owner:string,property:string){
  if(sameUnit(g,payer,owner))return 0;
  const e=g.economy;
  if(!e)return amount;
  // Overlapping discounts use the best single signed concession.
  let percent=0;
  for(const agreement of e.agreements){
    if(agreement.status!=='executed'||!('discount' in agreement.terms))continue;
    const d=agreement.terms.discount;
    if(d&&d.payer===payer&&d.owner===owner&&(!d.property||d.property===property)&&e.round<(agreement.round??0)+d.rounds){
      percent=Math.max(percent,d.percent);
    }
  }
  return Math.floor(amount*(100-percent)/100);
}

export const bankPresets={fast:{installments:3,fee:10},flexible:{installments:6,fee:20}};
export const collateralValue=(space:Space)=>Math.floor(space.price!/2);

function positive(value:unknown,min=0,max=Number.MAX_SAFE_INTEGER):number{
  if(typeof value!=='number'||!Number.isSafeInteger(value)||value<min||value>max)throw Error('Enter a valid whole currency amount or count');
  return value;
}

function validateDiscount(g:Game,value:any,from:string,to:string):Concession{
  if(!value||(value.percent!==25&&value.percent!==50)||
    !((value.payer===from&&value.owner===to)||(value.payer===to&&value.owner===from)))throw Error('Specify a 25% or 50% discount between both parties');
  const property=value.property?deed(g,String(value.property)).id:undefined;
  return {payer:value.payer,owner:value.owner,property,percent:value.percent,rounds:positive(value.rounds,1,100)};
}

function transfer(g:Game,from:Player,to:Player|null,amount:number){
  if(amount===0||to&&sameUnit(g,from.id,to.id))return;
  if(balance(g,from)<amount)throw Error('Insufficient available cash');
  changeCash(g,from,-amount);
  if(to)changeCash(g,to,amount);
}

function newLoan(g:Game,id:string,borrower:string,lender:string|null,total:number,count:number,collateral:string[]=[]){
  economy(g).loans.push({id,borrower,lender,remaining:total,installments:count,emi:Math.ceil(total/count),collateral});
}

export function mortgageLimit(g:Game,owner:string,ids:string[]){
  if(!ids.length||new Set(ids).size!==ids.length)throw Error('Select unique collateral deeds');
  return ids.reduce((sum,id)=>{
    if(g.ownership[id]!==owner||pledged(g,id))throw Error('The selected collateral is unavailable');
    return sum+collateralValue(deed(g,id));
  },0);
}

function settlementDebt(g:Game,id:string,debtor:string,approver:string){
  const debt=g.economy?.debts.find(d=>d.id===id&&d.from===debtor);
  const creditor=debt?.to&&g.players.some(p=>p.id===debt.to&&!p.bankrupt)?debt.to:g.config.banker;
  if(!debt||approver!==creditor)throw Error('The creditor or banker must countersign this settlement');
  return debt;
}

export function normalizeTerms(g:Game,from:string,to:string,value:any):Terms{
  if(!value||typeof value!=='object')throw Error('Specify agreement terms');
  const discount=value.discount?validateDiscount(g,value.discount,from,to):undefined;
  switch(value.kind){
    case 'sale':{
      const property=deed(g,String(value.property)),swap=value.swap?deed(g,String(value.swap)):undefined;
      const cash=positive(value.cash),deferred=positive(value.deferred);
      if(cash+deferred+(swap?.price??0)>property.price!*2)throw Error('Private sale consideration exceeds 200% of the deed price');
      return {kind:'sale',property:property.id,swap:swap?.id,cash,deferred,instalments:positive(value.instalments,1,30),discount};
    }
    case 'rent':
      if(!discount)throw Error('Choose a rent concession');
      return {kind:'rent',discount};
    case 'loan':{
      const borrower=value.borrower??to;
      if(borrower!==from&&borrower!==to)throw Error('Choose a borrower on this agreement');
      return {kind:'loan',principal:positive(value.principal,1,100_000_000),feePercent:positive(value.feePercent,0,100),instalments:positive(value.instalments,1,30),borrower,discount};
    }
    case 'bankLoan':{
      if(to!==g.config.banker||(value.preset!=='fast'&&value.preset!=='flexible'))throw Error('Select the banker and a repayment preset');
      const collateral=Array.isArray(value.collateral)?value.collateral.slice(0,40).map(String):[];
      const principal=positive(value.principal,1,mortgageLimit(g,from,collateral));
      return {kind:'bankLoan',principal,preset:value.preset,collateral};
    }
    case 'coalition':
      if(value.split!==50&&value.split!==60&&value.split!==70)throw Error('Choose a coalition split');
      return {kind:'coalition',split:value.split};
    case 'dissolve':return {kind:'dissolve'};
    case 'adjustment':
      if(from!==g.config.banker)throw Error('Only the banker can propose a cash correction');
      return {kind:'adjustment',amount:positive(value.amount,-100_000_000,100_000_000)};
    case 'settlement':{
      const debt=settlementDebt(g,String(value.debt),from,to);
      return {kind:'settlement',debt:debt.id,amount:positive(value.amount,0,debt.amount)};
    }
    default:throw Error('Unsupported agreement type');
  }
}

export function executeAgreement(g:Game,agreement:Agreement){
  const {from,to,terms,id}=agreement;
  const a=lookupPlayer(g,from),b=lookupPlayer(g,to),e=economy(g);
  switch(terms.kind){
    case 'sale':{
      if(sameUnit(g,from,to))throw Error('Choose a player outside your coalition');
      if(g.ownership[terms.property]!==from||pledged(g,terms.property))throw Error('The offered deed is unavailable');
      if(terms.swap&&(g.ownership[terms.swap]!==to||pledged(g,terms.swap)))throw Error('The exchange deed is unavailable');
      transfer(g,b,a,terms.cash);
      g.ownership[terms.property]=to;
      if(terms.swap)g.ownership[terms.swap]=from;
      if(terms.deferred)newLoan(g,id,to,from,terms.deferred,terms.instalments);
      break;
    }
    case 'loan':{
      if(sameUnit(g,from,to))throw Error('Choose a borrower outside your coalition');
      const [lender,borrower]=terms.borrower===from?[b,a]:[a,b];
      transfer(g,lender,borrower,terms.principal);
      newLoan(g,id,borrower.id,lender.id,Math.ceil(terms.principal*(100+terms.feePercent)/100),terms.instalments);
      break;
    }
    case 'bankLoan':{
      if(g.config.banker!==to||terms.principal>mortgageLimit(g,from,terms.collateral))throw Error('Collateral or banker changed');
      const {installments,fee}=bankPresets[terms.preset];
      changeCash(g,a,terms.principal);
      newLoan(g,id,from,null,Math.ceil(terms.principal*(100+fee)/100),installments,terms.collateral);
      break;
    }
    case 'coalition':
      if(groupOf(g,from)||groupOf(g,to))throw Error('One player already belongs to a coalition');
      if(a.cash<0||b.cash<0||e.debts.some(d=>d.from===from||d.from===to))throw Error('Settle current debts before forming a coalition');
      e.coalitions.push({id,members:[from,to],split:terms.split,cash:a.cash+b.cash});
      a.cash=0;b.cash=0;
      break;
    case 'dissolve':{
      const group=groupOf(g,from);
      if(!group?.members.includes(to))throw Error('These players do not share a coalition');
      if(group.cash<0||e.debts.some(d=>group.members.includes(d.from))||e.loans.some(l=>l.remaining>0&&group.members.includes(l.borrower)))throw Error('Settle shared liabilities before dissolving');
      const firstShare=Math.floor(group.cash*group.split/100);
      lookupPlayer(g,group.members[0]).cash=firstShare;
      lookupPlayer(g,group.members[1]).cash=group.cash-firstShare;
      e.coalitions=e.coalitions.filter(c=>c.id!==group.id);
      break;
    }
    case 'adjustment':
      if(g.config.banker!==from||balance(g,b)+terms.amount<-(g.config.debtLimit??2_000_000))throw Error('The correction exceeds the balance limit');
      changeCash(g,b,terms.amount);
      break;
    case 'settlement':{
      const debt=settlementDebt(g,terms.debt,from,to);
      const creditor=g.players.find(p=>p.id===debt.to&&!p.bankrupt)??null;
      transfer(g,a,creditor,terms.amount);
      if(debt.loan)creditLoan(g,debt.loan,debt.amount);
      e.debts=e.debts.filter(d=>d.id!==debt.id);
      break;
    }
    case 'rent':break;
  }
  agreement.status='executed';
  agreement.round=e.round;
}

export function charge(g:Game,from:Player,to:Player|null,amount:number,reason:string,log:(text:string)=>void,loan?:string){
  if(amount<=0||to&&sameUnit(g,from.id,to.id))return;
  const e=economy(g);
  if(balance(g,from)<amount){
    e.debts.push({id:`${g.version}:${e.debts.length}`,from:from.id,to:to?.id??null,amount,reason,loan});
    log(`${from.name} needs to settle ${amount.toLocaleString()} for ${reason}.`);
    return;
  }
  transfer(g,from,to,amount);
  if(loan)creditLoan(g,loan,amount);
  log(`${from.name} paid ${amount.toLocaleString()}${to?' to '+to.name:''} — ${reason}.`);
}

function creditLoan(g:Game,id:string,amount:number){
  const loan=economy(g).loans.find(l=>l.id===id);
  if(loan){
    loan.remaining=Math.max(0,loan.remaining-amount);
    loan.installments=loan.remaining?Math.max(0,loan.installments-1):0;
  }
}

export function collectInstallments(g:Game,p:Player,log:(text:string)=>void){
  const e=economy(g);
  for(const loan of e.loans){
    if(loan.borrower!==p.id||loan.remaining<=0||e.debts.some(d=>d.loan===loan.id))continue;
    const lender=g.players.find(q=>q.id===loan.lender&&!q.bankrupt)??null;
    if(lender&&sameUnit(g,p.id,lender.id)){creditLoan(g,loan.id,Math.min(loan.emi,loan.remaining));continue;}
    charge(g,p,lender,Math.min(loan.emi,loan.remaining),'loan installment',log,loan.id);
  }
}

export function earlyRepay(g:Game,p:Player,id:string){
  const e=economy(g),loan=e.loans.find(l=>l.id===id&&l.borrower===p.id&&l.remaining>0);
  if(!loan)throw Error('No outstanding loan');
  transfer(g,p,g.players.find(q=>q.id===loan.lender&&!q.bankrupt)??null,loan.remaining);
  creditLoan(g,id,loan.remaining);
  e.debts=e.debts.filter(d=>d.loan!==id);
}

export function settleDebt(g:Game,p:Player,log:(text:string)=>void){
  const e=economy(g),debt=e.debts.find(d=>d.from===p.id);
  if(!debt)throw Error('No unsettled obligation');
  const funds=balance(g,p),recipient=g.players.find(q=>q.id===debt.to&&!q.bankrupt);
  const available=Object.keys(g.ownership).some(id=>sameUnit(g,g.ownership[id],p.id)&&!pledged(g,id));
  if(recipient&&sameUnit(g,p.id,recipient.id)){
    if(debt.loan)creditLoan(g,debt.loan,debt.amount);
    e.debts=e.debts.filter(d=>d.id!==debt.id);
    log(`${p.name} settled an internal coalition obligation.`);
    return;
  }
  if(funds<debt.amount&&(available||e.agreements.some(a=>a.status==='pending'&&(a.from===p.id||a.to===p.id)))){
    throw Error('Resolve available sales or pending funding before using overdraft');
  }
  if(funds-debt.amount>=-(g.config.debtLimit??2_000_000)){
    changeCash(g,p,-debt.amount);
    if(recipient)changeCash(g,recipient,debt.amount);
    if(debt.loan)creditLoan(g,debt.loan,debt.amount);
    e.debts=e.debts.filter(d=>d.id!==debt.id);
    log(`${p.name} settled ${debt.amount.toLocaleString()} — ${debt.reason}.`);
    return;
  }
  const members=groupOf(g,p.id)?.members??[p.id];
  if(funds>0&&recipient)changeCash(g,recipient,Math.min(funds,debt.amount));
  for(const member of g.players.filter(x=>members.includes(x.id))){
    member.cash=0;member.bankrupt=true;
  }
  for(const [id,owner] of Object.entries(g.ownership)){
    if(members.includes(owner)){delete g.ownership[id];delete g.buildings[id];recordPurchase(g,id);e.resale.push(id);}
  }
  e.coalitions=e.coalitions.filter(c=>!c.members.includes(p.id));
  e.debts=e.debts.filter(d=>!members.includes(d.from));
  for(const loan of e.loans){
    if(members.includes(loan.borrower)){loan.remaining=0;loan.installments=0;loan.collateral=[];}
    if(loan.lender&&members.includes(loan.lender))loan.lender=null;
  }
  for(const a of e.agreements){
    if(a.status==='pending'&&(members.includes(a.from)||members.includes(a.to)))a.status='declined';
  }
  log(`${p.name}${members.length>1?'’s coalition':''} went bankrupt — ${debt.reason}.`);
}
