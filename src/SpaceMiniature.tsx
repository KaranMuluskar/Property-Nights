import {RoundedBox} from '@react-three/drei';
import type {Space} from '../shared/board.js';
import {MiniatureModel} from './MiniatureModel.js';

export function SpaceMiniature({space, compact, detail}: {space:Space;compact:boolean;detail:boolean}) {
  const scale = compact ? .86 : 1;
  if (space.kind === 'rail') {
    return <group position={[0,.104,.25]} scale={scale}>
      <RoundedBox args={[.58,.036,.39]} position={[0,.018,0]} radius={.013} smoothness={2} receiveShadow><meshStandardMaterial color="#746756" roughness={.8}/></RoundedBox>
      <MiniatureModel asset="railway/railroad-straight" bounds={[.15,.064,.55]} at={[0,.04,.092]} turn={Math.PI/2} shadow={detail}/>
      <MiniatureModel asset="railway/train-locomotive-a" bounds={[.19,.27,.46]} at={[.031,.076,.092]} turn={Math.PI/2} shadow={detail}/>
      <MiniatureModel asset="commercial/low-detail-building-wide-b" bounds={[.33,.22,.16]} at={[-.09,.037,-.102]} shadow={detail}/>
      <mesh position={[.154,.126,-.104]}><boxGeometry args={[.075,.035,.02]}/><meshStandardMaterial color="#426967" roughness={.55}/></mesh>
    </group>;
  }
  if (space.kind === 'utility') {
    const infrastructure = space.id.includes('water')||space.id==='utility2'?'industrial/water-tower'
      :space.id.includes('solar')?'industrial/solar-panel-flat':space.id.includes('wind')?'industrial/windmill':'roads/electricity-pole';
    return <group position={[0,.105,.245]} scale={scale}>
      <RoundedBox args={[.57,.04,.38]} position={[0,.018,0]} radius={.012} smoothness={2} receiveShadow><meshStandardMaterial color="#71857b" roughness={.84}/></RoundedBox>
      <MiniatureModel asset={infrastructure} bounds={[.48,.39,.34]} at={[0,.038,0]} shadow={detail}/>
      {detail&&<MiniatureModel asset="suburban/tree-small" bounds={[.08,.12,.08]} at={[.20,.04,-.092]}/>}
    </group>;
  }
  return <group position={[0,.105,.245]} scale={scale}>
    <RoundedBox args={[.55,.036,.365]} position={[0,.018,0]} radius={.012} smoothness={2} receiveShadow><meshStandardMaterial color="#c6ab82" roughness={.76}/></RoundedBox>
    <MiniatureModel asset={space.kind==='superTax'?'commercial/building-f':'suburban/building-type-o'}
      bounds={[.47,space.kind==='superTax'?.38:.29,.32]} at={[0,.038,0]} shadow={detail}/>
    <mesh position={[0,.071,.153]}><boxGeometry args={[.155,.07,.028]}/><meshStandardMaterial color="#c79e5e" metalness={.47} roughness={.41}/></mesh>
  </group>;
}
