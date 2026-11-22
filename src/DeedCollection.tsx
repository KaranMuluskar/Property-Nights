import {lazy,Suspense,useEffect,useRef,useState} from 'react';
import {colors,money,name,type Space} from '../shared/board.js';
import {bankValueDetails,collateralValue,pledged} from '../shared/economy.js';
import {ownedGroup,type Game} from '../shared/game.js';
import {locationSvg} from './locationArt.js';

const Miniature=lazy(()=>import('./MiniatureShowcase.js'));
const band=(s:Space)=>colors[s.group??'']??'#627d82';
const development=(g:Game,s:Space)=>g.buildings[s.id]===5?'Hotel':g.buildings[s.id]?(g.buildings[s.id]+' houses'):'Undeveloped';
function Artwork({space,g}:{space:Space;g:Game}){
  if(space.kind==='property')return <img className="deed-art" alt="" src={'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(locationSvg(space.id,g.config.theme,band(space)))}/>;
  return <span className="special-deed-art" aria-hidden="true">{space.kind==='rail'?'◀━▶':space.kind==='utility'?'ϟ':'◆'}</span>;
}

export function DeedCollection({g,spaces,onSelect}:{g:Game;spaces:Space[];onSelect:(space:Space)=>void}){
  const [sort,setSort]=useState('group'),[filter,setFilter]=useState('all');
  const displayed=spaces.filter(s=>filter==='all'||(filter==='pledged'?pledged(g,s.id):!pledged(g,s.id)));
  displayed.sort((a,b)=>{
    if(sort==='price')return (b.price??0)-(a.price??0);
    if(sort==='rent')return (b.rents?.[0]??0)-(a.rents?.[0]??0);
    if(sort==='development')return (g.buildings[b.id]??0)-(g.buildings[a.id]??0);
    return (a.group??a.kind).localeCompare(b.group??b.kind);
  });
  return <section className="hand" id="property-collection">
    <div className="hand-title"><h2>Your deeds</h2><span>{spaces.length} cards</span></div>
    {spaces.length>0&&<div className="deed-toolbar">
      <label>Sort <select value={sort} onChange={e=>setSort(e.target.value)}><option value="group">Color group</option><option value="price">Price</option><option value="rent">Base rent</option><option value="development">Development</option></select></label>
      <label>Mortgage <select value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">All deeds</option><option value="pledged">Pledged</option><option value="clear">Clear</option></select></label>
    </div>}
    <div className="deed-collection">
      {displayed.map(s=><button key={s.id} className={'collectible-deed'+(ownedGroup(g,s)?' complete-set':'')} onClick={()=>onSelect(s)}>
        <span className="collectible-band" style={{background:band(s)}}/>
        <span className="collectible-title">{name(s,g.config.theme)}</span>
        <Artwork space={s} g={g}/>
        <span>{money(s.price!)} · {g.players.find(p=>p.id===g.ownership[s.id])?.name??'Bank'}</span>
        <small>{[development(g,s),pledged(g,s.id)?'Pledged':'',ownedGroup(g,s)?'Complete set':''].filter(Boolean).join(' · ')}</small>
      </button>)}
      {!displayed.length&&<p>{spaces.length?'No deeds match this filter.':'Purchased deeds will appear here.'}</p>}
    </div>
  </section>;
}

export function DeedDialog({space,g,onClose,onBuild,onTrade,showModel,motion,buildIssue}:{
  space:Space;g:Game;onClose:()=>void;onBuild?:()=>void;onTrade?:()=>void;showModel:boolean;motion:boolean;buildIssue?:string;
}){
  const ref=useRef<HTMLDialogElement>(null),previous=useRef<HTMLElement|null>(null);
  useEffect(()=>{
    const dialog=ref.current;
    previous.current=document.activeElement as HTMLElement|null;
    dialog?.showModal();
    return()=>{dialog?.close();previous.current?.focus()};
  },[]);
  const owner=g.players.find(p=>p.id===g.ownership[space.id]);
  const rows:[string,string][]=[];
  if(space.price){
    rows.push(['Purchase price',money(space.price)],['Mortgage reference',money(collateralValue(space))],['Current status',pledged(g,space.id)?'Pledged':'Clear']);
    if(owner){
      const value=bankValueDetails(g,space);
      rows.push(['Bank sale base · '+value.baseRate+'%',money(value.base)],['Development premium · '+value.developmentRate+'%',money(value.development)],
        ['Bank sale proceeds',pledged(g,space.id)?'Release collateral first':money(value.total)]);
    }
  }
  space.rents?.forEach((value,level)=>rows.push([['Base rent','One house','Two houses','Three houses','Four houses','Hotel rent'][level],money(value)]));
  if(space.kind==='rail')[250000,500000,1000000,2000000].forEach((value,i)=>rows.push(['Stations owned · '+(i+1),money(value)]));
  if(space.kind==='utility')[40000,100000,140000,180000].slice(0,g.config.size===40?2:4).forEach((value,i)=>rows.push(['Utilities owned · '+(i+1),'Dice × '+money(value)]));
  if(space.houseCost)rows.push(['Construction / upgrade',money(space.houseCost)],['Development',development(g,space)]);
  if(space.kind==='incomeTax'||space.kind==='superTax')rows.push(['Paid to bank',money(space.kind==='incomeTax'?g.config.incomeTax:g.config.superTax)]);
  if(space.kind==='event')rows.push(['Landing effect','Draw and resolve one card']);
  const round=g.economy?.round??0;
  for(const agreement of g.economy?.agreements??[]){
    if(agreement.status!=='executed')continue;
    const {terms}=agreement;
    const discount='discount' in terms?terms.discount:undefined;
    const share='share' in terms?terms.share:undefined;
    if(discount?.owner===owner?.id&&discount&&(!discount.property||discount.property===space.id)&&round<(agreement.round??0)+discount.rounds){
      const payer=g.players.find(player=>player.id===discount.payer)?.name??'Player';
      rows.push(['Rent concession · '+payer,discount.percent+'% until round '+((agreement.round??0)+discount.rounds)]);
    }
    if(share?.property===space.id&&share.owner===owner?.id&&round<(agreement.round??0)+share.rounds&&!g.economy?.endedShares?.includes(agreement.id)){
      const recipient=g.players.find(player=>player.id===share.recipient)?.name??'Player';
      rows.push([share.category==='rent'?'Collected rent share':'Sale proceeds share',share.percent+'% to '+recipient]);
    }
  }
  const hasModel=['property','rail','utility','incomeTax','superTax'].includes(space.kind);
  return <dialog ref={ref} className="modal deed foreground-deed" aria-labelledby="foreground-deed-title"
    onCancel={event=>{event.preventDefault();onClose()}} onClick={event=>{if(event.target===ref.current)onClose()}}>
    <section>
      <button className="close" aria-label="Close deed" onClick={onClose}>×</button>
      <div className="deed-band" style={{background:band(space)}}/>
      <p className="eyebrow">{space.group??space.kind}</p>
      <h2 id="foreground-deed-title">{name(space,g.config.theme)}</h2>
      <p>Owner · {owner?.name??'Bank'}</p>
      {hasModel&&showModel?<Suspense fallback={<Artwork space={space} g={g}/>}><Miniature space={space} theme={g.config.theme} motion={motion}/></Suspense>:<Artwork space={space} g={g}/>}
      <dl className="deed-grid">{rows.map(([key,value],index)=><div key={index+':'+key}><dt>{key}</dt><dd>{value}</dd></div>)}</dl>
      {onBuild&&<button className="primary" onClick={onBuild}>Build · {money(space.houseCost!)}</button>}
      {buildIssue&&<p className="deed-build-issue">{buildIssue}</p>}
      {onTrade&&<button className="primary" onClick={onTrade}>Offer trade</button>}
    </section>
  </dialog>;
}
