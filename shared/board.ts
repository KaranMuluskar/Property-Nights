export type Theme='thane'|'london'; export type Size=40|52; export type Kind='property'|'rail'|'utility'|'event'|'incomeTax'|'superTax'|'go'|'jail'|'free'|'gotojail';
export type Space={id:string;kind:Kind;group?:string;names:[string,string];price?:number;rents?:number[];houseCost?:number;event?:'chance'|'community'|'bonus'};
// Integer values are in rupees/pounds-equivalent game units. The classic deed schedule is the UK
// £ schedule multiplied by 10,000, matching the Electronic Banking million-scale examples.
const p=(id:string,group:string,london:string,thane:string,price:number,rents:number[],houseCost:number):Space=>({id,kind:'property',group,names:[london,thane],price:price*10000,rents:rents.map(n=>n*10000),houseCost:houseCost*10000});
const classic=[
 p('old-kent','brown','Old Kent Road','Kalwa',60,[2,10,30,90,160,250],50),p('whitechapel','brown','Whitechapel Road','Mumbra',60,[4,20,60,180,320,450],50),
 p('angel','lightblue','The Angel, Islington','Kopri',100,[6,30,90,270,400,550],50),p('euston','lightblue','Euston Road','Rabodi',100,[6,30,90,270,400,550],50),p('pentonville','lightblue','Pentonville Road','Louiswadi',120,[8,40,100,300,450,600],50),
 p('pall-mall','pink','Pall Mall','Wagle Estate',140,[10,50,150,450,625,750],100),p('whitehall','pink','Whitehall','Vartak Nagar',140,[10,50,150,450,625,750],100),p('northumberland','pink','Northumberland Avenue','Uthalsar',160,[12,60,180,500,700,900],100),
 p('bow','orange','Bow Street','Jambli Naka',180,[14,70,200,550,750,950],100),p('marlborough','orange','Marlborough Street','Charai',180,[14,70,200,550,750,950],100),p('vine','orange','Vine Street','Korum Mall',200,[16,80,220,600,800,1000],100),
 p('strand','red','The Strand','Thane West',220,[18,90,250,700,875,1050],150),p('fleet','red','Fleet Street','Majiwada',220,[18,90,250,700,875,1050],150),p('trafalgar','red','Trafalgar Square','Viviana Mall',240,[20,100,300,750,925,1100],150),
 p('leicester','yellow','Leicester Square','Ghodbunder Road',260,[22,110,330,800,975,1150],150),p('coventry','yellow','Coventry Street','Vasant Vihar',260,[22,110,330,800,975,1150],150),p('piccadilly','yellow','Piccadilly','Neelkanth Palms',280,[22,120,360,850,1025,1200],150),
 p('regent','green','Regent Street','Hiranandani Meadows',300,[26,130,390,900,1100,1275],200),p('oxford','green','Oxford Street','Kolshet Road',300,[26,130,390,900,1100,1275],200),p('bond','green','Bond Street','Hiranandani Estate',320,[28,150,450,1000,1200,1400],200),
 p('park','darkblue','Park Lane','Naupada',350,[35,175,500,1100,1300,1500],200),p('mayfair','darkblue','Mayfair','Panch Pakhadi',400,[50,200,600,1400,1700,2000],200)
];
const extras=[p('southwark','sand','Southwark','Vitawa',80,[4,20,60,180,280,400],50),p('bermondsey','sand','Bermondsey','Lokmanya Nagar',90,[5,25,75,225,340,475],50),p('holborn','coral','Holborn','Khopat',170,[13,65,190,525,725,925],100),p('waterloo','teal','Waterloo','Ghodbunder Road – Patlipada',250,[21,105,315,775,950,1125],150),p('sloane','silver','Sloane Square','Pokhran Road No. 2',330,[30,160,465,1035,1235,1435],200),p('kensington','darkblue','Kensington','Talao Pali',370,[41,185,540,1220,1460,1700],200)];
const special=(id:string,kind:Kind,london:string,thane:string,event?:Space['event']):Space=>({id,kind,names:[london,thane],event,price:kind==='rail'?2000000:kind==='utility'?1500000:undefined});
const rails=[special('rail1','rail','King’s Cross Station','Thane Railway Station'),special('rail2','rail','Marylebone Station','Kalwa Railway Station'),special('rail3','rail','Fenchurch St Station','Mumbra Railway Station'),special('rail4','rail','Liverpool Street Station','Diva Junction')];
const utilities=[special('utility1','utility','Electric Company','Thane Electricity Board'),special('utility2','utility','Water Works','Thane Water Works'),special('utility3','utility','City Grid','Kapurbawdi Junction'),special('utility4','utility','Civic Services','Thane RTO')];
const corner=[special('go','go','GO','GO'),special('jail','jail','Jail / Just Visiting','Jail / Just Visiting'),special('free','free','Free Parking','Free Parking'),special('gotojail','gotojail','Go to Jail','Go to Jail')];
const event=(i:number,type:Space['event']='chance')=>special('event'+i,'event',type==='community'?'Community Chest':type==='bonus'?'City Bonus':'Chance',type==='community'?'Community Chest':type==='bonus'?'City Bonus':'Chance',type);
const incomeTax=special('income-tax','incomeTax','Income Tax','Income Tax');
const superTax=special('super-tax','superTax','Super Tax','Super Tax');
export function board(size:Size):Space[]{
 const c=classic,e=extras;
 if(size===40)return [corner[0],c[0],event(1,'community'),c[1],incomeTax,rails[0],c[2],event(3),c[3],c[4],corner[1],c[5],utilities[0],c[6],c[7],rails[1],c[8],event(4,'community'),c[9],c[10],corner[2],c[11],event(5),c[12],c[13],rails[2],c[14],c[15],utilities[1],c[16],corner[3],c[17],c[18],event(6,'community'),c[19],rails[3],event(7),c[20],superTax,c[21]];
 // Twelve spaces on each side between corners: 7 deeds, rail, utility, 3 events.
 const sides=[[c[0],c[1],e[0],e[1],c[2],c[3],c[4]],[c[5],c[6],c[7],e[2],c[8],c[9],c[10]],[c[11],c[12],c[13],e[3],c[14],c[15],c[16]],[c[17],c[18],c[19],e[4],c[20],e[5],c[21]]];
 const extendedGroups:Record<string,string>={northumberland:'coral',trafalgar:'teal',bond:'silver'};
 const out:Space[]=[];for(let side=0;side<4;side++){out.push(corner[side]);const a=sides[side].map(s=>extendedGroups[s.id]?{...s,group:extendedGroups[s.id]}:s);out.push(a[0],a[1],side===0?incomeTax:event(side*3+1,'community'),a[2],a[3],rails[side],a[4],event(side*3+2),a[5],utilities[side],a[6],side===3?superTax:event(side*3+3,'chance'));}return out;
}
export const name=(s:Space,t:Theme)=>s.names[t==='london'?0:1];
export const colors:Record<string,string>={brown:'#8b5a3c',sand:'#c5a777',lightblue:'#76c8e5',pink:'#d77da9',coral:'#ec8d77',orange:'#e99b48',red:'#cc5f60',teal:'#52aaa2',yellow:'#e8c75c',green:'#6fa77a',silver:'#a8afb8',darkblue:'#5268a1'};
export const money=(n:number)=>n>=1000000?(n/1000000).toFixed(n%1000000?1:0)+'M':(n/1000)+'K';
