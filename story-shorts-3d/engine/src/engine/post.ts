// Post chain, driven directly with `postprocessing` (the R3F <EffectComposer> wrapper renders nothing under
// Remotion's frame loop with R3F 9, so we own the composer):
//   RenderPass -> InkPass (world ink lines) -> lens blur pre -> lens blur main (thin-lens DOF)
//   -> camera motion blur (whips / fast glides) -> bloom (HDR emissives only) + NEUTRAL tone map -> grade + vignette.
// Every pixel-sized parameter is specified at 1080x1920 and scaled with the output height.
import * as THREE from "three";
import { EffectComposer, RenderPass, EffectPass, BloomEffect, ToneMappingEffect, ToneMappingMode, BlendFunction, Effect, EffectAttribute } from "postprocessing";
import { Uniform, Vector2 } from "three";
import { InkPass } from "./ink";
import { LensBlur } from "./lensblur";
import { GradeEffect } from "./grade";
import type { Look } from "./looks";

const blurFrag = /* glsl */ `
uniform vec2 blurPx;   // motion vector over the open shutter, px at the OUTPUT size
void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  if (dot(blurPx, blurPx) < 1.0) { outputColor = inputColor; return; }
  vec3 acc = vec3(0.0);
  for (int i = 0; i < 24; i++) {
    float t = (float(i) + 0.5) / 24.0 - 0.5;
    acc += texture2D(inputBuffer, uv + blurPx * t * texelSize).rgb;
  }
  outputColor = vec4(acc / 24.0, inputColor.a);
}`;
export class MotionBlurEffect extends Effect {
  constructor() { super("MotionBlur", blurFrag, { blendFunction: BlendFunction.NORMAL, attributes: EffectAttribute.CONVOLUTION, uniforms: new Map<string, Uniform>([["blurPx", new Uniform(new Vector2())]]) }); }
  set(x: number, y: number) { (this.uniforms.get("blurPx")!.value as Vector2).set(x, y); }
}

export class Post {
  composer: EffectComposer;
  ink: InkPass; lens: LensBlur; blur: MotionBlurEffect; bloom: BloomEffect; tone: ToneMappingEffect; grade: GradeEffect;
  private lookName = "";
  constructor(gl: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, opts: { ink?: boolean } = {}) {
    this.composer = new EffectComposer(gl, { frameBufferType: THREE.HalfFloatType, multisampling: 4 });
    this.composer.addPass(new RenderPass(scene, camera));
    this.ink = new InkPass(scene, camera);
    if (opts.ink !== false) this.composer.addPass(this.ink);
    this.lens = new LensBlur({ maxCoC: 24, nearScale: 1.2 });
    this.composer.addPass(new EffectPass(camera, this.lens.pre));
    this.composer.addPass(new EffectPass(camera, this.lens.main));
    this.blur = new MotionBlurEffect();
    this.composer.addPass(new EffectPass(camera, this.blur));
    this.bloom = new BloomEffect({ blendFunction: BlendFunction.ADD, intensity: 0.5, luminanceThreshold: 1.0, luminanceSmoothing: 0.2, mipmapBlur: true, levels: 6, radius: 0.6 });
    // bloom MIP chain always starts at 540x960-equivalent so the glow keeps its size relative to the frame
    const mip = this.bloom.mipmapBlurPass, setSize = mip.setSize.bind(mip);
    mip.setSize = (w: number, h: number) => setSize(Math.round((1920 * w) / Math.max(h, 1)), 1920);
    this.tone = new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL });
    this.composer.addPass(new EffectPass(camera, this.bloom, this.tone));
    this.grade = new GradeEffect({ ky: [0, 0.1, 0.25, 0.5, 0.75, 0.9, 1], sat: [1, 1, 1], tintS: [0, 0], tintM: [0, 0], tintH: [0, 0], vig: [0, 0.5] }, 1);
    this.composer.addPass(new EffectPass(camera, this.grade));
  }
  frame(name: string, look: Look, focus: number, dof: number, blurPx: [number, number]) {
    if (name !== this.lookName) {
      this.grade.set(look.grade);
      this.bloom.luminanceMaterial.threshold = look.bloom.threshold; this.bloom.intensity = look.bloom.intensity;
      this.lookName = name;
    }
    this.lens.focus = focus; this.lens.cInf = dof;
    this.blur.set(blurPx[0], blurPx[1]);
  }
  setSize(w: number, h: number) { this.composer.setSize(w, h); }
  render() { this.composer.render(); }
  dispose() { this.ink.dispose(); this.composer.dispose(); }
}
