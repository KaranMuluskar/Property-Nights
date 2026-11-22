import {board,name,type Space} from './board.js';
import type {Game,Player} from './game.js';

export const discountPresets=[10,15,20,25,30,40,50,60,75] as const;
export const coalitionSplits=[50,60,70,75,80] as const;
export const INITIATIONS_PER_SESSION=3;
export type Concession = {payer:string;owner:string;property?:string;percent:number;rounds:number};
export type RevenueShare={property:string;owner:string;recipient:string;percent:number;rounds:number;category:'rent'|'proceeds'};
type ExchangeSide={cash:number;property?:string;properties?:string[]};
type PersonalLoan={principal:number;feePercent:number;instalments:number;borrower:string;collateral?:string[]};
export const exchangeDeeds=(side:ExchangeSide)=>side.properties??(side.property?[side.property]:[]);
export type Terms =
  | {kind:'sale';property:string;swap?:string;cash:number;deferred:number;instalments:number;discount?:Concession}
  | {kind:'rent';discount:Concession}
  | {kind:'revenue';share:RevenueShare}
  | {kind:'combined';give:ExchangeSide;receive:ExchangeSide;discount?:Concession;share?:RevenueShare;loan?:PersonalLoan}
  | ({kind:'loan';discount?:Concession}&PersonalLoan)
  | {kind:'bankLoan';principal:number;preset:'fast'|'flexible';collateral:string[]}
  | {kind:'coalition';split:typeof coalitionSplits[number]}
  | {kind:'dissolve'}
  | {kind:'adjustment';amount:number}
  | {kind:'settlement';debt:string;amount:number};

export type Agreement={
  id:string;from:string;to:string;terms:Terms;note:string;signatures:string[];
  status:'pending'|'executed'|'declined'|'superseded';round?:number;
  thread?:string;revision?:number;
};
export type Loan={id:string;borrower:string;lender:string|null;remaining:number;installments:number;emi:number;collateral:string[];origin?:'bank'|'player'};
export type Coalition={id:string;members:[string,string];split:typeof coalitionSplits[number];cash:number};
export type Obligation={id:string;from:string;to:string|null;amount:number;reason:string;loan?:string;property?:string};
export type Economy={
  round:number;roundTurns:string[];ready:string[];everBought:string[];resale:string[];
  lapSteps?:Record<string,number>;
  lapComplete?:string[];
  afterNegotiation?:'roll'|'end';
  reserves?:Record<string,number>;
  initiations?:Record<string,number>;
  endedShares?:string[];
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
export function mortgaged(g:Game,id:string){
  return Boolean(g.economy?.loans.some(loan=>(loan.origin?loan.origin==='bank':loan.lender===null)&&loan.remaining>0&&loan.collateral.includes(id)));
}

export function recordPurchase(g:Game,id:string){
  const e=economy(g);
  if(!e.everBought.includes(id))e.everBought.push(id);
  e.resale=e.resale.filter(deed=>deed!==id);
  if(e.reserves)delete e.reserves[id];
}

function bankSaleBaseRate(g:Game){
  const bought=new Set(g.economy?.everBought);
  return board(g.config.size).every(s=>!s.price||bought.has(s.id))?125:75;
}

function deedValue(g:Game,space:Space,baseRate:number){
  const level=g.buildings[space.id]??0;
  const developmentRate=level===5?75:level>0?50:0;
  const base=Math.floor(space.price!*baseRate/100);
  const total=Math.floor(space.price!*(baseRate+developmentRate)/100);
  return {baseRate,developmentRate,base,development:total-base,total};
}

export const bankValueDetails=(g:Game,space:Space)=>deedValue(g,space,bankSaleBaseRate(g));
export const bankValue=(g:Game,space:Space)=>bankValueDetails(g,space).total;

export function playerWealth(g:Game,p:Player){
  const group=groupOf(g,p.id), e=g.economy;
  const includes=(id:string|null)=>id!==null&&sameUnit(g,p.id,id);
  const share=(amount:number)=>{
    if(!group)return amount;
    const first=Number(BigInt(amount)*BigInt(group.split)/100n);
    return p.id===group.members[0]?first:amount-first;
  };
  let base=0,development=0,receivables=0,mortgages=0,loans=0,payments=0;
  const baseRate=bankSaleBaseRate(g);
  for(const space of board(g.config.size)){
    if(!includes(g.ownership[space.id]??null))continue;
    const value=deedValue(g,space,baseRate);
    base+=value.base;development+=value.development;
  }
  for(const loan of e?.loans??[]){
    if(includes(loan.borrower)&&!includes(loan.lender)){
      if(loan.lender===null)mortgages+=loan.remaining;
      else loans+=loan.remaining;
    }else if(includes(loan.lender)&&!includes(loan.borrower))receivables+=loan.remaining;
  }
  for(const debt of e?.debts??[]){
    if(debt.loan)continue; // The installment is already included in the loan balance.
    if(includes(debt.from)&&!includes(debt.to))payments+=debt.amount;
    else if(includes(debt.to)&&!includes(debt.from))receivables+=debt.amount;
  }
  const cash=share(balance(g,p));
  base=share(base);development=share(development);receivables=share(receivables);
  mortgages=share(mortgages);loans=share(loans);payments=share(payments);
  return {cash,base,development,receivables,mortgages,loans,payments,
    split:group?(p.id===group.members[0]?group.split:100-group.split):null,
    total:cash+base+development+receivables-mortgages-loans-payments};
}

export function sellToBank(g:Game,actor:Player,id:string,log:(text:string)=>void){
  const space=deed(g,id);
  if(g.ownership[id]!==actor.id||pledged(g,id))throw Error('This deed cannot be sold');
  const proceeds=bankValue(g,space);
  creditPropertyIncome(g,actor,proceeds,id,'proceeds',log);
  endPropertyShares(g,id);
  delete g.ownership[id];
  delete g.buildings[id];
  const e=economy(g);
  e.resale.push(id);
  (e.reserves??={})[id]=proceeds;
  log(`${actor.name} sold ${name(space,g.config.theme)} to the bank for ${proceeds.toLocaleString()}.`);
}

function activeShare(g:Game,property:string,category:RevenueShare['category']){
  const e=g.economy;
  return e?.agreements.find(a=>{
    const share='share' in a.terms?a.terms.share:undefined;
    return a.status==='executed'&&share?.property===property&&share.category===category&&
      !e.endedShares?.includes(a.id)&&g.ownership[property]===share.owner&&
      e.round<(a.round??0)+share.rounds;
  });
}

export function creditPropertyIncome(g:Game,owner:Player,amount:number,property:string,category:RevenueShare['category'],log?:(text:string)=>void){
  const terms=activeShare(g,property,category)?.terms;
  const share=terms&&'share' in terms?terms.share:undefined;
  const partner=share&&g.players.find(p=>p.id===share.recipient&&!p.bankrupt);
  const cut=partner&&share&&!sameUnit(g,owner.id,partner.id)?Math.floor(amount*share.percent/100):0;
  changeCash(g,owner,amount-cut);
  if(partner&&cut){
    changeCash(g,partner,cut);
    log?.(`Revenue share for ${name(deed(g,property),g.config.theme)}: ${owner.name} received ${amount-cut}; ${partner.name} received ${cut}.`);
  }
}

export function endPropertyShares(g:Game,property:string){
  const e=economy(g),ended=e.endedShares??=[];
  for(const a of e.agreements){
    if(a.status==='executed'&&'share' in a.terms&&a.terms.share?.property===property&&!ended.includes(a.id))ended.push(a.id);
  }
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
export const bankPlans=[1,2,3,4,5,6,8,10] as const;
export const collateralValue=(space:Space)=>Math.floor(space.price!/2);
export const installmentDue=(loan:Loan)=>loan.installments<=1?loan.remaining:Math.min(loan.emi,loan.remaining);

export function bankSchedule(principal:number,crossings:number){
  if(!bankPlans.some(plan=>plan===crossings))throw Error('Choose a supported repayment plan');
  if(!Number.isSafeInteger(principal)||principal<1||principal>100_000_000)throw Error('Enter a positive whole currency amount up to 100M');
  const rate=crossings<=3?10:20;
  const interest=Math.ceil(principal*rate/100);
  const total=principal+interest;
  const regular=Math.floor(total/crossings);
  if(!regular)throw Error('Choose fewer installments or raise the principal');
  return {rate,interest,total,regular,final:total-regular*(crossings-1)};
}

export function retireBankApprovals(g:Game){
  for(const offer of g.economy?.agreements??[]){
    if(offer.status==='pending'&&offer.terms.kind==='bankLoan')offer.status='declined';
  }
}

export function issueBankLoan(g:Game,p:Player,data:{principal:number;crossings:number;collateral:string[]},log:(line:string)=>void){
  if(g.pending?.type==='auction')throw Error('Finish the active auction before applying');
  const e=economy(g);
  if(e.debts.some(debt=>debt.loan&&sameUnit(g,p.id,debt.from)))throw Error('Settle overdue loan installments before taking another loan');
  if(!Array.isArray(data?.collateral)||!data.collateral.every(id=>typeof id==='string'))throw Error('Choose owned collateral deeds');
  const limit=mortgageLimit(g,p.id,data.collateral);
  const schedule=bankSchedule(data.principal,data.crossings);
  if(data.principal>limit)throw Error('The principal exceeds the collateral limit of '+limit.toLocaleString());
  changeCash(g,p,data.principal);
  e.loans.push({id:`bank:${g.version}`,borrower:p.id,lender:null,remaining:schedule.total,installments:data.crossings,emi:schedule.regular,collateral:[...data.collateral],origin:'bank'});
  e.ready=[];
  log(`The bank approved ${p.name}'s loan of ${data.principal.toLocaleString()}. Repay ${schedule.total.toLocaleString()} over ${data.crossings} GO crossings.`);
}

function positive(value:unknown,min=0,max=Number.MAX_SAFE_INTEGER):number{
  if(typeof value!=='number'||!Number.isSafeInteger(value)||value<min||value>max)throw Error('Enter a valid whole currency amount or count');
  return value;
}

function validateDiscount(g:Game,value:any,from:string,to:string):Concession{
  if(!value||!discountPresets.some(percent=>percent===value.percent)||
    !((value.payer===from&&value.owner===to)||(value.payer===to&&value.owner===from)))throw Error('Specify a supported discount between both parties');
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
  economy(g).loans.push({id,borrower,lender,remaining:total,installments:count,emi:Math.ceil(total/count),collateral,origin:lender?'player':'bank'});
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

function personalLoan(g:Game,from:string,to:string,value:any):PersonalLoan{
  const borrower=value.borrower??to;
  if(borrower!==from&&borrower!==to)throw Error('Choose a borrower on this agreement');
  const collateral=Array.isArray(value.collateral)?value.collateral.map(String):[];
  const limit=collateral.length?mortgageLimit(g,borrower,collateral):100_000_000;
  const feePercent=value.interestRate===undefined?positive(value.feePercent,0,25):positive(value.interestRate,1,25);
  return {principal:positive(value.principal,1,limit),feePercent,instalments:positive(value.instalments,1,30),borrower,collateral};
}

export function normalizeTerms(g:Game,from:string,to:string,value:any):Terms{
  if(!value||typeof value!=='object')throw Error('Specify agreement terms');
  const discount=value.discount?validateDiscount(g,value.discount,from,to):undefined;
  switch(value.kind){
    case 'combined':
    case 'revenue':{
      const raw=value.share;
      let share:RevenueShare|undefined;
      if(raw){
        if((raw.owner!==from||raw.recipient!==to)&&(raw.owner!==to||raw.recipient!==from))throw Error('Revenue rights must be between the signers');
        if(raw.category!=='rent'&&raw.category!=='proceeds')throw Error('Choose rent or gross sale proceeds');
        share={owner:raw.owner,recipient:raw.recipient,property:deed(g,String(raw.property)).id,percent:positive(raw.percent,1,50),rounds:positive(raw.rounds,1,100),category:raw.category};
      }
      if(value.kind==='revenue'){
        if(!share)throw Error('Choose a revenue clause');
        return {kind:'revenue',share};
      }
      const side=(raw:any):ExchangeSide=>{
        const ids=Array.isArray(raw?.properties)?raw.properties:raw?.property?[raw.property]:[];
        const properties=ids.map((id:unknown)=>deed(g,String(id)).id) as string[];
        return {cash:positive(raw?.cash??0),properties};
      };
      const give=side(value.give),receive=side(value.receive);
      const offered=[...exchangeDeeds(give),...exchangeDeeds(receive)];
      if(new Set(offered).size!==offered.length)throw Error('A deed can be offered only once');
      const loan=value.loan?personalLoan(g,from,to,value.loan):undefined;
      if(loan?.collateral?.some(id=>offered.includes(id)))throw Error('An exchanged deed cannot also secure the loan');
      if(!offered.length&&!give.cash&&!receive.cash&&!share&&!discount&&!loan)throw Error('Add at least one term');
      const valueOf=(out:ExchangeSide)=>exchangeDeeds(out).reduce((sum,id)=>sum+(deed(g,id).price??0),0);
      const validatePrice=(out:ExchangeSide,incoming:ExchangeSide)=>{
        const outgoing=valueOf(out);
        if(!outgoing)return;
        const gross=Math.max(0,incoming.cash-out.cash)+valueOf(incoming);
        if(gross>outgoing*2)throw Error('Private sale consideration exceeds 200% of the offered deed value');
      };
      validatePrice(give,receive);validatePrice(receive,give);
      return {kind:'combined',give,receive,discount,share,loan};
    }
    case 'sale':{
      const property=deed(g,String(value.property)),swap=value.swap?deed(g,String(value.swap)):undefined;
      const cash=positive(value.cash),deferred=positive(value.deferred);
      if(cash+deferred+(swap?.price??0)>property.price!*2)throw Error('Private sale consideration exceeds 200% of the deed price');
      return {kind:'sale',property:property.id,swap:swap?.id,cash,deferred,instalments:positive(value.instalments,1,30),discount};
    }
    case 'rent':
      if(!discount)throw Error('Choose a rent concession');
      return {kind:'rent',discount};
    case 'loan':return {kind:'loan',...personalLoan(g,from,to,value),discount};
    case 'bankLoan':throw Error('Apply directly in the Bank panel');
    case 'coalition':
      if(!coalitionSplits.some(split=>split===value.split))throw Error('Choose a coalition split');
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

export function executeAgreement(g:Game,agreement:Agreement,log?:(text:string)=>void){
  const {from,to,terms,id}=agreement;
  const a=lookupPlayer(g,from),b=lookupPlayer(g,to),e=economy(g);
  const fundLoan=(loan:PersonalLoan)=>{
    if(sameUnit(g,from,to))throw Error('Choose a borrower outside your coalition');
    const [lender,borrower]=loan.borrower===from?[b,a]:[a,b];
    if(loan.collateral?.length&&mortgageLimit(g,borrower.id,loan.collateral)<loan.principal)throw Error('Collateral is no longer available');
    transfer(g,lender,borrower,loan.principal);
    newLoan(g,id,borrower.id,lender.id,Math.ceil(loan.principal*(100+loan.feePercent)/100),loan.instalments,loan.collateral);
  };
  const resultingOwner=(property:string)=>{
    if(terms.kind==='combined')return exchangeDeeds(terms.give).includes(property)?to:exchangeDeeds(terms.receive).includes(property)?from:g.ownership[property];
    if(terms.kind==='sale')return terms.property===property?to:terms.swap===property?from:g.ownership[property];
    return g.ownership[property];
  };
  const discount='discount' in terms?terms.discount:undefined;
  if(discount?.property){
    if(resultingOwner(discount.property)!==discount.owner)throw Error('The grantor must own the discounted deed when the agreement takes effect');
  }
  const share='share' in terms?terms.share:undefined;
  if(share&&(resultingOwner(share.property)!==share.owner||
    resultingOwner(share.property)===g.ownership[share.property]&&activeShare(g,share.property,share.category))){
    throw Error('The revenue grantor must own the deed and the deed cannot carry conflicting rights');
  }
  switch(terms.kind){
    case 'revenue':break;
    case 'combined':{
      if(sameUnit(g,from,to))throw Error('Choose a player outside your coalition');
      const {give,receive}=terms;
      const given=exchangeDeeds(give),received=exchangeDeeds(receive);
      for(const [offered,party,cash] of [[given,a,give.cash],[received,b,receive.cash]] as const){
        if(offered.some(id=>g.ownership[id]!==party.id||pledged(g,id)))throw Error('An offered deed is unavailable');
        if(cash&&balance(g,party)<cash)throw Error('Insufficient available cash');
      }
      for(const [side,payer,payee,properties] of [[give,a,b,received],[receive,b,a,given]] as const){
        if(side.cash){
          changeCash(g,payer,-side.cash);
          if(properties.length){
            const deeds=properties.map(id=>deed(g,id));
            const total=deeds.reduce((sum,item)=>sum+item.price!,0);
            let paid=0,weight=0;
            for(const item of deeds){
              weight+=item.price!;
              const through=Number(BigInt(side.cash)*BigInt(weight)/BigInt(total));
              creditPropertyIncome(g,payee,through-paid,item.id,'proceeds',log);
              paid=through;
            }
          }
          else changeCash(g,payee,side.cash);
        }
      }
      for(const [properties,owner] of [[given,to],[received,from]] as const){
        for(const property of properties){endPropertyShares(g,property);g.ownership[property]=owner;}
      }
      if(terms.loan)fundLoan(terms.loan);
      for(const [player,properties,cash] of [[a,given,give.cash],[b,received,receive.cash]] as const){
        const items=properties.map(property=>name(deed(g,property),g.config.theme));
        if(cash)items.push(cash.toLocaleString()+' cash');
        if(items.length)log?.(player.name+' gave '+items.join(', ')+' in the signed agreement.');
      }
      if(terms.loan){
        const loan=terms.loan;
        const security=loan.collateral?.map(property=>name(deed(g,property),g.config.theme)).join(', ');
        log?.(`${lookupPlayer(g,loan.borrower).name} borrowed ${loan.principal.toLocaleString()} at ${loan.feePercent}% for ${loan.instalments} GO crossings in the signed agreement.${security?' Collateral: '+security+'.':''}`);
      }
      if(discount)log?.(`Signed agreement: ${lookupPlayer(g,discount.payer).name} receives ${discount.percent}% off ${discount.property?name(deed(g,discount.property),g.config.theme):lookupPlayer(g,discount.owner).name+'’s deeds'} for ${discount.rounds} rounds.`);
      if(share)log?.(`Signed agreement: ${lookupPlayer(g,share.recipient).name} receives ${share.percent}% of ${name(deed(g,share.property),g.config.theme)} ${share.category} for up to ${share.rounds} rounds.`);
      break;
    }
    case 'sale':{
      if(sameUnit(g,from,to))throw Error('Choose a player outside your coalition');
      if(g.ownership[terms.property]!==from||pledged(g,terms.property))throw Error('The offered deed is unavailable');
      if(terms.swap&&(g.ownership[terms.swap]!==to||pledged(g,terms.swap)))throw Error('The exchange deed is unavailable');
      transfer(g,b,null,terms.cash);
      creditPropertyIncome(g,a,terms.cash,terms.property,'proceeds',log);
      endPropertyShares(g,terms.property);
      g.ownership[terms.property]=to;
      if(terms.swap){endPropertyShares(g,terms.swap);g.ownership[terms.swap]=from;}
      if(terms.deferred)newLoan(g,id,to,from,terms.deferred,terms.instalments);
      break;
    }
    case 'loan':{
      fundLoan(terms);
      break;
    }
    case 'bankLoan':throw Error('Apply directly in the Bank panel');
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
      transfer(g,a,debt.property?null:creditor,terms.amount);
      if(debt.property&&creditor)creditPropertyIncome(g,creditor,terms.amount,debt.property,'rent',log);
      if(debt.loan)creditLoan(g,debt.loan,debt.amount);
      e.debts=e.debts.filter(d=>d.id!==debt.id);
      break;
    }
    case 'rent':break;
  }
  agreement.status='executed';
  agreement.round=e.round;
}

export function charge(g:Game,from:Player,to:Player|null,amount:number,reason:string,log:(text:string)=>void,loan?:string,property?:string){
  if(amount<=0||to&&sameUnit(g,from.id,to.id))return;
  const e=economy(g);
  const projected=balance(g,from)-amount;
  const floor=-(g.config.debtLimit??2_000_000);
  if(projected<0&&(!property||projected<floor)){
    e.debts.push({id:`${g.version}:${e.debts.length}`,from:from.id,to:to?.id??null,amount,reason,loan,property});
    const shortfall=property?` Paying now would leave ${projected.toLocaleString()}, ${(floor-projected).toLocaleString()} below the credit floor.`:'';
    log(`${from.name} needs to settle ${amount.toLocaleString()}${property?' rent':''} for ${reason}.${shortfall}`);
    return;
  }
  if(property)changeCash(g,from,-amount);
  else transfer(g,from,to,amount);
  if(property&&to)creditPropertyIncome(g,to,amount,property,'rent',log);
  if(loan)creditLoan(g,loan,amount);
  log(`${from.name} paid ${amount.toLocaleString()}${property?' rent':''}${to?' to '+to.name:''} — ${reason}.${property?` Balance ${balance(g,from).toLocaleString()}.`:''}`);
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
    const due=installmentDue(loan);
    if(lender&&sameUnit(g,p.id,lender.id)){creditLoan(g,loan.id,due);continue;}
    charge(g,p,lender,due,'loan installment',log,loan.id);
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
    if(recipient){
      if(debt.property)creditPropertyIncome(g,recipient,debt.amount,debt.property,'rent',log);
      else changeCash(g,recipient,debt.amount);
    }
    if(debt.loan)creditLoan(g,debt.loan,debt.amount);
    e.debts=e.debts.filter(d=>d.id!==debt.id);
    log(`${p.name} settled ${debt.amount.toLocaleString()} — ${debt.reason}.`);
    return;
  }
  const members=groupOf(g,p.id)?.members??[p.id];
  if(funds>0&&recipient){
    const collected=Math.min(funds,debt.amount);
    if(debt.property)creditPropertyIncome(g,recipient,collected,debt.property,'rent',log);
    else changeCash(g,recipient,collected);
  }
  for(const member of g.players.filter(x=>members.includes(x.id))){
    member.cash=0;member.bankrupt=true;
  }
  for(const [id,owner] of Object.entries(g.ownership)){
    if(members.includes(owner)){endPropertyShares(g,id);delete g.ownership[id];delete g.buildings[id];recordPurchase(g,id);e.resale.push(id);}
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
