const drawings = {
  roll: <><rect x="4" y="4" width="16" height="16" rx="3" fill="none" stroke="currentColor" strokeWidth="2"/>{[[8,8],[16,8],[12,12],[8,16],[16,16]].map(([x,y])=><circle key={x+'-'+y} cx={x} cy={y} r="1.25"/>)}</>,
  build: <path d="M2 11 12 3l10 8h-3v10h-5v-6h-4v6H5V11Z"/>,
  negotiate: <path d="M3 5h11v9H8l-5 4Zm13 4h5v11l-4-3h-6v-1h5Z"/>,
  auction: <path d="m6 3 2-2 8 8-2 2-2-2-8 8-2-2 8-8Zm9 9 3-3 4 4-3 3Zm-5 7h12v3H10Z"/>,
  bank: <path d="m2 8 10-5 10 5v2H2Zm2 4h3v6H4Zm6 0h4v6h-4Zm7 0h3v6h-3ZM2 20h20v2H2Z"/>,
  more: <><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></>,
};

export function TableActionIcon({type}: {type:keyof typeof drawings}) {
  return <svg className="dock-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">{drawings[type]}</svg>;
}
