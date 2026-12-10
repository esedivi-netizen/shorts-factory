// Camera-and-lens realism: ambient occlusion (contact shadows), bloom on hot/bright things, depth of field,
// a filmic grade with grain, and motion blur by averaging sub-frames when the picture moves fast.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const Grade = {
  uniforms: { tDiffuse: { value: null }, seed: { value: 0 }, grain: { value: 0.035 }, vig: { value: 0.32 }, res: { value: new THREE.Vector2(1, 1) } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float seed, grain, vig; uniform vec2 res; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + seed) * 43758.5453); }
    void main(){
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = mix(vec3(l), c, 1.08);                                   // a touch more saturation
      c *= mix(vec3(0.96, 0.99, 1.05), vec3(1.04, 1.0, 0.95), smoothstep(0.05, 0.6, l));  // cool shadows, warm highlights
      vec2 d = vUv - 0.5; d.x *= res.x / res.y;
      c *= 1.0 - vig * smoothstep(0.35, 0.95, length(d) * 1.25);
      c += (h(vUv * res) - 0.5) * grain * (1.0 - l * 0.6);
      gl_FragColor = vec4(c, 1.0);
    }`,
};

export class Post {
  constructor(renderer, scene, camera, W, H, { ao = true, bloom = true, dof = true } = {}) {
    this.r = renderer; this.W = W; this.H = H; this.camera = camera;
    const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 });
    this.c = new EffectComposer(renderer, rt); this.c.renderToScreen = false;
    this.c.addPass(new RenderPass(scene, camera));
    if (ao) {
      this.ao = new GTAOPass(scene, camera, Math.round(W / 2), Math.round(H / 2));
      this.ao.blendIntensity = 0.9;
      // sprites and transparent effects (sparkles, steam, glow, water) must not cast AO: hide them from the normal/depth pass
      const ao = this.ao, base = ao.overrideVisibility.bind(ao);
      ao.overrideVisibility = () => { base(); scene.traverse(o => { if (o.isSprite || (o.material && o.material.transparent)) { ao._visibilityCache.set(o, o.visible); o.visible = false; } }); };
      this.ao.updateGtaoMaterial({ radius: 0.35, distanceExponent: 1.4, thickness: 1.0, scale: 1.0, samples: 12 });
      this.ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 });
      this.c.addPass(this.ao); this.ao.setSize(W, H);
    }
    if (bloom) { this.bloom = new UnrealBloomPass(new THREE.Vector2(W / 2, H / 2), 0.32, 0.5, 0.92); this.c.addPass(this.bloom); }
    if (dof) { this.dof = new BokehPass(scene, camera, { focus: 1.5, aperture: 0.0025, maxblur: 0.006 }); this.c.addPass(this.dof); }
    this.c.addPass(new OutputPass());
    this.grade = new ShaderPass(Grade); this.grade.uniforms.res.value.set(W, H); this.c.addPass(this.grade);
    // running average of sub-frames, then a raw (no colour conversion) blit to the screen
    this.acc = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      uniforms: { t: { value: null }, a: { value: 1 } }, transparent: true, depthTest: false, depthWrite: false,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: 'uniform sampler2D t; uniform float a; varying vec2 vUv; void main(){ gl_FragColor = vec4(texture2D(t, vUv).rgb, a); }' }));
    this.qs = new THREE.Scene(); this.qs.add(this.quad); this.qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }
  focus(dist, aperture = 0.0025) { if (this.dof) { this.dof.uniforms.focus.value = dist; this.dof.uniforms.aperture.value = aperture; } }
  // draw(setTime) renders n sub-frames (setTime(i) poses the world for sub-frame i) and leaves the average on screen
  draw(n, setTime, frameSeed = 0) {
    for (let i = 0; i < n; i++) {
      setTime(i); this.grade.uniforms.seed.value = frameSeed * 1.37 + i * 0.11;
      this.c.render();
      this.quad.material.uniforms.t.value = this.c.readBuffer.texture; this.quad.material.uniforms.a.value = 1 / (i + 1);
      this.r.setRenderTarget(this.acc); this.r.autoClear = i === 0; this.r.render(this.qs, this.qc);
    }
    this.r.setRenderTarget(null); this.r.autoClear = true;
    this.quad.material.uniforms.t.value = this.acc.texture; this.quad.material.uniforms.a.value = 1;
    this.r.render(this.qs, this.qc);
  }
}
