import {RoundedBox} from '@react-three/drei';
import {CanvasTexture, SRGBColorSpace} from 'three';

let walnut:CanvasTexture|undefined;

export function walnutGrain(){
  if(walnut)return walnut;
  const canvas=document.createElement('canvas');
  canvas.width=512;
  canvas.height=256;
  const ctx=canvas.getContext('2d')!;
  ctx.fillStyle='#6b3825';
  ctx.fillRect(0,0,512,256);
  for(let row=0;row<256;row+=1.5){
    ctx.strokeStyle=row%5<1.5?'#f2b27b32':'#1c0d0b44';
    ctx.beginPath();
    for(let x=0;x<=512;x+=4){
      const y=row+3*Math.sin(x/48+row/26)+1.5*Math.cos(x/21+row/65);
      if(x===0)ctx.moveTo(x,y);
      else ctx.lineTo(x,y);
    }
    ctx.stroke();
  }
  walnut=new CanvasTexture(canvas);
  walnut.colorSpace=SRGBColorSpace;
  walnut.anisotropy=4;
  return walnut;
}

export function TableFrame(){
  return <>
    <RoundedBox position={[0,-.43,0]} args={[11.53,.24,11.53]} radius={.115} smoothness={4} receiveShadow>
      <meshStandardMaterial color="#25151b" roughness={.52}/>
    </RoundedBox>
    <RoundedBox position={[0,-.259,0]} args={[11.64,.30,11.64]} radius={.135} smoothness={5} receiveShadow>
      <meshPhysicalMaterial map={walnutGrain()} color="#bb9587" roughness={.45} clearcoat={.8} clearcoatRoughness={.28}/>
    </RoundedBox>
    <RoundedBox position={[0,-.115,0]} args={[11.39,.075,11.39]} radius={.035} smoothness={4}>
      <meshPhysicalMaterial color="#c29961" metalness={.58} roughness={.33} clearcoat={.45}/>
    </RoundedBox>
    <RoundedBox position={[0,-.101,0]} args={[11.25,.15,11.25]} radius={.069} smoothness={4} receiveShadow>
      <meshPhysicalMaterial map={walnutGrain()} color="#c8977b" roughness={.44} clearcoat={.74} clearcoatRoughness={.27}/>
    </RoundedBox>
  </>;
}
