import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { ThreeCanvas } from "@remotion/three";
import { useCurrentFrame, AbsoluteFill } from "remotion";
import { useFrame, useThree } from "@react-three/fiber";
import { EffectComposer, RenderPass, EffectPass, ToneMappingEffect, ToneMappingMode, BloomEffect } from "postprocessing";
const Box: React.FC = () => { const f = useCurrentFrame(); return <mesh rotation={[0.4, f / 20, 0]}><boxGeometry args={[1, 1, 1]} /><meshLambertMaterial color="#e05040" emissive="#ff8800" emissiveIntensity={f > 5 ? 0.6 : 0} /></mesh>; };
const Post: React.FC = () => {
  const { gl, scene, camera, size } = useThree();
  const composer = useMemo(() => {
    const c = new EffectComposer(gl, { frameBufferType: THREE.HalfFloatType, multisampling: 4 });
    c.addPass(new RenderPass(scene, camera));
    c.addPass(new EffectPass(camera, new BloomEffect({ luminanceThreshold: 0.6, intensity: 1, mipmapBlur: true }), new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL })));
    return c;
  }, [gl, scene, camera]);
  useEffect(() => { composer.setSize(size.width, size.height); }, [composer, size]);
  useEffect(() => () => composer.dispose(), [composer]);
  useFrame(() => { composer.render(); }, 1);
  return null;
};
export const Probe: React.FC = () => (
  <AbsoluteFill style={{ background: "#88aadd" }}>
    <ThreeCanvas width={1080} height={1920} camera={{ fov: 40, position: [0, 0, 5] }} gl={{ antialias: false }}>
      <ambientLight intensity={0.5} /><directionalLight position={[2, 3, 4]} intensity={2} />
      <Box />
      <Post />
    </ThreeCanvas>
  </AbsoluteFill>);
