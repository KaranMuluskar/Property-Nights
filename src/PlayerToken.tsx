import {useFrame} from '@react-three/fiber';
import {useRef} from 'react';
import {CatmullRomCurve3,Shape,Vector2,Vector3,type Group} from 'three';
import {RoundedBox} from '@react-three/drei';
import {MiniatureModel} from './MiniatureModel.js';

type Point=[number,number,number];
function Body({at,size,color}:{at:Point;size:Point;color:string}){
  return <mesh position={at}><boxGeometry args={size}/><meshStandardMaterial color={color} roughness={.45}/></mesh>;
}

function Disc({at,radius,height,color,rotation,top=radius}:{at:Point;radius:number;height:number;color:string;rotation?:Point;top?:number}){
  return <mesh position={at} rotation={rotation}><cylinderGeometry args={[top,radius,height,16]}/><meshStandardMaterial color={color} roughness={.48}/></mesh>;
}

export function TokenModel({type,color}:{type:string;color:string}){
  const studio = {
    car: ['racetrack/vehicle-racer',[.30,.23,.47]],
    burger: ['food/burger-cheese',[.38,.32,.38]],
    tower: ['commercial/building-skyscraper-d',[.24,.49,.24]],
    train: ['railway/train-locomotive-a',[.28,.32,.48]]
  } as const;
  const piece = studio[type as keyof typeof studio];
  if(piece)return <MiniatureModel asset={piece[0]} bounds={[...piece[1]]} at={[0,.057,0]}
    fallback={<OriginalToken type={type} color={color}/>}/>;
  return <OriginalToken type={type} color={color}/>;
}

function OriginalToken({type,color}:{type:string;color:string}){
  switch(type){
    case 'rocket':
      return <>
        <Disc at={[0,.23,0]} radius={.089} height={.25} color="#e5ded1"/>
        <mesh position={[0,.383,0]}><coneGeometry args={[.09,.14,20]}/><meshStandardMaterial color={color} metalness={.28}/></mesh>
        <Disc at={[0,.099,0]} radius={.063} top={.083} height={.059} color="#444b50"/>
        <Disc at={[0,.247,.085]} radius={.041} height={.016} color="#445a66" rotation={[Math.PI/2,0,0]}/>
        <Disc at={[0,.283,0]} radius={.09} height={.018} color={color}/>
        <Disc at={[0,.139,0]} radius={.092} height={.012} color="#8e8271"/>
        {[0,Math.PI*2/3,Math.PI*4/3].map(angle=><group key={angle} rotation={[0,angle,0]}>
          <Silhouette color={color} depth={.024} points={[[.054,.19],[.09,.185],[.166,.073],[.16,.057],[.072,.078]]}/>
        </group>)}
      </>;
    case 'knight':
      return <>
        <Disc at={[0,.074,0]} radius={.145} height={.047} color="#d9be87"/>
        <Silhouette color={color} points={[[.11,.10],[-.104,.10],[-.084,.17],[-.053,.23],[-.139,.245],[-.12,.309],[-.045,.359],[-.042,.414],[.003,.377],[.043,.397],[.086,.34],[.097,.26]]}/>
        <Body at={[-.046,.317,.056]} size={[.03,.014,.012]} color="#252629"/>
      </>;
    case 'robot':
      return <>
        <RoundedBox position={[0,.239,0]} args={[.16,.15,.129]} radius={.021} smoothness={3}><meshStandardMaterial color={color} metalness={.32} roughness={.43}/></RoundedBox>
        <RoundedBox position={[0,.356,0]} args={[.183,.104,.146]} radius={.02} smoothness={3}><meshStandardMaterial color="#d7d5cb" metalness={.4} roughness={.4}/></RoundedBox>
        <RoundedBox position={[0,.36,.074]} args={[.136,.042,.018]} radius={.008} smoothness={2}><meshStandardMaterial color="#244747"/></RoundedBox>
        {[-.033,.033].map(x=><mesh key={x} position={[x,.36,.084]}><sphereGeometry args={[.012,10,6]}/><meshStandardMaterial color="#a3ded6" emissive="#7bded1" emissiveIntensity={.48}/></mesh>)}
        {[-.038,0,.038].map(x=><Body key={x} at={[x,.225,.067]} size={[.008,.034,.009]} color="#514a41"/>)}
        <Disc at={[.048,.43,0]} radius={.012} height={.062} color="#615650"/>
        <mesh position={[.048,.462,0]}><sphereGeometry args={[.02,10,6]}/><meshStandardMaterial color={color} metalness={.44}/></mesh>
        {[-.13,.13].map(x=><Body key={x} at={[x,.231,0]} size={[.051,.135,.064]} color="#c5ac80"/>)}
        {[-.053,.053].map(x=><Body key={x} at={[x,.102,.014]} size={[.065,.106,.112]} color={color}/>)}
      </>;
    case 'sneaker':
      return <>
        <Silhouette smooth color="#343032" depth={.157} points={[[.192,.061],[-.188,.061],[-.194,.081],[-.155,.096],[.165,.096],[.194,.08]]}/>
        <Silhouette smooth color="#f2e8d2" depth={.167} points={[[.192,.077],[-.19,.077],[-.186,.128],[-.117,.139],[.135,.128],[.195,.115]]}/>
        <Silhouette smooth color={color} depth={.147} points={[[.181,.112],[-.185,.111],[-.16,.225],[-.093,.221],[-.074,.182],[-.026,.196],[.037,.15],[.155,.148],[.183,.128]]}/>
        <Silhouette smooth color="#837665" depth={.089} points={[[.004,.148],[-.069,.186],[-.086,.213],[-.049,.231],[-.006,.19],[.058,.153]]}/>
        {[-.068,-.041,-.014,.013].map((x,i)=>{
          const y=.21-i*.013;
          const lace=new CatmullRomCurve3([new Vector3(x,y,-.057),new Vector3(x+.012,y+.009,0),new Vector3(x+.022,y,.057)]);
          return <mesh key={x}><tubeGeometry args={[lace,7,.005,6,false]}/><meshStandardMaterial color="#f7e9d0"/></mesh>;
        })}
      </>;
    case 'car':
      return <>
        <Body at={[0,.11,0]} size={[.19,.078,.43]} color={color}/>
        <Body at={[0,.143,-.17]} size={[.29,.033,.075]} color="#dcd9cc"/>
        <Body at={[0,.22,.145]} size={[.27,.035,.09]} color={color}/>
        <Body at={[0,.16,-.035]} size={[.10,.065,.12]} color="#23373b"/>
        {[-.128,.128].flatMap(x=>[-.115,.13].map(z=><Disc key={x+':'+z} at={[x,.09,z]} radius={.075} height={.057} color="#252427" rotation={[0,0,Math.PI/2]}/>))}
      </>;
    case 'burger':
      return <>
        <Disc at={[0,.085,0]} radius={.156} top={.171} height={.069} color="#c57e3d"/>
        <Disc at={[0,.13,0]} radius={.167} height={.03} color="#6f3a24"/>
        <Disc at={[0,.155,0]} radius={.18} height={.022} color="#77a04a"/>
        <Body at={[0,.177,0]} size={[.25,.02,.25]} color={color}/>
        <mesh position={[0,.181,0]} scale={[1,.68,1]}><sphereGeometry args={[.17,16,10,0,Math.PI*2,0,Math.PI/2]}/><meshStandardMaterial color="#e6ae62" roughness={.62}/></mesh>
        {[[.05,.274,.02],[-.05,.27,.04],[.024,.277,-.04]].map(([x,y,z])=><Body key={x} at={[x,y,z]} size={[.017,.006,.009]} color="#fff4d7"/>)}
      </>;
    case 'tower':
      return <>
        <Body at={[0,.197,0]} size={[.169,.29,.163]} color={color}/>
        <Body at={[0,.375,0]} size={[.125,.075,.117]} color="#b5d7d0"/>
        <Disc at={[0,.46,0]} radius={.019} top={.008} height={.12} color="#e2b76c"/>
        {[.11,.17,.23,.29].map(y=><Body key={y} at={[0,y,0]} size={[.171,.024,.165]} color="#314f58"/>)}
      </>;
    case 'phone':
      return <group rotation={[0,-.26,.15]}>
        <RoundedBox position={[0,.237,0]} args={[.207,.369,.053]} radius={.023} smoothness={3}><meshStandardMaterial color={color} metalness={.48} roughness={.32}/></RoundedBox>
        <RoundedBox position={[0,.239,.027]} args={[.185,.344,.015]} radius={.02} smoothness={3}><meshPhysicalMaterial color="#183c49" roughness={.21} clearcoat={.75}/></RoundedBox>
        <mesh position={[-.029,.232,.036]} rotation={[0,0,-.41]}><planeGeometry args={[.035,.25]}/><meshBasicMaterial color="#86bfb5" transparent opacity={.46}/></mesh>
        <Body at={[0,.39,.037]} size={[.049,.013,.004]} color="#102229"/>
        <Body at={[0,.09,.037]} size={[.06,.006,.004]} color="#eef4df"/>
        <RoundedBox position={[-.045,.367,-.031]} args={[.071,.077,.017]} radius={.012} smoothness={2}><meshStandardMaterial color={color} metalness={.38}/></RoundedBox>
        {[[.019,.012],[-.021,-.012]].map(([x,y])=><Disc key={x} at={[x-.045,y+.366,-.044]} radius={.015} height={.012} rotation={[Math.PI/2,0,0]} color="#202d36"/>)}
      </group>;
    case 'train':
      return <>
        <Body at={[0,.108,0]} size={[.205,.076,.41]} color="#273032"/>
        <Body at={[.018,.244,.088]} size={[.166,.219,.18]} color={color}/>
        <Body at={[.018,.336,.092]} size={[.213,.04,.214]} color="#e4c081"/>
        <Body at={[.101,.253,.094]} size={[.006,.072,.086]} color="#a6d6ce"/>
        <Disc at={[0,.209,-.065]} radius={.09} height={.21} color={color} rotation={[Math.PI/2,0,0]}/>
        <Disc at={[0,.328,-.11]} radius={.035} top={.046} height={.104} color="#283332"/>
        {[-.114,.114].flatMap(x=>[-.114,.113].map(z=><Disc key={x+':'+z} at={[x,.077,z]} radius={.063} height={.035} color="#633d32" rotation={[0,0,Math.PI/2]}/>))}
      </>;
    default:
      return <>
        <mesh>
          <latheGeometry args={[[[.119,.055],[.139,.059],[.16,.072],[.167,.093],[.16,.116],[.15,.128],[.146,.162],[.148,.174],[.136,.175],[.127,.137],[.115,.095],[.112,.056]].map(([r,y])=>new Vector2(r,y)),36]}/>
          <meshPhysicalMaterial color="#c39950" metalness={.63} roughness={.29} clearcoat={.6}/>
        </mesh>
        <Disc at={[0,.123,0]} radius={.143} height={.024} color="#634337"/>
        {Array.from({length:5},(_,i)=>{
          const angle=i*Math.PI*2/5;
          return <group key={i} rotation={[0,angle,0]}>
            <group position={[0,0,.135]} rotation={[-.17,0,0]}>
              <Silhouette smooth color="#c79d50" depth={.021} points={[[-.08,.156],[.08,.156],[.038,.206],[.018,.284],[0,.303],[-.028,.262],[-.044,.201]]}/>
              <mesh position={[0,.215,.019]}><octahedronGeometry args={[.022,0]}/><meshStandardMaterial color={color} metalness={.3} roughness={.28}/></mesh>
              <mesh position={[0,.281,.006]}><sphereGeometry args={[.013,10,6]}/><meshStandardMaterial color="#e6b966" metalness={.54}/></mesh>
            </group>
          </group>;
        })}
      </>;
  }
}

function Silhouette({points,color,depth=.09,smooth=false}:{points:number[][];color:string;depth?:number;smooth?:boolean}){
  const shape=new Shape();
  if(smooth){
    const first=points[0],last=points[points.length-1];
    shape.moveTo((first[0]+last[0])/2,(first[1]+last[1])/2);
    points.forEach(([x,y],i)=>{
      const [nextX,nextY]=points[(i+1)%points.length];
      shape.quadraticCurveTo(x,y,(x+nextX)/2,(y+nextY)/2);
    });
  }else points.forEach(([x,y],i)=>i?shape.lineTo(x,y):shape.moveTo(x,y));
  shape.closePath();
  return <mesh position={[0,0,-depth/2]}>
    <extrudeGeometry args={[shape,{depth,bevelEnabled:true,bevelSegments:2,bevelSize:.007,bevelThickness:.007}]}/>
    <meshStandardMaterial color={color} roughness={.39}/>
  </mesh>;
}

export function MoveRing(){
  const ring=useRef<Group>(null);
  useFrame(({clock})=>{
    if(ring.current)ring.current.scale.setScalar(1+Math.sin(clock.elapsedTime*6)*.14);
  });
  return <group ref={ring} position={[0,.07,0]}>
    {Array.from({length:16},(_,i)=>{
      const angle=i*Math.PI*2/16;
      return <mesh key={i} position={[Math.cos(angle)*.319,0,Math.sin(angle)*.319]} rotation={[-Math.PI/2,0,0]}>
        <circleGeometry args={[.037,9]}/><meshBasicMaterial color="#ffe58c" toneMapped={false}/>
      </mesh>;
    })}
  </group>;
}
