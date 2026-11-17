import type {Theme} from '../shared/board.js';

type Motif='bridge'|'apartments'|'street'|'mall'|'highway'|'estate'|'tower'|'station'|'garden'|'plaza'|'industry'|'water'|'landmark'|'junction'|'market';
const thane:Record<string,[Motif,number]>={
 'old-kent':['bridge',1],'whitechapel':['apartments',2],angel:['street',3],euston:['street',4],pentonville:['apartments',5],
 'pall-mall':['industry',6],whitehall:['apartments',7],northumberland:['street',8],bow:['junction',9],marlborough:['market',10],vine:['mall',11],
 strand:['street',12],fleet:['highway',13],trafalgar:['mall',14],leicester:['highway',15],coventry:['estate',16],piccadilly:['tower',17],
 regent:['estate',18],oxford:['highway',19],bond:['estate',20],park:['street',21],mayfair:['tower',22],
 southwark:['bridge',23],bermondsey:['apartments',24],holborn:['junction',25],waterloo:['highway',26],sloane:['highway',27],kensington:['water',28]
};
const london:Record<string,[Motif,number]>={
 'old-kent':['street',1],'whitechapel':['street',2],angel:['landmark',3],euston:['station',4],pentonville:['street',5],
 'pall-mall':['landmark',6],whitehall:['landmark',7],northumberland:['landmark',8],bow:['street',9],marlborough:['market',10],vine:['street',11],
 strand:['street',12],fleet:['street',13],trafalgar:['plaza',14],leicester:['plaza',15],coventry:['market',16],piccadilly:['street',17],
 regent:['market',18],oxford:['market',19],bond:['market',20],park:['garden',21],mayfair:['estate',22],
 southwark:['bridge',23],bermondsey:['bridge',24],holborn:['landmark',25],waterloo:['station',26],sloane:['plaza',27],kensington:['estate',28]
};
const r=(x:number,y:number,w:number,h:number)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}"/>`;
const p=(d:string)=>`<path d="${d}"/>`;
const line=(x1:number,y1:number,x2:number,y2:number)=>p(`M${x1} ${y1}L${x2} ${y2}`);
const windows=(x:number,y:number,cols:number,rows:number,dx=17,dy=18)=>Array.from({length:cols*rows},(_,i)=>r(x+(i%cols)*dx,y+Math.floor(i/cols)*dy,8,9)).join('');
function buildings(v:number,elegant=false){const a=41+(v*7)%25,b=66+(v*11)%20,c=49+(v*13)%27;return `<g>${r(18,105-a,56,a)}${r(85,105-b,64,b)}${r(162,105-c,57,c)}${windows(27,112-a,2,Math.max(1,Math.floor(a/20)),18)}${windows(98,112-b,3,Math.max(1,Math.floor(b/20)),16)}${windows(174,112-c,2,Math.max(1,Math.floor(c/20)),18)}${elegant?p('M79 105V28L117 12L155 28V105')+line(85,29,148,29):''}</g>`;}
function scene(m:Motif,v:number){switch(m){
 case 'bridge':return `${p('M8 104H232M20 102L45 50H195L220 102M45 50Q120 5 195 50M67 48V104M120 29V104M173 48V104')}${v===1?buildings(2):p('M36 35H69V50M170 50V31H205V53')}`;
 case 'mall':return `${r(17,41,206,67)}${p('M10 41L45 19H195L230 41M20 69H220')}${[34,79,124,169].map(x=>r(x,73,28,35)).join('')}${p('M102 41V23M138 41V23')}${v===14?p('M107 52Q120 42 133 52M107 58H133'):p('M100 56H140')}`;
 case 'highway':return `${p('M5 102Q70 42 235 74M6 116Q81 62 235 89M25 108L38 80M85 82L94 57M175 69L177 43')}${[56,122,189].map(x=>p(`M${x} 86L${x+11} 76`)).join('')}${v%2?r(157,25,59,23)+p('M181 48V65'):p('M23 31H69V48M46 48V80')}`;
 case 'estate':return `${buildings(v,true)}${p('M7 110H233M23 121Q121 98 218 121')}${v%2?p('M42 99Q65 83 88 99M155 99Q177 83 201 99'):p('M112 17L120 3L128 17')}`;
 case 'tower':return `${p('M21 107H221M38 106V43L60 28L82 43V106M96 106V23L119 8L143 23V106M157 106V40L185 20L211 40V106')}${windows(45,54,2,3,20,16)}${windows(107,37,2,4,19,15)}${windows(168,54,2,3,23,16)}${v===22?p('M117 9V0M180 21V9'):''}`;
 case 'street':return `${buildings(v)}${p('M5 109H235M35 122H204')}${v%3===0?p('M107 106L83 132M133 106L158 132'):v%3===1?p('M20 50L6 38M52 50L66 38'):p('M115 12L121 1L127 12')}`;
 case 'apartments':return `${buildings(v)}${p('M9 108H230M27 122H210')}${v%2?p('M20 44L45 26L75 44M165 37L190 19L220 37'):p('M111 11V0M105 0H117')}`;
 case 'station':return `${p('M8 105H232M25 105V52L120 18L215 52V105M28 63H212')}${[44,93,142,191].map(x=>r(x,73,27,32)).join('')}${p('M16 120H225M46 113L59 128M103 113L116 128M160 113L173 128')}`;
 case 'garden':return `${p('M8 105H232M25 115Q120 98 216 115')}${[48,120,194].map(x=>p(`M${x} 103V51M${x-27} 68Q${x-23} 20 ${x} 25Q${x+23} 19 ${x+27} 68Q${x} 83 ${x-27} 68`)).join('')}`;
 case 'plaza':return `${p('M8 108H232M30 98V62L120 22L210 62V98M27 66H213')}${[54,93,132,171].map(x=>r(x,74,18,25)).join('')}${v%2?p('M120 21V4M111 4H129'):p('M113 44H127M120 39V65')}`;
 case 'industry':return `${p('M10 105H232M25 104V53L56 75L85 48L115 74L146 49V104M158 104V22H184V104M190 104V46H217V104')}${[41,88,134,173,203].map(x=>r(x,82,13,13)).join('')}`;
 case 'water':return `${p('M13 99Q44 75 75 99Q106 123 137 99Q168 75 199 99Q219 112 233 98M26 71H215M52 70V25H184V70')}${[73,110,147].map(x=>r(x,41,22,20)).join('')}`;
 case 'landmark':return `${p('M7 105H232M20 42L120 12L220 42M30 44H210M37 99V47M203 99V47')}${[59,101,143,185].map(x=>r(x,56,14,43)).join('')}${v%2?p('M120 11V0M112 0H128'):p('M87 106V69Q120 45 153 69V106')}`;
 case 'junction':return `${p('M8 109Q96 92 120 36Q144 92 232 109M17 122Q97 103 120 56Q143 103 223 122M120 12V37M104 26H136')}${v%2?r(27,38,46,21):r(166,38,46,21)}`;
 case 'market':return `${p('M10 107H230M25 54H215L203 38H37L25 54M31 55L41 72H59L69 55L79 72H97L107 55L117 72H135L145 55L155 72H173L183 55L193 72H211')}${[43,93,143,193].map(x=>r(x,73,25,31)).join('')}`;
 }}
export function locationSvg(id:string,theme:Theme,accent:string){const [motif,variant]=(theme==='thane'?thane:london)[id]||['street',1];return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 135" width="720" height="405"><rect width="240" height="135" fill="none"/><path d="M18 128H222" stroke="${accent}" stroke-width="8" opacity=".55"/><g fill="none" stroke="#172b2c" stroke-width="5.4" stroke-linecap="round" stroke-linejoin="round">${scene(motif,variant)}</g><path d="M20 128H220" stroke="#172b2c" stroke-width="3"/></svg>`;}
export function locationMotif(id:string,theme:Theme):Motif{return ((theme==='thane'?thane:london)[id]||['street',1])[0] as Motif;}
export function locationVariant(id:string,theme:Theme):number{return ((theme==='thane'?thane:london)[id]||['street',1])[1] as number;}
