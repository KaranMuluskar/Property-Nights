import {Canvas,useFrame} from '@react-three/fiber';
import {useRef} from 'react';
import type {Group} from 'three';
import type {Space,Theme} from '../shared/board.js';
import PropertyEmblem from './PropertyEmblem.js';
import {TokenModel} from './PlayerToken.js';

type Props=({space:Space;theme:Theme}|{token:string;color:string})&{motion?:boolean};
function Subject(props:Props){
  const ref=useRef<Group>(null);
  useFrame((_,delta)=>{if(ref.current&&props.motion)ref.current.rotation.y+=delta*.38});
  return <group ref={ref} position={[0,0,'space' in props?-.18:0]}>
    {'space' in props?<PropertyEmblem s={props.space} theme={props.theme} small={false} detail/>:<TokenModel type={props.token} color={props.color}/>}
  </group>;
}
export default function MiniatureShowcase(props:Props){
  return <div className="miniature-showcase" aria-hidden="true">
    <Canvas camera={{position:[.61,.51,.79],fov:38}} dpr={[1,1.4]} frameloop={props.motion?'always':'demand'}>
      <ambientLight intensity={1.8}/><directionalLight position={[2,2,3]} color="#ffebc3" intensity={2.1}/>
      <Subject {...props}/>
    </Canvas>
  </div>;
}
