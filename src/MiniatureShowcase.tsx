import {Canvas,useFrame} from '@react-three/fiber';
import {useRef} from 'react';
import type {Group} from 'three';
import type {Space,Theme} from '../shared/board.js';
import PropertyEmblem from './PropertyEmblem.js';
import {TokenModel} from './PlayerToken.js';
import {SpaceMiniature} from './SpaceMiniature.js';

type Props=({space:Space;theme:Theme}|{token:string;color:string})&{motion?:boolean};
function Subject(props:Props){
  const ref=useRef<Group>(null);
  useFrame((_,delta)=>{if(ref.current&&props.motion)ref.current.rotation.y+=delta*.38});
  return <group ref={ref}>
    {'space' in props
      ? <group position={[0,0,-.245]}>{props.space.kind==='property'
        ? <PropertyEmblem s={props.space} theme={props.theme} small={false} detail/>
        : <SpaceMiniature space={props.space} compact={false} detail/>}</group>
      : <>
        <TokenModel type={props.token} color={props.color}/>
        {['car','burger','tower','train'].includes(props.token)&&<mesh position={[0,.035,0]}>
          <cylinderGeometry args={[.15,.17,.03,22]}/><meshStandardMaterial color={props.color} roughness={.42} metalness={.26}/>
        </mesh>}
      </>}
  </group>;
}
export default function MiniatureShowcase(props:Props){
  return <div className="miniature-showcase" aria-hidden="true">
    <Canvas camera={{position:[.76,.67,1.03],fov:32}} onCreated={({camera})=>camera.lookAt(0,.20,0)}
      dpr={[1,1.4]} frameloop={props.motion?'always':'demand'}>
      <ambientLight intensity={1.8}/><directionalLight position={[2,2,3]} color="#ffebc3" intensity={2.1}/>
      <Subject {...props}/>
    </Canvas>
  </div>;
}
