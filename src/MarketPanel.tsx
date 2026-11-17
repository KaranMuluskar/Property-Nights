import {useState,type FormEvent} from 'react';
import {board,money,name} from '../shared/board.js';
import {balance,bankPresets,bankValue,collateralValue,groupOf,pledged,type Agreement,type Concession,type Terms} from '../shared/economy.js';
import type {Action,Game,Player} from '../shared/game.js';
import {ProfileAvatar} from './ProfilePhoto.js';

type Props={g:Game;self:Player;act:(action:Action)=>void};
const labels:Record<Terms['kind'],string>={
  sale:'Private sale',rent:'Rent concession',loan:'Player loan',bankLoan:'Bank loan / mortgage',
  coalition:'Coalition',dissolve:'Dissolve coalition',adjustment:'Banker correction',settlement:'Debt settlement'
};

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
    rows.push(player(t.kind==='loan'?t.borrower:a.from)+' borrows '+money(t.principal)+' · fee '+money(total-t.principal));
    rows.push(count+' GO installments · up to '+money(Math.ceil(total/count))+' each · '+money(total)+' total');
    if(t.kind==='bankLoan')rows.push('Collateral · '+t.collateral.map(title).join(', '));
  }
  if(t.kind==='adjustment')rows.push('Cash correction · '+money(t.amount));
  if(t.kind==='settlement')rows.push('Pay '+money(t.amount)+' now. The signed settlement clears the remaining amount due on this payment.');
  if(t.kind==='coalition')rows.push('Share cash, deeds and victory score · '+t.split+'/'+(100-t.split)+' cash split at dissolution');
  if(t.kind==='dissolve')rows.push('Split the cash pool as agreed. Each player keeps their titled deeds. Shared liabilities must be settled first.');
  const d='discount' in t?t.discount:undefined;
  if(d)rows.push(player(d.owner)+' grants '+player(d.payer)+' '+d.percent+'% off '+(d.property?title(d.property):'their deeds')+' for '+d.rounds+' table rounds'+(a.round===undefined?'':' · expires at round '+(a.round+d.rounds)));
  return rows;
}

function ProposalForm({g,self,act}:Props){
  const [kind,setKind]=useState<Terms['kind']>('sale');
  const [recipient,setRecipient]=useState('');
  const [property,setProperty]=useState(''),[swap,setSwap]=useState('');
  const [amount,setAmount]=useState(0),[deferred,setDeferred]=useState(0),[count,setCount]=useState(3),[fee,setFee]=useState(0);
  const [discount,setDiscount]=useState(0),[discountProperty,setDiscountProperty]=useState(''),[duration,setDuration]=useState(3);
  const [selfPays,setSelfPays]=useState(true),[selfBorrows,setSelfBorrows]=useState(false);
  const [split,setSplit]=useState<50|60|70>(50),[preset,setPreset]=useState<'fast'|'flexible'>('fast');
  const [collateral,setCollateral]=useState<string[]>([]),[note,setNote]=useState('');
  const [debtId,setDebtId]=useState('');
  const others=g.players.filter(p=>!p.bankrupt&&p.id!==self.id);
  const debts=(g.economy?.debts??[]).filter(debt=>debt.from===self.id);
  const debt=debts.find(item=>item.id===debtId)??debts[0];
  const approver=others.find(p=>p.id===debt?.to)?.id??g.config.banker;
  const partner=groupOf(g,self.id)?.members.find(id=>id!==self.id);
  const targets=kind==='bankLoan'?others.filter(p=>p.id===g.config.banker):kind==='dissolve'?others.filter(p=>p.id===partner):kind==='settlement'?others.filter(p=>p.id===approver):others;
  const to=targets.some(p=>p.id===recipient)?recipient:targets[0]?.id??'';
  const assets=board(g.config.size).filter(s=>s.price);
  const yours=assets.filter(s=>g.ownership[s.id]===self.id&&!pledged(g,s.id));
  const theirs=assets.filter(s=>g.ownership[s.id]===to&&!pledged(g,s.id));
  const selected=yours.find(s=>s.id===property)??yours[0];
  const concession=kind==='rent'||kind==='sale'||kind==='loan';
  const percent=kind==='rent'?(discount||25):discount;
  const quote=bankPresets[preset],total=Math.ceil(amount*(100+quote.fee)/100);
  const mortgage=yours.filter(s=>collateral.includes(s.id)).reduce((sum,s)=>sum+collateralValue(s),0);
  function submit(e:FormEvent){
    e.preventDefault();
    if(!to)return;
    const rule:Concession|undefined=percent===25||percent===50?{
      payer:selfPays?self.id:to,owner:selfPays?to:self.id,property:discountProperty||undefined,percent,rounds:duration
    }:undefined;
    let terms:Terms;
    switch(kind){
      case 'sale':if(!selected)return;terms={kind,property:selected.id,swap:swap||undefined,cash:amount,deferred,instalments:count,discount:rule};break;
      case 'rent':if(!rule)return;terms={kind,discount:rule};break;
      case 'loan':terms={kind,principal:amount,borrower:selfBorrows?self.id:to,feePercent:fee,instalments:count,discount:rule};break;
      case 'bankLoan':terms={kind,principal:amount,preset,collateral:yours.filter(s=>collateral.includes(s.id)).map(s=>s.id)};break;
      case 'coalition':terms={kind,split};break;
      case 'dissolve':terms={kind};break;
      case 'adjustment':terms={kind,amount};break;
      case 'settlement':if(!debt)return;terms={kind,debt:debt.id,amount};break;
    }
    act({type:'propose',data:{to,terms,note}});
  }
  return <form className="proposal-form" onSubmit={submit}>
    <label>Agreement<select value={kind} onChange={e=>{setKind(e.target.value as Terms['kind']);setAmount(0);setProperty('');setSwap('');setDiscount(0)}}>
      {Object.entries(labels).filter(([key])=>(key!=='adjustment'||g.config.banker===self.id)&&(key!=='dissolve'||partner)&&(key!=='settlement'||debts.length>0)).map(([key,label])=><option value={key} key={key}>{label}</option>)}
    </select></label>
    <label>Recipient<select required value={to} onChange={e=>{setRecipient(e.target.value);setSwap('')}}>
      {!targets.length&&<option value="">No eligible player</option>}
      {targets.map(p=><option value={p.id} key={p.id}>{p.name}</option>)}
    </select></label>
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
      <label>Finance fee (%)<input type="number" min="0" max="100" value={fee} onChange={e=>setFee(Number(e.target.value))}/></label>
    </>}
    {(kind==='loan'||kind==='sale'&&deferred>0)&&<label>Installments (one per GO)<input type="number" min="1" max="30" value={count} onChange={e=>setCount(Number(e.target.value))}/></label>}
    {kind==='bankLoan'&&<>
      <label>Repayment plan<select value={preset} onChange={e=>setPreset(e.target.value as typeof preset)}><option value="fast">Fast · 3 payments · 10% fee</option><option value="flexible">Flexible · 6 payments · 20% fee</option></select></label>
      <fieldset><legend>Mortgage collateral</legend>{yours.map(s=><label className="check-field" key={s.id}><input type="checkbox" checked={collateral.includes(s.id)} onChange={e=>setCollateral(ids=>e.target.checked?[...ids,s.id]:ids.filter(id=>id!==s.id))}/>{name(s,g.config.theme)} · {money(collateralValue(s))}</label>)}</fieldset>
      <small>Collateral limit {money(mortgage)} · {money(total)} total · up to {money(Math.ceil(total/quote.installments))} each</small>
    </>}
    {kind==='coalition'&&<label>Cash split<select value={split} onChange={e=>setSplit(Number(e.target.value) as typeof split)}>{[50,60,70].map(r=><option value={r} key={r}>{r} / {100-r}</option>)}</select></label>}
    {concession&&<>
      <label>Rent discount<select value={percent} onChange={e=>setDiscount(Number(e.target.value))}>{kind!=='rent'&&<option value="0">None</option>}<option value="25">25%</option><option value="50">50%</option></select></label>
      {percent>0&&<>
        <label>Who pays discounted rent?<select value={selfPays?'me':'them'} onChange={e=>setSelfPays(e.target.value==='me')}><option value="me">Me</option><option value="them">Recipient</option></select></label>
        <label>Applies to<select value={discountProperty} onChange={e=>setDiscountProperty(e.target.value)}><option value="">All applicable deeds</option>{assets.map(s=><option value={s.id} key={s.id}>{name(s,g.config.theme)}</option>)}</select></label>
        <label>Expires after table rounds<input type="number" min="1" max="100" value={duration} onChange={e=>setDuration(Number(e.target.value))}/></label>
      </>}
    </>}
    <label>{kind==='adjustment'?'Required explanation':'Notes (descriptive only)'}<textarea maxLength={320} value={note} required={kind==='adjustment'} onChange={e=>setNote(e.target.value)}/></label>
    <button className="primary" disabled={!to}>Sign and send</button>
  </form>;
}

export function LoanPanel({g,self,act}:Props){
  const e=g.economy,coalition=groupOf(g,self.id);
  const debts=e?.debts.filter(d=>d.from===self.id)??[];
  const loans=e?.loans.filter(l=>l.borrower===self.id&&l.remaining>0)??[];
  const titles=board(g.config.size);
  return <section className="loans">
    {coalition&&<p>Coalition cash pool · {coalition.members.map(id=>g.players.find(p=>p.id===id)?.name).join(' & ')}</p>}
    {debts.length>0&&<div className="recovery"><b>Financial recovery</b>{debts.map(d=><p key={d.id}>{d.reason} · {money(d.amount)}</p>)}<p>Sell a deed or arrange funding in Agreements. Overdraft limit {money(g.config.debtLimit)}.</p><button onClick={()=>act({type:'settleDebt'})}>Settle next payment</button></div>}
    {loans.length>0&&<h3>Your loans</h3>}
    {loans.map(l=><article key={l.id}>
      <b>{l.lender?g.players.find(p=>p.id===l.lender)?.name:'Bank'} · {money(l.remaining)} outstanding</b>
      <p>Next {money(Math.min(l.emi,l.remaining))} · {l.installments} installments left</p>
      {l.collateral.length>0&&<p>Collateral · {l.collateral.map(id=>name(titles.find(s=>s.id===id)!,g.config.theme)).join(', ')}</p>}
      <button disabled={balance(g,self)<l.remaining} onClick={()=>act({type:'repay',data:{id:l.id}})}>Repay early</button>
    </article>)}
  </section>;
}

export function MarketPanel({g,self,act}:Props){
  const [chat,setChat]=useState(''),[ownDeed,setOwnDeed]=useState('');
  const e=g.economy,negotiation=g.phase==='negotiation';
  const market=g.status==='playing'&&!self.bankrupt&&(negotiation||Boolean(e?.debts.length));
  const titles=board(g.config.size).filter(s=>g.ownership[s.id]===self.id&&!pledged(g,s.id));
  const active=g.players.filter(p=>!p.bankrupt);
  const pending=Boolean(g.pending||e?.debts.length||e?.agreements.some(a=>a.status==='pending'));
  const deed=titles.find(s=>s.id===ownDeed)??titles[0];
  const player=(id:string)=>g.players.find(p=>p.id===id);
  const contracts=(e?.agreements??[]).filter(a=>a.from===self.id||a.to===self.id).reverse();
  return <div className="market-panel">
    {negotiation&&<section>
      <h3>Negotiation · round {e?.round}</h3>
      {active.map(p=><p key={p.id}>{p.name} · {e?.ready.includes(p.id)?'Ready':'Negotiating'}</p>)}
      <button className="primary" disabled={self.bankrupt||pending||e?.ready.includes(self.id)} onClick={()=>act({type:'continue'})}>Ready to continue</button>
      {pending&&<small>Resolve open votes, payments, and agreements first.</small>}
    </section>}
    {market&&<><section>
      <h3>Sell a deed</h3>
      {deed?<><select aria-label="Deed to sell" value={deed.id} onChange={e=>setOwnDeed(e.target.value)}>{titles.map(s=><option key={s.id} value={s.id}>{name(s,g.config.theme)}</option>)}</select>
      <button disabled={g.pending?.type==='auction'} onClick={()=>act({type:'sellBank',data:{id:deed.id}})}>Sell to bank · {money(bankValue(g,deed))}</button>
      {negotiation&&<button disabled={Boolean(g.pending)} onClick={()=>act({type:'auctionOwned',data:{id:deed.id}})}>Open owner auction</button>}</>:<p>No unpledged deeds.</p>}
    </section><section><h3>Draft an agreement</h3><ProposalForm g={g} self={self} act={act}/></section></>}
    <section className="contracts"><h3>Agreements</h3>
      {contracts.map(a=><article className={'contract '+a.status} key={a.id}>
        <b>{labels[a.terms.kind]} · {a.status==='executed'?'Signed':a.status}</b>
        <div className="signers">{[a.from,a.to].map(id=><span key={id}><ProfileAvatar profile={player(id)}/> {player(id)?.name} {a.signatures.includes(id)?'✓':''}</span>)}</div>
        {summary(g,a).map(row=><p key={row}>{row}</p>)}
        {a.note&&<p>Notes · {a.note}</p>}
        {a.status==='pending'&&g.status==='playing'&&<>
          {a.to===self.id&&<button className="primary" onClick={()=>act({type:'respond',data:{id:a.id,accept:true}})}>Countersign</button>}
          <button onClick={()=>act({type:'respond',data:{id:a.id,accept:false}})}>{a.from===self.id?'Withdraw':'Decline'}</button>
        </>}
      </article>)}
      {!contracts.length&&<p>No agreements yet.</p>}
    </section>
    <section><h3>Table chat</h3>
      <div className="chat-log" role="log">{e?.chat.slice(-20).map(message=><p key={message.id}><b>{player(message.from)?.name}</b> {message.text}</p>)}</div>
      <form className="inline" onSubmit={event=>{event.preventDefault();if(chat.trim()){act({type:'chat',data:{text:chat}});setChat('')}}}><input aria-label="Chat message" maxLength={280} value={chat} onChange={e=>setChat(e.target.value)}/><button>Send</button></form>
    </section>
  </div>;
}
