import {RoundedBox} from '@react-three/drei';
import {useFrame} from '@react-three/fiber';
import {useEffect,useMemo,useRef} from 'react';
import {CanvasTexture,Euler,Group,Quaternion,SRGBColorSpace,Vector3} from 'three';

const pips=[
  [[0,0]],[[-1,-1],[1,1]],[[-1,-1],[0,0],[1,1]],
  [[-1,-1],[-1,1],[1,-1],[1,1]],[[-1,-1],[-1,1],[0,0],[1,-1],[1,1]],
  [[-1,-1],[-1,0],[-1,1],[1,-1],[1,0],[1,1]]
];
const directions=[
  [0,1,0],[0,0,1],[1,0,0],[-1,0,0],[0,0,-1],[0,-1,0]
] as const;
const textures=new Map<number,CanvasTexture>();

function faceTexture(value:number){
  const cached=textures.get(value);
  if(cached)return cached;
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=128;
  const ctx=canvas.getContext('2d')!;
  ctx.strokeStyle='#b38651';
  ctx.lineWidth=2;
  ctx.beginPath();
  ctx.roundRect(4,4,120,120,15);
  ctx.stroke();
  for(const [x,y] of pips[value-1]){
    const cx=64+x*30,cy=64+y*30;
    const gloss=ctx.createLinearGradient(cx,cy-9,cx,cy+9);
    gloss.addColorStop(0,'#112b29');
    gloss.addColorStop(.7,'#245353');
    gloss.addColorStop(1,'#4c7468');
    ctx.beginPath();
    ctx.arc(cx,cy,9,0,Math.PI*2);
    ctx.fillStyle=gloss;
    ctx.fill();
    ctx.strokeStyle='#c7a367';
    ctx.stroke();
  }
  const texture=new CanvasTexture(canvas);
  texture.colorSpace=SRGBColorSpace;
  texture.anisotropy=4;
  textures.set(value,texture);
  return texture;
}

export default function PremiumDie({value,trigger,x}:{value:number;trigger:string;x:number}){
  const model=useRef<Group>(null),remaining=useRef(0),spin=useMemo(()=>new Euler(),[]);
  const settled=useMemo(()=>new Quaternion().setFromUnitVectors(
    new Vector3(...directions[value-1]),new Vector3(0,1,0)
  ),[value]);
  useEffect(()=>{if(!trigger.endsWith('idle'))remaining.current=.84},[trigger]);
  useFrame((_,delta)=>{
    if(!model.current)return;
    remaining.current=Math.max(0,remaining.current-delta);
    const phase=remaining.current/.84;
    spin.set(phase*12.5,phase*x*8,phase*9);
    model.current.quaternion.setFromEuler(spin).multiply(settled);
    model.current.position.set(x+(x>0?1:-1)*phase*.4,.39+Math.abs(Math.sin(phase*Math.PI*3))*.2*phase,1.62+phase*.58);
  });
  return <group ref={model} scale={1.38}>
    <RoundedBox args={[.45,.45,.45]} radius={.067} smoothness={4} castShadow>
      <meshPhysicalMaterial color="#f3deb5" roughness={.3} clearcoat={.74} clearcoatRoughness={.22}/>
    </RoundedBox>
    {directions.map((direction,index)=>{
      const normal=new Vector3(...direction);
      return <mesh key={index} position={normal.clone().multiplyScalar(.226)} quaternion={new Quaternion().setFromUnitVectors(new Vector3(0,0,1),normal)}>
        <planeGeometry args={[.305,.305]}/>
        <meshStandardMaterial map={faceTexture(index+1)} transparent alphaTest={.08} roughness={.65} polygonOffset polygonOffsetFactor={-1}/>
      </mesh>;
    })}
  </group>;
}
