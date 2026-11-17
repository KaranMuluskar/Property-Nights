import {colors,type Space,type Theme} from '../shared/board.js';
import {locationMotif,locationVariant} from './locationArt.js';

export default function PropertyEmblem({s,theme,small,detail}:{s:Space;theme:Theme;small:boolean;detail:boolean}){
  const motif=locationMotif(s.id,theme),variant=locationVariant(s.id,theme),accent=colors[s.group||'']||'#b5a979';
  const stone=<meshStandardMaterial color="#e8dbb9" roughness={.54}/>;
  const ink=<meshStandardMaterial color="#1d302e" metalness={.12} roughness={.45}/>;
  const trim=<meshStandardMaterial color={accent} metalness={.25} roughness={.5}/>;
  const block=(x:number,y:number,z:number,w:number,h:number,d:number,key:string,mat=ink)=><mesh key={key} castShadow position={[x,y,z]}><boxGeometry args={[w,h,d]}/>{mat}</mesh>;
  return <group position={[0,.14,.18]} scale={small?.73:.9}>
    {block(0,-.02,0,.47,.035,.28,'plinth',stone)}
    {['bridge','highway','junction'].includes(motif)?<>
      {block(0,.045,-.035,.42,.035,.07,'road',ink)}
      {block(-.16,.02,.025,.045,.09,.21,'support1',trim)}{block(.16,.02,.025,.045,.09,.21,'support2',trim)}
      {motif==='junction'?block(0,.045,.065,.075,.03,.27,'cross',ink):block(0,.085,-.035,.12+(variant%3)*.03,.025,.045,'deck',trim)}
      {detail&&motif==='bridge'&&[-.1,.1].map((x,i)=>block(x,.11,-.05,.018,.12,.02,'arch'+i,stone))}
    </>:['garden','water'].includes(motif)?<>
      {[-.13,0,.13].map((x,i)=><group key={i} position={[x,0,0]}>{block(0,.065,0,.025,.13,.025,'trunk',ink)}<mesh castShadow position={[0,.145,0]}><coneGeometry args={[.06,.13,6]}/>{trim}</mesh></group>)}
      {motif==='water'&&block(0,.01,.095,.42,.015,.075,'canal',<meshStandardMaterial color="#508e91" metalness={.3}/>) }
    </>:motif==='station'?<>
      {block(0,.07,0,.39,.13,.15,'terminal',ink)}{block(0,.16,0,.43,.025,.17,'roof',trim)}
      {[-.1,.1].map((x,i)=>block(x,.075,.08,.055,.065,.015,'door'+i,stone))}
      {block(0,.02,.115,.45,.018,.025,'rail',ink)}
    </>:motif==='mall'||motif==='market'?<>
      {block(0,.08,0,.4,.15,.17,'facade',ink)}{block(0,.17,0,.44,.025,.19,'awning',trim)}
      {[-.12,0,.12].map((x,i)=>block(x,.08,.093,.07,.095,.012,'shop'+i,stone))}
      {detail&&block(0,.205,0,.13+(variant%3)*.03,.04,.03,'sign',stone)}
    </>:motif==='industry'?<>
      {block(0,.07,0,.4,.12,.18,'factory',ink)}{[-.12,0,.12].map((x,i)=><mesh key={i} castShadow position={[x,.155,0]}><coneGeometry args={[.07,.09,4]}/>{trim}</mesh>)}
      {block(.14,.205,-.035,.04,.18,.04,'stack',ink)}
    </>:<>
      {[-.14,0,.14].map((x,i)=>{const h=.13+((variant*7+i*11)%9)*.016;return block(x,h/2,-.015,.095+(variant+i)%3*.007,h,.15,'tower'+i,i===1?trim:ink)})}
      {detail&&[-.14,0,.14].map((x,i)=>block(x,.09+((variant+i)%4)*.018,.067,.045,.055,.012,'window'+i,stone))}
      {['estate','tower','landmark','plaza'].includes(motif)&&<mesh castShadow position={[0,.22,-.015]}><coneGeometry args={[.085,.095,4]}/>{stone}</mesh>}
    </>}
  </group>;
}
