import {colors,type Space,type Theme} from '../shared/board.js';
import {locationMotif,locationVariant} from './locationArt.js';
import {CanvasTexture, SRGBColorSpace} from 'three';
import {RoundedBox} from '@react-three/drei';
import {MiniatureModel} from './MiniatureModel.js';

const facades = new Map<string, CanvasTexture>();

function facadeTexture(color: string, floors: number, storefront = false) {
  const key = [color, floors, storefront].join(':');
  const cached = facades.get(key);
  if (cached) return cached;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 128, 160);
  const columns = storefront ? 3 : 2;
  const bay = 112 / columns;
  const storey = 138 / floors;
  for (let floor = 0; floor < floors; floor++) {
    for (let column = 0; column < columns; column++) {
      const x = 12 + column * bay, y = 10 + floor * storey;
      ctx.fillStyle = '#f5d69a';
      ctx.fillRect(x, y, bay - 9, storey - 8);
      ctx.fillStyle = '#23444a';
      ctx.fillRect(x + 3, y + 3, bay - 15, storey - 14);
      ctx.fillStyle = '#95b9af';
      ctx.fillRect(x + 5, y + 5, (bay - 15) / 2, (storey - 14) / 2);
    }
  }
  ctx.fillStyle = '#362b27';
  ctx.fillRect(0, 151, 128, 9);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  facades.set(key, texture);
  return texture;
}

function Facade({width,height,color,floors,storefront=false}:{width:number;height:number;color:string;floors:number;storefront?:boolean}) {
  return <mesh>
    <planeGeometry args={[width,height]}/>
    <meshStandardMaterial map={facadeTexture(color,floors,storefront)} roughness={.8}/>
  </mesh>;
}

type Props = {s:Space;theme:Theme;small:boolean;detail:boolean};
const rowHomes = ['suburban/building-type-a','suburban/building-type-h','suburban/building-type-o','suburban/building-type-q'];
const towers = ['commercial/building-skyscraper-a','commercial/building-skyscraper-c','commercial/building-skyscraper-d'];
const shops = ['commercial/building-f','commercial/building-n','commercial/low-detail-building-wide-a','commercial/low-detail-building-wide-b'];

function modelFor(s: Space, theme: Theme) {
  const motif = locationMotif(s.id, theme), variant = locationVariant(s.id,theme);
  switch(motif) {
    case 'mall': return s.id === 'trafalgar' ? shops[1] : shops[2];
    case 'estate': case 'tower': return towers[variant % towers.length];
    case 'apartments': return shops[variant % shops.length];
    case 'market': case 'plaza': return shops[variant % shops.length];
    case 'landmark': return shops[(variant+1) % shops.length];
    case 'street': return theme==='thane'&&s.id==='park' ? shops[0] : rowHomes[variant % rowHomes.length];
    case 'garden': return 'suburban/tree-small';
    case 'water': return 'industrial/water-tower';
    case 'industry': return 'industrial/building-g';
    case 'station': return 'railway/train-locomotive-a';
    case 'bridge': return 'roads/road-bridge';
    case 'highway': return 'roads/road-straight';
    case 'junction': return 'roads/road-crossroad';
  }
}

export default function PropertyEmblem(props: Props) {
  const {s,theme,small,detail} = props;
  const motif = locationMotif(s.id,theme);
  const scene = modelFor(s,theme);
  const accent = colors[s.group??''] ?? '#b49b72';
  const compact = small ? .86 : 1;
  const grounds = ['highway','junction','bridge'].includes(motif);
  const landscape = grounds || motif === 'garden' || motif === 'water';
  const street = motif==='street'&&!(theme==='thane'&&s.id==='park');

  return <group position={[0,.10,.245]} scale={compact}>
    <RoundedBox position={[0,.018,0]} args={[.61,.04,.395]} radius={.015} smoothness={2} receiveShadow>
      <meshStandardMaterial color={landscape?'#4c6952':'#d1b98e'} roughness={.72}/>
    </RoundedBox>
    <mesh position={[0,.033,.182]}><boxGeometry args={[.51,.014,.024]}/><meshStandardMaterial color={accent} roughness={.52}/></mesh>
    <MiniatureModel asset={scene} bounds={motif==='estate'?[.30,.39,.25]:street?[.30,.36,.28]:[.55,.40,.34]}
      at={[motif==='estate'||street?-.11:0,.038,0]} turn={motif==='station'?Math.PI/2:0}
      shadow={detail} fallback={<group position={[0,-.107,-.215]}><FallbackEmblem {...props} small={false}/></group>}/>
    {motif==='estate'&&<MiniatureModel asset={towers[(locationVariant(s.id,theme)+1)%towers.length]}
      bounds={[.24,.33,.26]} at={[.15,.04,-.05]} turn={.15} shadow={detail}/>}
    {street&&<MiniatureModel asset={rowHomes[(locationVariant(s.id,theme)+1)%rowHomes.length]}
      bounds={[.22,.27,.25]} at={[.14,.038,.025]} shadow={detail}/>}
    {detail&&motif==='estate'&&<MiniatureModel asset="suburban/tree-small" bounds={[.085,.12,.085]} at={[.13,.04,.12]}/>}
    {detail&&grounds&&<MiniatureModel asset="suburban/tree-small" bounds={[.10,.14,.10]} at={[.221,.037,-.114]}/>}
    {detail&&motif==='garden'&&<>
      <MiniatureModel asset="suburban/tree-small" bounds={[.14,.22,.14]} at={[-.19,.037,.07]} />
      <MiniatureModel asset="suburban/tree-small" bounds={[.13,.19,.13]} at={[.20,.037,-.07]} />
    </>}
  </group>;
}

function FallbackEmblem({s,theme,small,detail}:Props){
  const motif=locationMotif(s.id,theme),variant=locationVariant(s.id,theme),accent=colors[s.group||'']||'#b5a979';
  const stone=<meshStandardMaterial color="#e8dbb9" roughness={.54}/>;
  const ink=<meshStandardMaterial color="#345449" metalness={.08} roughness={.64}/>;
  const brick=<meshStandardMaterial color="#b77c59" roughness={.78}/>;
  const trim=<meshStandardMaterial color={accent} metalness={.25} roughness={.5}/>;
  const block=(x:number,y:number,z:number,w:number,h:number,d:number,key:string,mat=ink)=><mesh key={key} castShadow position={[x,y,z]}><boxGeometry args={[w,h,d]}/>{mat}</mesh>;
  return <group position={[0,.108,.22]} scale={small?.83:1}>
    {block(0,-.02,0,.47,.035,.28,'plinth',stone)}
    {['bridge','highway','junction'].includes(motif)?<>
      {block(0,.045,-.035,.42,.035,.07,'road',ink)}
      {block(-.16,.02,.025,.045,.09,.21,'support1',trim)}{block(.16,.02,.025,.045,.09,.21,'support2',trim)}
      {detail&&[-.12,0,.12].map((x,i)=>block(x,.064,-.035,.048,.006,.007,'lane'+i,stone))}
      {motif==='junction'?block(0,.045,.065,.075,.03,.27,'cross',ink):block(0,.085,-.035,.12+(variant%3)*.03,.025,.045,'deck',trim)}
      {motif==='bridge'&&<>
        {[-.13,.13].map((x,i)=>block(x,.1,-.03,.035,.15,.12,'pier'+i,stone))}
        {[.004,-.076].map(z=><mesh key={z} position={[0,.091,z]}>
          <torusGeometry args={[.135,.012,5,detail?14:8,Math.PI]}/>{trim}
        </mesh>)}
      </>}
    </>:['garden','water'].includes(motif)?<>
      {[-.13,0,.13].map((x,i)=><group key={i} position={[x,0,i===1?-.04:.02]}>{block(0,.065,0,.025,.13,.025,'trunk',brick)}<mesh castShadow position={[0,.14,0]} scale={[1,1.35,1]}><icosahedronGeometry args={[.072,detail?1:0]}/><meshStandardMaterial color={i===1?'#62936a':'#3e7054'} roughness={.87}/></mesh></group>)}
      {motif==='water'&&block(0,.01,.095,.42,.015,.075,'canal',<meshStandardMaterial color="#508e91" metalness={.3}/>) }
    </>:motif==='station'?<>
      {block(0,.07,0,.39,.13,.15,'terminal',ink)}{block(0,.16,0,.43,.025,.17,'roof',trim)}
      {[-.1,.1].map((x,i)=>block(x,.075,.08,.055,.065,.015,'door'+i,stone))}
      {block(0,.02,.115,.45,.018,.025,'rail',ink)}
    </>:motif==='mall'||motif==='market'?<>
      {block(0,.08,0,.4,.15,.17,'facade',ink)}{block(0,.17,0,.44,.025,.19,'awning',trim)}
      <group position={[0,.086,.087]}><Facade width={.38} height={.124} color="#b78967" floors={1} storefront/></group>
      {motif==='mall'?<>
        {block(0,.195,-.025,.25,.036,.113,'roof monitor',stone)}
        <group position={[0,.193,.033]}><Facade width={.24} height={.028} color="#517a73" floors={1} storefront/></group>
      </>:<mesh castShadow position={[0,.165,0]} rotation={[0,0,Math.PI/2]}>
        <cylinderGeometry args={[.104,.104,.43,4,1,false,Math.PI/4]}/><meshStandardMaterial color="#a15950" roughness={.66}/>
      </mesh>}
      {detail&&block(0,.224,.026,.13+(variant%3)*.023,.024,.018,'sign',trim)}
    </>:motif==='industry'?<>
      {block(0,.07,0,.4,.12,.18,'factory',ink)}{[-.12,0,.12].map((x,i)=><mesh key={i} castShadow position={[x,.155,0]}><coneGeometry args={[.07,.09,4]}/>{trim}</mesh>)}
      {block(.14,.205,-.035,.04,.18,.04,'stack',ink)}
    </>:motif==='estate'?<>
      {[-.135,.135].map((x,i)=><group key={x} position={[x,0,-.036]}>
        {block(0,.129,0,.14,.251,.14,'residential tower',stone)}
        <group position={[0,.131,.071]}><Facade width={.121} height={.225} color="#d3ac83" floors={5}/></group>
        {block(0,.263,0,.164,.023,.156,'upper cornice',trim)}
        {block(0,.293,-.003,.095,.047,.106,'penthouse',stone)}
        {detail&&block(0,.055,.091,.109,.018,.047,'entrance awning',i===1?trim:ink)}
      </group>)}
      {block(0,.025,.089,.39,.029,.061,'courtyard',brick)}
      <mesh position={[0,.046,.091]}><cylinderGeometry args={[.046,.046,.016,12]}/><meshStandardMaterial color="#609792"/></mesh>
    </>:motif==='landmark'||motif==='plaza'?<>
      {block(0,.02,.02,.43,.045,.235,'steps',stone)}
      {block(0,.114,-.037,.34,.16,.13,'hall',brick)}
      <group position={[0,.108,.03]}><Facade width={.31} height={.13} color="#bf9673" floors={1} storefront/></group>
      {[-.141,-.047,.047,.141].map(x=><mesh key={x} position={[x,.111,.052]}>
        <cylinderGeometry args={[.013,.018,.15,7]}/>{stone}
      </mesh>)}
      {block(0,.194,.009,.39,.026,.185,'entablature',stone)}
      <mesh castShadow position={[0,.243,-.036]}>
        <sphereGeometry args={[.083,detail?12:8,6,0,Math.PI*2,0,Math.PI/2]}/><meshStandardMaterial color="#527571" metalness={.4} roughness={.52}/>
      </mesh>
    </>:<>
      {[-.14,0,.14].map((x,i)=>{
        const height=.13+((variant*7+i*11)%9)*.016;
        const width=.1+(variant+i)%3*.009;
        const capped=i===1&&['estate','tower','landmark','plaza'].includes(motif);
        return <group key={i} position={[x,0,-.015]}>
          {block(0,height/2,0,width,height,.145,'wall',i===1?stone:brick)}
          <group position={[0,height/2,.074]}><Facade width={width*.96} height={height*.94} color={i===1?'#cca57d':'#9d624f'} floors={height>.21?4:height>.16?3:2}/></group>
          {block(0,height+.008,0,width+.02,.018,.16,'cornice',trim)}
          {capped&&<mesh castShadow position={[0,height+.048,0]} rotation={[0,Math.PI/4,0]}><coneGeometry args={[width*.65,.07,4]}/>{ink}</mesh>}
        </group>;
      })}
    </>}
  </group>;
}
