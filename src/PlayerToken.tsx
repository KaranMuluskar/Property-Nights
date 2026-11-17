import {useFrame} from '@react-three/fiber';
import {useRef} from 'react';
import type {Group} from 'three';

type Point=[number,number,number];
function Body({at,size,color}:{at:Point;size:Point;color:string}){
  return <mesh position={at}><boxGeometry args={size}/><meshStandardMaterial color={color} roughness={.45}/></mesh>;
}

function Disc({at,radius,height,color,rotation,top=radius}:{at:Point;radius:number;height:number;color:string;rotation?:Point;top?:number}){
  return <mesh position={at} rotation={rotation}><cylinderGeometry args={[top,radius,height,16]}/><meshStandardMaterial color={color} roughness={.48}/></mesh>;
}

export function TokenModel({type,color}:{type:string;color:string}){
  switch(type){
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
        <Body at={[0,.237,0]} size={[.205,.373,.053]} color={color}/>
        <Body at={[0,.249,.029]} size={[.169,.304,.009]} color="#102e3e"/>
        <Body at={[0,.254,.035]} size={[.145,.263,.004]} color="#84b9ac"/>
        <Body at={[0,.368,.038]} size={[.049,.014,.004]} color="#163245"/>
        <Body at={[0,.131,.038]} size={[.06,.011,.004]} color="#eef4df"/>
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
        <Disc at={[0,.103,0]} radius={.159} top={.15} height={.064} color={color}/>
        {Array.from({length:6},(_,i)=>{
          const angle=i*Math.PI/3,x=Math.cos(angle)*.121,z=Math.sin(angle)*.121;
          const tall=i%2===0;
          return <group key={i} position={[x,0,z]}>
            <Disc at={[0,.182,0]} radius={.061} top={.025} height={tall?.132:.108} color="#d6aa55"/>
            <mesh position={[0,tall?.259:.247,0]}><octahedronGeometry args={[.035,0]}/><meshStandardMaterial color={color} roughness={.28}/></mesh>
          </group>;
        })}
      </>;
  }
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
