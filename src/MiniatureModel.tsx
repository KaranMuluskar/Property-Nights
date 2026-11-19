import {useGLTF} from '@react-three/drei';
import {Component, Suspense, useMemo, type ReactNode} from 'react';
import {Box3, Mesh, Vector3} from 'three';

type Point = [number, number, number];
type ModelProps = {
  asset: string;
  bounds: Point;
  at?: Point;
  turn?: number;
  shadow?: boolean;
  fallback?: ReactNode;
};

class ModelBoundary extends Component<{children: ReactNode; fallback: ReactNode}, {failed: boolean}> {
  state = {failed: false};
  static getDerivedStateFromError() {return {failed: true}}
  render() {return this.state.failed ? this.props.fallback : this.props.children}
}

function FittedModel({asset, bounds: [width,height,depth], at, turn, shadow}: ModelProps) {
  const {scene} = useGLTF('/miniatures/' + asset + '.glb');
  const {piece, scale, offset} = useMemo(() => {
    const piece = scene.clone(true);
    piece.traverse(object => {
      if (object instanceof Mesh) {
        object.castShadow = Boolean(shadow);
        object.receiveShadow = Boolean(shadow);
      }
    });
    const box = new Box3().setFromObject(piece);
    const size = box.getSize(new Vector3());
    const center = box.getCenter(new Vector3());
    const scale = Math.min(width / Math.max(size.x,.001), height / Math.max(size.y,.001), depth / Math.max(size.z,.001));
    const offset: Point = [-center.x * scale, -box.min.y * scale, -center.z * scale];
    return {piece, scale, offset};
  }, [scene, width, height, depth, shadow]);

  return <group position={at} rotation={[0, turn ?? 0, 0]} dispose={null}>
    <group position={offset} scale={scale}><primitive object={piece}/></group>
  </group>;
}

export function MiniatureModel(props: ModelProps) {
  return <ModelBoundary key={props.asset} fallback={props.fallback}>
    <Suspense fallback={props.fallback}><FittedModel {...props}/></Suspense>
  </ModelBoundary>;
}
