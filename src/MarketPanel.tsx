import {useState,type FormEvent} from 'react';
import {board,colors,money,name,type Space} from '../shared/board.js';
import {balance,bankPresets,bankValue,coalitionSplits,discountPresets,INITIATIONS_PER_SESSION,collateralValue,groupOf,pledged,sameUnit,type Agreement,type Concession,type Terms} from '../shared/economy.js';
import type {Action,Game,Player} from '../shared/game.js';
import {locationSvg} from './locationArt.js';
import {ProfileAvatar} from './ProfilePhoto.js';

type Props={g:Game;self:Player;act:(action:Action)=>void};
function DeedPicker({g,title,options,value,onChange,required=false}:{g:Game;title:string;options:Space[];value:string;onChange:(id:string)=>void;required?:boolean}){
  const selected=options.find(s=>s.id===value);
  return <div><label>{title}<select required={required} value={selected?.id??''} onChange={e=>onChange(e.target.value)}>
    <option value="">{required?'Choose a deed':'No deed'}</option>
    {options.map(s=><option value={s.id} key={s.id}>{name(s,g.config.theme)} · {money(s.price!)} · {s.group??s.kind}</option>)}
  </select></label>{selected&&<span className="agreement-deed" style={{borderColor:colors[selected.group??'']??'#987651'}}>
    {selected.kind==='property'&&<img alt="" src={'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(locationSvg(selected.id,g.config.theme,colors[selected.group??'']??'#987651'))}/>}
    <b>{name(selected,g.config.theme)}</b> · {money(selected.price!)} · {g.buildings[selected.id]===5?'Hotel':(g.buildings[selected.id]??0)+' houses'}
  </span>}</div>;
}
const labels:Record<Terms['kind'],string>={
  sale:'Private sale',combined:'Combined agreement',revenue:'Property revenue share',rent:'Rent concession',loan:'Player loan',bankLoan:'Bank loan / mortgage',
  coalition:'Coalition',dissolve:'Dissolve coalition',adjustment:'Banker correction',settlement:'Debt settlement'
};
const proposalLabels={exchange:'Exchange deeds',...labels};
type ProposalKind=keyof typeof proposalLabels;

function deedExchange(terms:Terms|undefined):terms is Extract<Terms,{kind:'combined'}>{
  return terms?.kind==='combined'&&Boolean(terms.give.property&&terms.receive.property&&
    !terms.give.cash&&!terms.receive.cash&&!terms.discount&&!terms.share);
}

function contractState(g:Game,a:Agreement){
  if(a.status==='pending')return 'Awaiting signature';
  if(a.status==='declined')return 'Closed';
  if(a.status==='superseded')return 'Superseded';
  const e=g.economy,t=a.terms;
  const loan=e?.loans.find(record=>record.id===a.id);
  if(loan?.remaining){
    return e?.debts.some(debt=>debt.loan===loan.id)?'Payment due':'Active';
  }
  if(t.kind==='coalition'&&e?.coalitions.some(group=>group.id===a.id))return 'Active';
  const share='share' in t?t.share:undefined;
  const discount='discount' in t?t.discount:undefined;
  const current=(rounds:number)=>(e?.round??0)<(a.round??0)+rounds;
  if(share&&current(share.rounds)&&!e?.endedShares?.includes(a.id)&&g.ownership[share.property]===share.owner)return 'Active';
  if(discount&&current(discount.rounds))return 'Active';
  return share||discount?'Expired':'Completed';
}

function summary(g:Game,a:Agreement){
  const t=a.terms,rows:string[]=[];
  const title=(id:string)=>{const s=board(g.config.size).find(x=>x.id===id);return s?name(s,g.config.theme):id};
  const player=(id:string)=>g.players.find(p=>p.id===id)?.name??'Player';
  if(t.kind==='sale'){
    rows.push(title(t.property)+' · '+money(t.cash)+' due now');
    if(t.swap)rows.push('Deed in exchange · '+title(t.swap));
    if(t.deferred)rows.push(money(t.deferred)+' deferred · '+t.instalments+' installments on GO');
  }
  if(t.kind==='loan'||t.kind==='bankLoan'){
    const preset=t.kind==='bankLoan'?bankPresets[t.preset]:null;
    const count=t.kind==='loan'?t.instalments:preset!.installments;
    const fee=t.kind==='loan'?t.feePercent:preset!.fee;
    const total=Math.ceil(t.principal*(100+fee)/100);
    rows.push(player(t.kind==='loan'?t.borrower:a.from)+' borrows '+money(t.principal)+' · '+(t.kind==='loan'?'fixed interest ':'fee ')+money(total-t.principal));
    rows.push(count+' GO installments · up to '+money(Math.ceil(total/count))+' each · '+money(total)+' total');
    if(t.kind==='bankLoan'){
      rows.push('The bank pays '+money(t.principal)+' after '+player(a.to)+' approves as Bank Manager.');
      rows.push('Collateral · '+t.collateral.map(title).join(', ')+' · released when the loan is fully repaid.');
    }else rows.push(player(t.borrower===a.from?a.to:a.from)+' lends '+money(t.principal)+' from their available cash after both players sign.');
  }
  if(t.kind==='combined'){
    for(const [id,side] of [[a.from,t.give],[a.to,t.receive]] as const){
      if(side.cash||side.property)rows.push(player(id)+' gives '+[side.cash?money(side.cash):'',side.property?title(side.property):''].filter(Boolean).join(' and '));
    }
  }
  const share='share' in t?t.share:undefined;
  if(share)rows.push(player(share.recipient)+' receives '+share.percent+'% of '+(share.category==='rent'?'collected rent':'cash proceeds collected at sale')+' for '+title(share.property)+' · ends on transfer or after '+share.rounds+' rounds');
  if(t.kind==='loan'&&t.collateral?.length)rows.push('Pledged deeds · '+t.collateral.map(title).join(', ')+' · released on full repayment. Missed payments enter recovery. Bankruptcy returns pledged deeds to the bank.');
  if(t.kind==='adjustment')rows.push('Cash correction · '+money(t.amount));
  if(t.kind==='settlement')rows.push('Pay '+money(t.amount)+' now. The signed settlement clears the remaining amount due on this payment.');
  if(t.kind==='coalition')rows.push('Share cash, deeds and victory score · '+t.split+'/'+(100-t.split)+' cash split at dissolution');
  if(t.kind==='dissolve')rows.push('Split the cash pool as agreed. Each player keeps their titled deeds. Shared liabilities must be settled first.');
  const d='discount' in t?t.discount:undefined;
  if(d)rows.push(player(d.owner)+' grants '+player(d.payer)+' '+d.percent+'% off '+(d.property?title(d.property):'their deeds')+' for '+d.rounds+' table rounds'+(a.round===undefined?'':' · expires at round '+(a.round+d.rounds)));
  return rows;
}

function ProposalForm({g,self,act,counter,initialDeed,banking=false}:{counter?:Agreement;initialDeed?:string;banking?:boolean}&Props){
  const swapCounter=deedExchange(counter?.terms)?counter.terms:undefined;
  const [kind,setKind]=useState<ProposalKind>(banking?'bankLoan':swapCounter?'exchange':counter?.terms.kind??'sale');
  const [recipient,setRecipient]=useState('');
  const [property,setProperty]=useState(swapCounter?.receive.property??initialDeed??''),[swap,setSwap]=useState(swapCounter?.give.property??'');
  const [amount,setAmount]=useState(0),[deferred,setDeferred]=useState(0),[count,setCount]=useState(3),[fee,setFee]=useState(10);
  const [discount,setDiscount]=useState(0),[discountProperty,setDiscountProperty]=useState(''),[duration,setDuration]=useState(3);
  const [selfPays,setSelfPays]=useState(true),[selfBorrows,setSelfBorrows]=useState(false);
  const [split,setSplit]=useState<typeof coalitionSplits[number]>(50),[preset,setPreset]=useState<'fast'|'flexible'>('fast');
  const [collateral,setCollateral]=useState<string[]>([]),[note,setNote]=useState('');
  const [debtId,setDebtId]=useState('');
  const [receiveCash,setReceiveCash]=useState(0),[sharePercent,setSharePercent]=useState(0);
  const [shareCategory,setShareCategory]=useState<'rent'|'proceeds'>('rent');
  const [shareProperty,setShareProperty]=useState(''),[shareFromSelf,setShareFromSelf]=useState(true);
  const others=g.players.filter(p=>!p.bankrupt&&p.id!==self.id&&(!counter||p.id===counter.from));
  const debts=(g.economy?.debts??[]).filter(debt=>debt.from===self.id);
  const debt=debts.find(item=>item.id===debtId)??debts[0];
  const approver=others.find(p=>p.id===debt?.to)?.id??g.config.banker;
  const partner=groupOf(g,self.id)?.members.find(id=>id!==self.id);
  const targets=kind==='bankLoan'?others.filter(p=>p.id===g.config.banker):kind==='dissolve'?others.filter(p=>p.id===partner):kind==='settlement'?others.filter(p=>p.id===approver):kind==='exchange'?others.filter(p=>!sameUnit(g,self.id,p.id)):others;
  const to=targets.some(p=>p.id===recipient)?recipient:targets[0]?.id??'';
  const assets=board(g.config.size).filter(s=>s.price);
  const yours=assets.filter(s=>g.ownership[s.id]===self.id&&!pledged(g,s.id));
  const theirs=assets.filter(s=>g.ownership[s.id]===to&&!pledged(g,s.id));
  const selected=yours.find(s=>s.id===property)??yours[0];
  const exchangeOut=yours.find(deed=>deed.id===property);
  const exchangeIn=theirs.find(deed=>deed.id===swap);
  const exchangeOverLimit=kind==='exchange'&&exchangeOut&&exchangeIn&&
    Math.max(exchangeOut.price!,exchangeIn.price!)>2*Math.min(exchangeOut.price!,exchangeIn.price!);
  const concession=kind==='rent'||kind==='sale'||kind==='loan'||kind==='combined';
  const percent=kind==='rent'?(discount||25):discount;
  const quote=bankPresets[preset],total=Math.ceil(amount*(100+quote.fee)/100);
  const mortgage=yours.filter(s=>collateral.includes(s.id)).reduce((sum,s)=>sum+collateralValue(s),0);
  const discountOwner=selfPays?to:self.id;
  const discountDeeds=assets.filter(s=>g.ownership[s.id]===discountOwner);
  const shareOwner=shareFromSelf?self.id:to;
  const shareDeeds=assets.filter(s=>g.ownership[s.id]===shareOwner);
  const borrowerDeeds=selfBorrows?yours:theirs;
  const actualSharePercent=kind==='revenue'?(sharePercent||20):sharePercent;
  const shareId=shareDeeds.find(s=>s.id===shareProperty)?.id??shareDeeds[0]?.id;
  function preparedTerms():Terms|undefined{
    if(!to)return;
    const rule:Concession|undefined=percent>0?{
      payer:selfPays?self.id:to,owner:selfPays?to:self.id,property:discountDeeds.find(s=>s.id===discountProperty)?.id,percent,rounds:duration
    }:undefined;
    const share=actualSharePercent&&shareId?{property:shareId,owner:shareOwner,recipient:shareFromSelf?to:self.id,percent:actualSharePercent,rounds:duration,category:shareCategory}:undefined;
    let terms:Terms;
    switch(kind){
      case 'exchange':{
        if(!exchangeOut||!exchangeIn||exchangeOverLimit)return;
        terms={kind:'combined',give:{cash:0,property},receive:{cash:0,property:swap}};
        break;
      }
      case 'combined':terms={kind,give:{cash:amount,property:property||undefined},receive:{cash:receiveCash,property:swap||undefined},discount:rule,share};break;
      case 'revenue':if(!share)return;terms={kind,share};break;
      case 'sale':if(!selected)return;terms={kind,property:selected.id,swap:swap||undefined,cash:amount,deferred,instalments:count,discount:rule};break;
      case 'rent':if(!rule)return;terms={kind,discount:rule};break;
      case 'loan':terms={kind,principal:amount,borrower:selfBorrows?self.id:to,feePercent:fee,instalments:count,discount:rule,collateral:borrowerDeeds.filter(s=>collateral.includes(s.id)).map(s=>s.id)};break;
      case 'bankLoan':
        if(amount<=0||amount>mortgage)return;
        terms={kind,principal:amount,preset,collateral:yours.filter(s=>collateral.includes(s.id)).map(s=>s.id)};break;
      case 'coalition':terms={kind,split};break;
      case 'dissolve':terms={kind};break;
      case 'adjustment':terms={kind,amount};break;
      case 'settlement':if(!debt)return;terms={kind,debt:debt.id,amount};break;
    }
    return terms;
  }
  const preview=preparedTerms();
  function submit(e:FormEvent){
    e.preventDefault();
    if(!preview)return;
    if(counter)act({type:'respond',data:{id:counter.id,counter:{terms:preview,note}}});
    else act({type:'propose',data:{to,terms:preview,note}});
  }
  return <form className="proposal-form" onSubmit={submit}>
    <label>{banking?'Bank Manager':'1. Choose player'}<select required value={to} onChange={e=>{setRecipient(e.target.value);setSwap('')}}>
      {!targets.length&&<option value="">No eligible player</option>}
      {targets.map(p=><option value={p.id} key={p.id}>{p.name}</option>)}
    </select></label>
    {!banking&&<>
      <label>2. Agreement type<select value={kind} onChange={e=>{setKind(e.target.value as ProposalKind);setAmount(0);setProperty(initialDeed??'');setSwap('');setDiscount(0)}}>
        {Object.entries(proposalLabels).filter(([key])=>key!=='bankLoan'&&(key!=='adjustment'||g.config.banker===self.id)&&(key!=='dissolve'||partner)&&(key!=='settlement'||debts.length>0)).map(([key,label])=><option value={key} key={key}>{label}</option>)}
      </select></label>
      <div className="agreement-sides"><span><ProfileAvatar profile={self}/> I GIVE</span><span><ProfileAvatar profile={g.players.find(p=>p.id===to)}/> I RECEIVE</span></div>
    </>}
    {kind==='exchange'&&<div className="agreement-sides">
      <DeedPicker g={g} title="Deed I give" options={yours} value={property} onChange={setProperty} required/>
      <DeedPicker g={g} title="Deed I receive" options={theirs} value={swap} onChange={setSwap} required/>
    </div>}
    {exchangeOverLimit&&<p role="status">For a direct exchange, the higher deed price can be at most twice the lower one.</p>}
    {kind==='combined'&&<div className="agreement-sides">
      <div><label>My cash<input type="number" min="0" value={amount} onChange={e=>setAmount(Number(e.target.value))}/></label><DeedPicker g={g} title="My deed" options={yours} value={property} onChange={setProperty}/></div>
      <div><label>Their cash<input type="number" min="0" value={receiveCash} onChange={e=>setReceiveCash(Number(e.target.value))}/></label><DeedPicker g={g} title="Their deed" options={theirs} value={swap} onChange={setSwap}/></div>
    </div>}
    {(kind==='combined'||kind==='revenue')&&<>
      <label>Revenue share<select value={actualSharePercent} onChange={e=>setSharePercent(Number(e.target.value))}>{kind==='combined'&&<option value="0">None</option>}{[10,20,25,30,40,50].map(n=><option key={n} value={n}>{n}%</option>)}</select></label>
      {actualSharePercent>0&&<>
        <label>Grant revenue from<select value={shareFromSelf?'mine':'theirs'} onChange={e=>setShareFromSelf(e.target.value==='mine')}><option value="mine">My deed</option><option value="theirs">Their deed</option></select></label>
        <DeedPicker g={g} title="Revenue deed" options={shareDeeds} value={shareId??''} onChange={setShareProperty}/>
        <label>Share of<select value={shareCategory} onChange={e=>setShareCategory(e.target.value as typeof shareCategory)}><option value="rent">Collected rent</option><option value="proceeds">Cash proceeds collected at sale</option></select></label>
        <label>Duration in table rounds<input type="number" min="1" max="100" value={duration} onChange={e=>setDuration(Number(e.target.value))}/></label>
      </>}
    </>}
    {kind==='sale'&&<>
      <label>Your deed<select required value={selected?.id??''} onChange={e=>setProperty(e.target.value)}>
        {!yours.length&&<option value="">No available deeds</option>}
        {yours.map(s=><option value={s.id} key={s.id}>{name(s,g.config.theme)}</option>)}
      </select></label>
      <label>Deed to receive<select value={swap} onChange={e=>setSwap(e.target.value)}><option value="">No swap</option>{theirs.map(s=><option value={s.id} key={s.id}>{name(s,g.config.theme)}</option>)}</select></label>
      <label>Deferred amount<input type="number" min="0" value={deferred} onChange={e=>setDeferred(Number(e.target.value))}/></label>
    </>}
    {['sale','loan','bankLoan','adjustment'].includes(kind)&&<label>{kind==='sale'?'Cash at signing':kind==='adjustment'?'Cash correction':'Principal'}<input type="number" required min={kind==='adjustment'?undefined:kind==='sale'?0:1} value={amount} onChange={e=>setAmount(Number(e.target.value))}/></label>}
    {kind==='settlement'&&<>
      <label>Outstanding payment<select value={debt?.id??''} onChange={e=>setDebtId(e.target.value)}>
        {debts.map(item=><option key={item.id} value={item.id}>{item.reason} · {money(item.amount)}</option>)}
      </select></label>
      <label>Settlement amount<input type="number" min="0" max={debt?.amount} value={amount} onChange={e=>setAmount(Number(e.target.value))}/></label>
    </>}
    {kind==='loan'&&<>
      <label>Loan direction<select value={selfBorrows?'borrow':'lend'} onChange={e=>setSelfBorrows(e.target.value==='borrow')}><option value="lend">I lend</option><option value="borrow">I borrow</option></select></label>
      <label>Fixed interest for the term<select value={fee} onChange={e=>setFee(Number(e.target.value))}>{Array.from({length:25},(_,i)=>i+1).map(n=><option key={n} value={n}>{n}%</option>)}</select></label>
      <fieldset><legend>Optional collateral</legend>{borrowerDeeds.map(s=><label className="check-field" key={s.id}><input type="checkbox" checked={collateral.includes(s.id)} onChange={e=>setCollateral(ids=>e.target.checked?[...ids,s.id]:ids.filter(id=>id!==s.id))}/>{name(s,g.config.theme)} · {money(collateralValue(s))}</label>)}</fieldset>
    </>}
    {(kind==='loan'||kind==='sale'&&deferred>0)&&<label>Installments (one per GO)<input type="number" min="1" max="30" value={count} onChange={e=>setCount(Number(e.target.value))}/></label>}
    {kind==='bankLoan'&&<>
      <label>Repayment plan<select value={preset} onChange={e=>setPreset(e.target.value as typeof preset)}><option value="fast">Fast · 3 payments · 10% fee</option><option value="flexible">Flexible · 6 payments · 20% fee</option></select></label>
      <fieldset><legend>Mortgage collateral</legend>{yours.map(s=><label className="check-field" key={s.id}><input type="checkbox" checked={collateral.includes(s.id)} onChange={e=>setCollateral(ids=>e.target.checked?[...ids,s.id]:ids.filter(id=>id!==s.id))}/>{name(s,g.config.theme)} · {money(collateralValue(s))}</label>)}</fieldset>
      <small>Collateral limit {money(mortgage)} · {quote.fee}% fixed fee · {money(total)} total · up to {money(Math.ceil(total/quote.installments))} per GO</small>
    </>}
    {kind==='coalition'&&<label>Cash split<select value={split} onChange={e=>setSplit(Number(e.target.value) as typeof split)}>{coalitionSplits.map(r=><option value={r} key={r}>{r} / {100-r}</option>)}</select></label>}
    {concession&&<>
      <label>Rent discount<select value={percent} onChange={e=>setDiscount(Number(e.target.value))}>{kind!=='rent'&&<option value="0">None</option>}{discountPresets.map(n=><option key={n} value={n}>{n}%</option>)}</select></label>
      {percent>0&&<>
        <label>Who pays discounted rent?<select value={selfPays?'me':'them'} onChange={e=>setSelfPays(e.target.value==='me')}><option value="me">Me</option><option value="them">Recipient</option></select></label>
        <label>Applies to<select value={discountProperty} onChange={e=>setDiscountProperty(e.target.value)}><option value="">All applicable deeds</option>{discountDeeds.map(s=><option value={s.id} key={s.id}>{name(s,g.config.theme)}</option>)}</select></label>
        <label>Expires after table rounds<input type="number" min="1" max="100" value={duration} onChange={e=>setDuration(Number(e.target.value))}/></label>
      </>}
    </>}
    <label>{kind==='adjustment'?'Required explanation':'Notes (descriptive only)'}<textarea maxLength={320} value={note} required={kind==='adjustment'} onChange={e=>setNote(e.target.value)}/></label>
    <section className="contract-preview"><h4>Preview · Draft</h4>{preview&&summary(g,{id:'preview',from:self.id,to,terms:preview,note,signatures:[],status:'pending'}).map(row=><p key={row}>{row}</p>)}<small>{banking?'Active after the Bank Manager approves. Funds come from the bank.':'Active after both players sign this exact revision.'}</small></section>
    <button className="primary" disabled={!preview}>{banking?'Request Bank Manager approval':counter?'Sign and send counteroffer':'Sign and send'}</button>
  </form>;
}

export function LoanPanel({g,self,act}:Props){
  const [apply,setApply]=useState(false);
  const e=g.economy,coalition=groupOf(g,self.id);
  const debts=e?.debts.filter(d=>d.from===self.id)??[];
  const loans=e?.loans.filter(l=>l.borrower===self.id&&l.remaining>0)??[];
  const titles=board(g.config.size);
  const banker=g.players.find(player=>player.id===g.config.banker&&!player.bankrupt);
  const bankOffers=e?.agreements.filter(a=>a.terms.kind==='bankLoan'&&a.status==='pending'&&(a.from===self.id||a.to===self.id))??[];
  const mortgageIssue=g.status!=='playing'?'Bank loans open when the match starts.':g.pending?.type==='auction'?'Finish the active auction first.':
    !banker?'There is no active Bank Manager.':banker.id===self.id?'Bank Managers cannot approve their own bank loans.':
    !titles.some(s=>s.price&&g.ownership[s.id]===self.id&&!pledged(g,s.id))?'Own an unpledged deed to mortgage it.':'';
  return <section className="loans" id="bank-panel" tabIndex={-1}>
    <h3>Banking</h3>
    <p>Bank Manager · {banker?.name??'Unavailable'}</p>
    <button onClick={()=>setApply(open=>!open)}>{apply?'Close bank application':'Mortgage property / Apply for bank loan'}</button>
    {apply&&(mortgageIssue?<p role="status">{mortgageIssue}</p>:<ProposalForm g={g} self={self} act={act} banking/>)}
    {bankOffers.map(offer=><article key={offer.id}>
      <b>{offer.to===self.id?'Bank Manager Approval Required':'Waiting for Bank Manager approval'}</b>
      {summary(g,offer).map(row=><p key={row}>{row}</p>)}
      <p>Approval uses bank funds and leaves the approving player’s personal balance unchanged.</p>
      {offer.to===self.id&&<button className="primary" onClick={()=>act({type:'respond',data:{id:offer.id,accept:true}})}>Approve from bank funds</button>}
      <button onClick={()=>act({type:'respond',data:{id:offer.id,accept:false}})}>{offer.to===self.id?'Decline bank loan':'Withdraw application'}</button>
    </article>)}
    {coalition&&<p>Coalition cash pool · {coalition.members.map(id=>g.players.find(p=>p.id===id)?.name).join(' & ')}</p>}
    {debts.length>0&&<div className="recovery"><b>Financial recovery</b>{debts.map(d=><p key={d.id}>{d.reason} · {money(d.amount)}</p>)}<p>Sell a deed or arrange funding in Agreements. Overdraft limit {money(g.config.debtLimit)}.</p><button onClick={()=>act({type:'settleDebt'})}>Settle next payment</button></div>}
    {loans.length>0&&<h3>Active loans &amp; collateral</h3>}
    {loans.map(l=><article key={l.id}>
      <b>{l.lender?g.players.find(p=>p.id===l.lender)?.name:'Bank'} · {money(l.remaining)} outstanding</b>
      <p>Next {money(Math.min(l.emi,l.remaining))} · {l.installments} installments left</p>
      {l.collateral.length>0&&<p>Collateral · {l.collateral.map(id=>name(titles.find(s=>s.id===id)!,g.config.theme)).join(', ')}</p>}
      {balance(g,self)<l.remaining&&<p>Early repayment requires {money(l.remaining)} in available cash.</p>}
      <button disabled={balance(g,self)<l.remaining} onClick={()=>act({type:'repay',data:{id:l.id}})}>{l.lender?'Repay player early':'Unmortgage · repay in full'}</button>
    </article>)}
  </section>;
}

export function MarketPanel({g,self,act,initialDeed}:{initialDeed?:string}&Props){
  const [chat,setChat]=useState(''),[ownDeed,setOwnDeed]=useState('');
  const e=g.economy,negotiation=g.phase==='negotiation';
  const market=g.status==='playing'&&!self.bankrupt&&(negotiation||Boolean(e?.debts.length));
  const titles=board(g.config.size).filter(s=>g.ownership[s.id]===self.id&&!pledged(g,s.id));
  const active=g.players.filter(p=>!p.bankrupt);
  const pending=Boolean(g.pending||e?.debts.length||e?.agreements.some(a=>a.status==='pending'));
  const deed=titles.find(s=>s.id===ownDeed)??titles[0];
  const player=(id:string)=>g.players.find(p=>p.id===id);
  const contracts=(e?.agreements??[]).filter(a=>a.terms.kind!=='bankLoan'&&(a.from===self.id||a.to===self.id)).reverse();
  const [counterId,setCounterId]=useState('');
  const [agreementFilter,setAgreementFilter]=useState('All agreements');
  const counter=contracts.find(a=>a.id===counterId&&a.status==='pending'&&a.to===self.id);
  const allowance=INITIATIONS_PER_SESSION-(e?.initiations?.[self.id]??0);
  const filtered=contracts.filter(a=>{
    const t=a.terms,state=contractState(g,a),loan=e?.loans.find(record=>record.id===a.id);
    switch(agreementFilter){
      case 'Active agreements':return state==='Active'||state==='Payment due';
      case 'Pending offers':return a.status==='pending';
      case 'Loans given':return loan?.lender===self.id;
      case 'Loans taken':return loan?.borrower===self.id;
      case 'Property revenue shares':return 'share' in t&&Boolean(t.share);
      case 'Rent discounts':return 'discount' in t&&Boolean(t.discount);
      case 'Coalitions':return t.kind==='coalition'||t.kind==='dissolve';
      case 'Collateral':return Boolean(loan?.collateral.length);
      case 'Completed and expired':return ['Completed','Expired','Closed','Superseded'].includes(state);
      default:return true;
    }
  });
  return <div className="market-panel">
    <section id="negotiation-progress" tabIndex={-1}>
      <h3>Negotiation laps</h3>
      {!negotiation&&<p>The builder opens when every active player has walked a full lap and crossed GO. The last landing must resolve first.</p>}
      {active.map(player=>{
        const complete=e?.lapComplete?.includes(player.id);
        const walked=e?.lapSteps?.[player.id]??0;
        return <p key={player.id}>{player.name} · {complete?'Complete':walked>=g.config.size?'Waiting to cross GO':walked+' / '+g.config.size+' spaces'}</p>;
      })}
    </section>
    {negotiation&&<section>
      <h3>Negotiation · round {e?.round}</h3>
      {active.map(p=><p key={p.id}>{p.name} · {e?.ready.includes(p.id)?'Ready':'Negotiating'}</p>)}
      <p>{allowance} of {INITIATIONS_PER_SESSION} initiations left</p>
      <button className="primary" disabled={self.bankrupt||pending&&!e?.ready.includes(self.id)} onClick={()=>act({type:'continue',data:{ready:!e?.ready.includes(self.id)}})}>{e?.ready.includes(self.id)?'Withdraw readiness':'Ready to continue'}</button>
      {pending&&<small>Resolve open votes, payments, and agreements first.</small>}
    </section>}
    {market&&<><section>
      <h3>Sell a deed</h3>
      {deed?<><select aria-label="Deed to sell" value={deed.id} onChange={e=>setOwnDeed(e.target.value)}>{titles.map(s=><option key={s.id} value={s.id}>{name(s,g.config.theme)}</option>)}</select>
      <button disabled={g.pending?.type==='auction'} onClick={()=>act({type:'sellBank',data:{id:deed.id}})}>Sell to bank · {money(bankValue(g,deed))}</button>
      {negotiation&&<button disabled={Boolean(g.pending)} onClick={()=>act({type:'auctionOwned',data:{id:deed.id}})}>Open owner auction</button>}</>:<p>No unpledged deeds.</p>}
    </section><section><h3>{counter?'Counter revision '+(counter.revision??1):'Draft an agreement'}</h3>
      {counter&&<button onClick={()=>setCounterId('')}>Cancel counteroffer</button>}
      {(counter||!negotiation||allowance>0)&&<ProposalForm key={counter?.id??initialDeed??'new'} g={g} self={self} act={act} counter={counter} initialDeed={initialDeed}/>}
    </section></>}
    <section className="contracts"><h3>Agreements</h3>
      {contracts.length>0&&<select aria-label="Filter agreements" value={agreementFilter} onChange={event=>setAgreementFilter(event.target.value)}>
        {['All agreements','Active agreements','Pending offers','Loans given','Loans taken','Property revenue shares','Rent discounts','Coalitions','Collateral','Completed and expired'].map(label=><option key={label}>{label}</option>)}
      </select>}
      {filtered.map(a=>{
        const state=contractState(g,a),loan=e?.loans.find(record=>record.id===a.id);
        const status=a.status==='pending'&&a.from===self.id?'Proposal sent · Awaiting signature':
          a.status==='pending'&&(a.revision??1)>1?'Counteroffer received':state;
        return <article className={'contract '+(state==='Active'?'executed':a.status==='pending'?'pending':'')} key={a.id}>
        <details open={a.status==='pending'||undefined}>
          <summary><b>{deedExchange(a.terms)?'Deed exchange':labels[a.terms.kind]} · {status} · Rev {a.revision??1}</b><small>{player(a.from===self.id?a.to:a.from)?.name}</small></summary>
          <div className="signers">{[a.from,a.to].map(id=><span key={id}><ProfileAvatar profile={player(id)}/> {player(id)?.name} {a.signatures.includes(id)?'✓':''}</span>)}</div>
          {summary(g,a).map(row=><p key={row}>{row}</p>)}
          {loan&&<p>{money(loan.remaining)} outstanding · {loan.installments} installments remaining</p>}
          {a.note&&<p>Notes · {a.note}</p>}
        </details>
        {a.status==='pending'&&g.status==='playing'&&<>
          {a.to===self.id&&<button className="primary" onClick={()=>act({type:'respond',data:{id:a.id,accept:true}})}>Countersign</button>}
          {a.to===self.id&&market&&<button onClick={()=>setCounterId(a.id)}>Counteroffer</button>}
          <button onClick={()=>act({type:'respond',data:{id:a.id,accept:false}})}>{a.from===self.id?'Withdraw':'Decline'}</button>
        </>}
      </article>})}
      {!filtered.length&&<p>{contracts.length?'No agreements match this category.':'No agreements yet.'}</p>}
    </section>
    <section><h3>Table chat</h3>
      <div className="chat-log" role="log">{e?.chat.slice(-20).map(message=><p key={message.id}><b>{player(message.from)?.name}</b> {message.text}</p>)}</div>
      <form className="inline" onSubmit={event=>{event.preventDefault();if(chat.trim()){act({type:'chat',data:{text:chat}});setChat('')}}}><input aria-label="Chat message" maxLength={280} value={chat} onChange={e=>setChat(e.target.value)}/><button>Send</button></form>
    </section>
  </div>;
}
