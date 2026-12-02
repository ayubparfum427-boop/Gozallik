"use client";
// GPU (WebGL2) asosidagi makiyaj renderi.
// 1) Yuz nuqtalaridan niqob (mask) chiziladi: R = lab (ichki og'iz chiqarib tashlanadi), G = yuz terisi (ko'z, qosh, lab, burun teshiklari chiqarib tashlanadi)
// 2) Niqob qirralari Gauss bo'yicha yumshatiladi
// 3) Kompozit sheyder: lab va teri teksturasi, yorug'lik va yaltirash saqlangan holda rang qo'llaniladi
import { hexToVec3 } from "../color";
import type { LipFinish, FaceFinish, TryOnLayers } from "../types";
import { FACE_OVAL, LEFT_BROW, LEFT_EYE, LIPS_INNER, LIPS_OUTER, NOSTRIL_L, NOSTRIL_R, P, RIGHT_BROW, RIGHT_EYE, type Pt } from "./landmarks";

export interface RenderOptions {
  mirror: boolean;
  splitMode: 0 | 1 | 2; // 0 yo'q, 1 oldin/keyin, 2 ikki rang taqqoslash
  split: number;
  lipB?: { hex: string; finish: LipFinish };
  lipLum: number;
  faceLum: number;
}

export interface MakeupRenderer {
  readonly kind: "webgl2" | "canvas2d";
  render(src: TexImageSource, w: number, h: number, pts: Pt[] | null, layers: TryOnLayers, o: RenderOptions): void;
  capture(type?: string, quality?: number): string;
  dispose(): void;
}

const LIP_FINISH_ID: Record<LipFinish, number> = { matte: 0, satin: 1, gloss: 2, sheer: 3 };
const FACE_FINISH_ID: Record<FaceFinish, number> = { natural: 0, matte: 1, dewy: 2, satin: 3 };

const QUAD_VS = `#version 300 es
in vec2 aPos; out vec2 vUv; uniform bool uFlip;
void main(){ vUv = uFlip ? vec2(aPos.x*0.5+0.5, 0.5-aPos.y*0.5) : aPos*0.5+0.5; gl_Position = vec4(aPos,0.0,1.0); }`;

const MASK_VS = `#version 300 es
in vec2 aPos; void main(){ gl_Position = vec4(aPos.x*2.0-1.0, aPos.y*2.0-1.0, 0.0, 1.0); }`;
const MASK_FS = `#version 300 es
precision mediump float; uniform vec4 uColor; out vec4 o; void main(){ o = uColor; }`;

const BLUR_FS = `#version 300 es
precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D uTex; uniform vec2 uStepR; uniform vec2 uStepG;
const float W[9] = float[9](0.05,0.09,0.12,0.15,0.18,0.15,0.12,0.09,0.05);
void main(){
  float r=0.0, g=0.0;
  for(int i=0;i<9;i++){ float k=float(i-4); r += texture(uTex, vUv+uStepR*k).r*W[i]; g += texture(uTex, vUv+uStepG*k).g*W[i]; }
  o = vec4(r,g,0.0,1.0);
}`;

const COMP_FS = `#version 300 es
precision highp float;
in vec2 vUv; out vec4 outColor;
uniform sampler2D uSrc; uniform sampler2D uMask;
uniform float uAspect; uniform bool uMirror; uniform bool uHasFace; uniform float uPx;
uniform int uSplitMode; uniform float uSplit;
uniform bool uLipOn; uniform vec3 uLipColor; uniform vec3 uLipColorB; uniform float uLipInt; uniform int uLipFinish; uniform int uLipFinishB; uniform float uLipLum;
uniform bool uFdOn; uniform vec3 uFdColor; uniform float uFdCov; uniform float uFdInt; uniform int uFdFinish; uniform float uFaceLum;
uniform bool uConcOn; uniform vec3 uConcColor; uniform float uConcCov; uniform float uConcInt;
uniform float uBlushInt; uniform vec3 uBlushColor;
uniform float uBronzeInt; uniform vec3 uBronzeColor;
uniform float uHlInt; uniform vec3 uHlColor;
uniform float uPowderInt;
uniform vec2 uPts[13]; uniform float uFaceW; uniform float uRoll; uniform float uTopY; uniform float uLod;

float luma(vec3 c){ return dot(c, vec3(0.2126,0.7152,0.0722)); }
float blob(vec2 uv, vec2 c, vec2 r){
  vec2 d = uv - c; d.x *= uAspect;
  float cs = cos(uRoll), sn = sin(uRoll);
  d = vec2(cs*d.x + sn*d.y, -sn*d.x + cs*d.y) / r;
  return exp(-dot(d,d)*2.2);
}
vec3 softLight(vec3 b, vec3 s){ return mix(2.0*b*s + b*b*(1.0-2.0*s), sqrt(max(b,0.0))*(2.0*s-1.0) + 2.0*b*(1.0-s), step(0.5,s)); }

vec3 baseMakeup(vec3 base, vec3 blurred, vec3 color, float cov, int finish){
  vec3 detail = base - blurred;
  float Lb = luma(blurred);
  float rel = clamp(Lb / max(uFaceLum, 0.04), 0.35, 1.8);
  vec3 shaded = color * rel;                       // yorug'lik va soyalar saqlanadi
  vec3 even = mix(blurred, shaded, cov);          // qoplama: rang notekisligini tekislaydi
  vec3 res = even + detail * mix(1.0, 0.55, cov); // g'ovak va teksturani saqlaymiz
  float spec = max(luma(base) - Lb - 0.02, 0.0);
  if(finish==1){ res -= vec3(spec*0.85); }
  else if(finish==2){ res += vec3(1.0,0.97,0.94) * (spec*0.8 + smoothstep(1.0, 1.45, rel)*0.05); }
  else if(finish==3){ res -= vec3(spec*0.35); res += vec3(0.01); }
  return res;
}

vec3 lipMakeup(vec3 base, vec3 color, int finish, out float op){
  float L = luma(base);
  float rel = clamp(L / max(uLipLum, 0.04), 0.2, 2.4);
  vec3 tint = color * pow(rel, 1.12);            // lab chiziqlari va hajm saqlanadi
  float hi = smoothstep(1.18, 1.75, rel);         // tabiiy yaltirash joylari
  float spec; op = 1.0;
  if(finish==0){ float rm = clamp(mix(1.0, rel, 0.6), 0.62, 1.04); tint = color * rm; spec = hi*0.03; }
  else if(finish==1){ spec = hi*0.3; }
  else if(finish==2){ spec = hi*0.75 + smoothstep(1.04,1.5,rel)*0.14; tint *= 1.05; }
  else { spec = hi*0.35; op = 0.55; }
  return tint + vec3(1.0,0.96,0.95)*spec*(0.35+L);
}

void main(){
  vec2 uv = vUv;
  vec2 suv = uMirror ? vec2(1.0-uv.x, uv.y) : uv;
  vec3 base = texture(uSrc, suv).rgb;
  vec3 col = base;
  bool original = (uSplitMode==1 && uv.x < uSplit);
  if(uHasFace && !original){
    vec4 m = texture(uMask, suv);
    float face = m.g * smoothstep(uTopY, uTopY + uFaceW*0.16, suv.y); // peshona tepasi (soch chizig'i) yumshoq so'nadi
    if(face > 0.002){
      vec3 blurred = textureLod(uSrc, suv, uLod).rgb;
      if(uFdOn) col = mix(col, baseMakeup(base, blurred, uFdColor, uFdCov, uFdFinish), face*uFdInt);
      if(uConcOn){
        float w = clamp(blob(suv,uPts[11],vec2(uFaceW*0.19,uFaceW*0.075)) + blob(suv,uPts[12],vec2(uFaceW*0.19,uFaceW*0.075)), 0.0, 1.0) * face;
        col = mix(col, baseMakeup(base, blurred, uConcColor, uConcCov, 0), w*uConcInt);
      }
      if(uPowderInt > 0.0){
        float spec = max(luma(base) - luma(blurred) - 0.012, 0.0);
        col -= vec3(spec*0.9*uPowderInt*face);
        col = mix(col, col - (base-blurred)*0.25, uPowderInt*face*0.5);
      }
      if(uBronzeInt > 0.0){
        float w = blob(suv,uPts[2],vec2(uFaceW*0.2,uFaceW*0.09)) + blob(suv,uPts[3],vec2(uFaceW*0.2,uFaceW*0.09))
                + 0.45*blob(suv,uPts[4],vec2(uFaceW*0.13,uFaceW*0.12)) + 0.45*blob(suv,uPts[5],vec2(uFaceW*0.13,uFaceW*0.12))
                + 0.6*blob(suv,uPts[6],vec2(uFaceW*0.16,uFaceW*0.08)) + 0.6*blob(suv,uPts[7],vec2(uFaceW*0.16,uFaceW*0.08));
        w = clamp(w,0.0,1.0)*face;
        vec3 tintN = uBronzeColor / max(luma(uBronzeColor), 0.05);
        vec3 target = col * (0.78 + 0.2*tintN);
        col = mix(col, target, w*uBronzeInt*0.9);
      }
      if(uBlushInt > 0.0){
        float w = clamp(blob(suv,uPts[0],vec2(uFaceW*0.17,uFaceW*0.12)) + blob(suv,uPts[1],vec2(uFaceW*0.17,uFaceW*0.12)),0.0,1.0)*face;
        vec3 target = mix(col*uBlushColor*1.35, softLight(col, uBlushColor), 0.55);
        col = mix(col, target, w*uBlushInt*0.62);
      }
      if(uHlInt > 0.0){
        float w = blob(suv,uPts[8],vec2(uFaceW*0.13,uFaceW*0.05)) + blob(suv,uPts[9],vec2(uFaceW*0.13,uFaceW*0.05))
                + 0.7*blob(suv,uPts[10],vec2(uFaceW*0.035,uFaceW*0.14));
        w = clamp(w,0.0,1.0)*face;
        float rel = clamp(luma(blurred)/max(uFaceLum,0.04), 0.4, 1.6);
        vec3 screenC = 1.0 - (1.0-col)*(1.0-uHlColor*(0.35+0.3*rel));
        col = mix(col, screenC, w*uHlInt*0.8);
      }
    }
    float lipM = smoothstep(0.0, 0.62, m.r); // ichkarisi to'liq, qirrasi yumshoq
    if(uLipOn && lipM > 0.002){
      // tishlarni himoya qilish: juda yorug' va past to'yinganlikdagi piksellar
      float mx = max(base.r,max(base.g,base.b)), mn = min(base.r,min(base.g,base.b));
      float sat = (mx-mn)/max(mx,0.001);
      float guard = 1.0 - smoothstep(0.6,0.78,luma(base)) * (1.0 - smoothstep(0.1,0.22,sat));
      bool useB = (uSplitMode==2 && uv.x < uSplit);
      float op;
      vec3 lipC = lipMakeup(col, useB ? uLipColorB : uLipColor, useB ? uLipFinishB : uLipFinish, op);
      col = mix(col, lipC, clamp(lipM*uLipInt*op*guard, 0.0, 1.0));
    }
  }
  if(uSplitMode>0){
    float d = abs(uv.x - uSplit);
    col = mix(col, vec3(1.0,0.98,0.94), 1.0 - smoothstep(uPx*1.0, uPx*2.2, d));
  }
  outColor = vec4(clamp(col,0.0,1.0), 1.0);
}`;

function compile(gl: WebGL2RenderingContext, type: number, src: string) {
  const s = gl.createShader(type)!;
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || "shader");
  return s;
}
function program(gl: WebGL2RenderingContext, vs: string, fs: string) {
  const p = gl.createProgram()!;
  gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, vs));
  gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, fs));
  gl.bindAttribLocation(p, 0, "aPos");
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || "link");
  return p;
}

/** Ko'pburchakni markazdan uchburchaklar “yelpig'ich”iga ajratamiz (lab, ko'z, yuz konturi yulduzsimon shaklda) */
function fan(pts: Pt[], idx: number[], scale = 1): number[] {
  let cx = 0, cy = 0;
  idx.forEach((i) => { cx += pts[i].x; cy += pts[i].y; });
  cx /= idx.length; cy /= idx.length;
  const out: number[] = [];
  for (let k = 0; k < idx.length; k++) {
    const a = pts[idx[k]], b = pts[idx[(k + 1) % idx.length]];
    out.push(cx, cy, cx + (a.x - cx) * scale, cy + (a.y - cy) * scale, cx + (b.x - cx) * scale, cy + (b.y - cy) * scale);
  }
  return out;
}

export class WebGLMakeupRenderer implements MakeupRenderer {
  readonly kind = "webgl2" as const;
  private gl: WebGL2RenderingContext;
  private quad: WebGLBuffer;
  private polyBuf: WebGLBuffer;
  private progMask: WebGLProgram;
  private progBlur: WebGLProgram;
  private progComp: WebGLProgram;
  private srcTex: WebGLTexture;
  private maskTex: WebGLTexture[] = [];
  private fbo: WebGLFramebuffer[] = [];
  private mw = 0;
  private mh = 0;
  private uniforms = new Map<string, WebGLUniformLocation | null>();

  constructor(private canvas: HTMLCanvasElement) {
    const gl = canvas.getContext("webgl2", { premultipliedAlpha: false, antialias: false, preserveDrawingBuffer: false, alpha: false });
    if (!gl) throw new Error("WebGL2 qo‘llab-quvvatlanmaydi");
    this.gl = gl;
    this.progMask = program(gl, MASK_VS, MASK_FS);
    this.progBlur = program(gl, QUAD_VS, BLUR_FS);
    this.progComp = program(gl, QUAD_VS, COMP_FS);
    this.quad = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    this.polyBuf = gl.createBuffer()!;
    this.srcTex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, this.srcTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }

  private u(prog: WebGLProgram, name: string) {
    const key = (prog === this.progComp ? "c:" : prog === this.progBlur ? "b:" : "m:") + name;
    if (!this.uniforms.has(key)) this.uniforms.set(key, this.gl.getUniformLocation(prog, name));
    return this.uniforms.get(key)!;
  }

  private ensureMasks(w: number, h: number) {
    const gl = this.gl;
    const scale = Math.min(1, 720 / Math.max(w, h));
    const mw = Math.max(64, Math.round(w * scale)), mh = Math.max(64, Math.round(h * scale));
    if (mw === this.mw && mh === this.mh) return;
    this.maskTex.forEach((t) => gl.deleteTexture(t));
    this.fbo.forEach((f) => gl.deleteFramebuffer(f));
    this.maskTex = [];
    this.fbo = [];
    for (let i = 0; i < 2; i++) {
      const t = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, mw, mh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      const f = gl.createFramebuffer()!;
      gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      this.maskTex.push(t);
      this.fbo.push(f);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.mw = mw;
    this.mh = mh;
  }

  private drawPoly(verts: number[], color: [number, number, number, number]) {
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.polyBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.DYNAMIC_DRAW);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.uniform4fv(this.u(this.progMask, "uColor"), color);
    gl.drawArrays(gl.TRIANGLES, 0, verts.length / 2);
  }

  private bindQuad() {
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  }

  render(src: TexImageSource, w: number, h: number, pts: Pt[] | null, layers: TryOnLayers, o: RenderOptions) {
    const gl = this.gl;
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    this.ensureMasks(w, h);

    // 1) manba kadr → tekstura (+ mipmap: teri uchun yumshatilgan versiya)
    gl.bindTexture(gl.TEXTURE_2D, this.srcTex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    gl.generateMipmap(gl.TEXTURE_2D);

    const hasFace = !!pts && pts.length >= 468;
    const aspect = w / h;
    let faceW = 0.3, roll = 0;
    if (hasFace && pts) {
      // 2) niqob
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo[0]);
      gl.viewport(0, 0, this.mw, this.mh);
      gl.disable(gl.BLEND);
      gl.colorMask(true, true, true, true);
      gl.clearColor(0, 0, 0, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(this.progMask);
      gl.enableVertexAttribArray(0);
      // R: lab
      gl.colorMask(true, false, false, false);
      this.drawPoly(fan(pts, LIPS_OUTER, 1.0), [1, 0, 0, 1]);
      this.drawPoly(fan(pts, LIPS_INNER, 1.04), [0, 0, 0, 1]);
      // G: yuz terisi
      gl.colorMask(false, true, false, false);
      this.drawPoly(fan(pts, FACE_OVAL, 0.985), [0, 1, 0, 1]);
      for (const [poly, sc] of [[RIGHT_EYE, 1.45], [LEFT_EYE, 1.45], [RIGHT_BROW, 1.25], [LEFT_BROW, 1.25], [LIPS_OUTER, 1.06], [NOSTRIL_R, 0.7], [NOSTRIL_L, 0.7]] as [number[], number][]) {
        this.drawPoly(fan(pts, poly, sc), [0, 0, 0, 1]);
      }
      gl.colorMask(true, true, true, true);

      // 3) yumshatish (gorizontal + vertikal)
      const lipW = Math.hypot((pts[P.mouthR].x - pts[P.mouthL].x) * aspect, pts[P.mouthR].y - pts[P.mouthL].y);
      faceW = Math.hypot((pts[P.sideR].x - pts[P.sideL].x) * aspect, pts[P.sideR].y - pts[P.sideL].y);
      roll = Math.atan2(pts[P.eyeOuterL].y - pts[P.eyeOuterR].y, (pts[P.eyeOuterL].x - pts[P.eyeOuterR].x) * aspect);
      const rStep = Math.max(lipW * 0.0055, 0.6 / this.mh);
      const gStep = faceW * 0.011;
      gl.useProgram(this.progBlur);
      this.bindQuad();
      gl.uniform1i(this.u(this.progBlur, "uFlip"), 0);
      gl.uniform1i(this.u(this.progBlur, "uTex"), 0);
      gl.activeTexture(gl.TEXTURE0);
      // H
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo[1]);
      gl.bindTexture(gl.TEXTURE_2D, this.maskTex[0]);
      gl.uniform2f(this.u(this.progBlur, "uStepR"), rStep / aspect, 0);
      gl.uniform2f(this.u(this.progBlur, "uStepG"), gStep / aspect, 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      // V
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo[0]);
      gl.bindTexture(gl.TEXTURE_2D, this.maskTex[1]);
      gl.uniform2f(this.u(this.progBlur, "uStepR"), 0, rStep);
      gl.uniform2f(this.u(this.progBlur, "uStepG"), 0, gStep);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }

    // 4) kompozit
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, w, h);
    const c = this.progComp;
    gl.useProgram(c);
    this.bindQuad();
    gl.uniform1i(this.u(c, "uFlip"), 1);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.srcTex);
    gl.uniform1i(this.u(c, "uSrc"), 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.maskTex[0]);
    gl.uniform1i(this.u(c, "uMask"), 1);
    gl.activeTexture(gl.TEXTURE0);

    gl.uniform1f(this.u(c, "uAspect"), aspect);
    gl.uniform1i(this.u(c, "uMirror"), o.mirror ? 1 : 0);
    gl.uniform1i(this.u(c, "uHasFace"), hasFace ? 1 : 0);
    gl.uniform1f(this.u(c, "uPx"), 1 / w);
    gl.uniform1i(this.u(c, "uSplitMode"), o.splitMode);
    gl.uniform1f(this.u(c, "uSplit"), o.split);
    gl.uniform1f(this.u(c, "uLipLum"), o.lipLum);
    gl.uniform1f(this.u(c, "uFaceLum"), o.faceLum);
    gl.uniform1f(this.u(c, "uFaceW"), faceW);
    gl.uniform1f(this.u(c, "uRoll"), roll);
    gl.uniform1f(this.u(c, "uLod"), Math.min(4.5, Math.max(0.6, Math.log2(Math.max(1, faceW * h * 0.022)))));
    gl.uniform1f(this.u(c, "uTopY"), hasFace && pts ? pts[P.foreheadTop].y : 0);

    const L = layers;
    gl.uniform1i(this.u(c, "uLipOn"), L.lip ? 1 : 0);
    if (L.lip) {
      gl.uniform3fv(this.u(c, "uLipColor"), hexToVec3(L.lip.hex));
      gl.uniform1f(this.u(c, "uLipInt"), L.lip.intensity);
      gl.uniform1i(this.u(c, "uLipFinish"), LIP_FINISH_ID[L.lip.finish]);
      const b = o.lipB ?? L.lip;
      gl.uniform3fv(this.u(c, "uLipColorB"), hexToVec3(b.hex));
      gl.uniform1i(this.u(c, "uLipFinishB"), LIP_FINISH_ID[b.finish]);
    }
    gl.uniform1i(this.u(c, "uFdOn"), L.foundation ? 1 : 0);
    if (L.foundation) {
      gl.uniform3fv(this.u(c, "uFdColor"), hexToVec3(L.foundation.hex));
      gl.uniform1f(this.u(c, "uFdCov"), L.foundation.coverage);
      gl.uniform1f(this.u(c, "uFdInt"), L.foundation.intensity);
      gl.uniform1i(this.u(c, "uFdFinish"), FACE_FINISH_ID[L.foundation.finish]);
    }
    gl.uniform1i(this.u(c, "uConcOn"), L.concealer ? 1 : 0);
    if (L.concealer) {
      gl.uniform3fv(this.u(c, "uConcColor"), hexToVec3(L.concealer.hex));
      gl.uniform1f(this.u(c, "uConcCov"), L.concealer.coverage);
      gl.uniform1f(this.u(c, "uConcInt"), L.concealer.intensity);
    }
    gl.uniform1f(this.u(c, "uBlushInt"), L.blush?.intensity ?? 0);
    gl.uniform3fv(this.u(c, "uBlushColor"), hexToVec3(L.blush?.hex ?? "#000000"));
    gl.uniform1f(this.u(c, "uBronzeInt"), L.bronzer?.intensity ?? 0);
    gl.uniform3fv(this.u(c, "uBronzeColor"), hexToVec3(L.bronzer?.hex ?? "#000000"));
    gl.uniform1f(this.u(c, "uHlInt"), L.highlighter?.intensity ?? 0);
    gl.uniform3fv(this.u(c, "uHlColor"), hexToVec3(L.highlighter?.hex ?? "#000000"));
    gl.uniform1f(this.u(c, "uPowderInt"), L.powder?.intensity ?? 0);

    if (hasFace && pts) {
      const ids = [P.cheekR, P.cheekL, P.hollowR, P.hollowL, P.templeR, P.templeL, P.jawR, P.jawL, P.cheekboneR, P.cheekboneL, P.noseMid, P.underEyeR, P.underEyeL];
      const arr = new Float32Array(26);
      ids.forEach((id, i) => {
        let { x, y } = pts[id];
        // kichik siljishlar: rumyana yonoq “olmasi”ga, xaylayter yonoq suyagi ustiga, konsiler ko'zga yaqinroq
        if (i === 8 || i === 9) y -= faceW * 0.02;
        if (i === 11 || i === 12) y -= faceW * 0.035;
        if (i === 2) x -= (faceW * 0.06) / aspect;
        if (i === 3) x += (faceW * 0.06) / aspect;
        arr[i * 2] = x;
        arr[i * 2 + 1] = y;
      });
      gl.uniform2fv(this.u(c, "uPts"), arr);
    }
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  capture(type = "image/jpeg", quality = 0.92) {
    return this.canvas.toDataURL(type, quality);
  }

  dispose() {
    const ext = this.gl.getExtension("WEBGL_lose_context");
    ext?.loseContext();
  }
}

/** Zaxira rejim: WebGL2 yo'q qurilmalar uchun (faqat lab va rumyana, Canvas 2D) */
export class Canvas2DMakeupRenderer implements MakeupRenderer {
  readonly kind = "canvas2d" as const;
  private ctx: CanvasRenderingContext2D;
  constructor(private canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext("2d")!;
  }
  render(src: TexImageSource, w: number, h: number, pts: Pt[] | null, layers: TryOnLayers, o: RenderOptions) {
    const ctx = this.ctx;
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    ctx.save();
    if (o.mirror) {
      ctx.translate(w, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(src as CanvasImageSource, 0, 0, w, h);
    if (pts && pts.length >= 468) {
      if (layers.blush) {
        for (const id of [P.cheekR, P.cheekL]) {
          const fw = Math.abs(pts[P.sideR].x - pts[P.sideL].x) * w;
          const g = ctx.createRadialGradient(pts[id].x * w, pts[id].y * h, 0, pts[id].x * w, pts[id].y * h, fw * 0.16);
          g.addColorStop(0, layers.blush.hex);
          g.addColorStop(1, "transparent");
          ctx.globalCompositeOperation = "multiply";
          ctx.globalAlpha = layers.blush.intensity * 0.45;
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, w, h);
        }
      }
      if (layers.lip) {
        ctx.globalAlpha = 1;
        ctx.save();
        ctx.beginPath();
        LIPS_OUTER.forEach((i, k) => (k ? ctx.lineTo(pts[i].x * w, pts[i].y * h) : ctx.moveTo(pts[i].x * w, pts[i].y * h)));
        ctx.closePath();
        LIPS_INNER.slice().reverse().forEach((i, k) => (k ? ctx.lineTo(pts[i].x * w, pts[i].y * h) : ctx.moveTo(pts[i].x * w, pts[i].y * h)));
        ctx.closePath();
        ctx.clip("evenodd");
        ctx.globalCompositeOperation = "color";
        ctx.globalAlpha = layers.lip.intensity * 0.75;
        ctx.fillStyle = layers.lip.hex;
        ctx.fillRect(0, 0, w, h);
        ctx.globalCompositeOperation = "multiply";
        ctx.globalAlpha = layers.lip.intensity * 0.35;
        ctx.fillRect(0, 0, w, h);
        ctx.restore();
      }
    }
    ctx.restore();
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
  }
  capture(type = "image/jpeg", quality = 0.92) {
    return this.canvas.toDataURL(type, quality);
  }
  dispose() {}
}

export function createRenderer(canvas: HTMLCanvasElement): MakeupRenderer {
  try {
    return new WebGLMakeupRenderer(canvas);
  } catch {
    return new Canvas2DMakeupRenderer(canvas);
  }
}

/** Lab va yonoq hududlarining o'rtacha yorqinligini o'lchash (yorug'likka moslashish uchun) */
export class LumaSampler {
  private c: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  constructor() {
    this.c = document.createElement("canvas");
    this.c.width = 8;
    this.c.height = 8;
    this.ctx = this.c.getContext("2d", { willReadFrequently: true })!;
  }
  private region(src: CanvasImageSource, w: number, h: number, cx: number, cy: number, r: number) {
    const x = Math.max(0, (cx - r) * w), y = Math.max(0, (cy - r * (w / h)) * h);
    const sw = Math.max(2, 2 * r * w), sh = Math.max(2, 2 * r * w);
    this.ctx.drawImage(src, x, y, sw, sh, 0, 0, 8, 8);
    const d = this.ctx.getImageData(0, 0, 8, 8).data;
    const vals: number[] = [];
    for (let i = 0; i < d.length; i += 4) vals.push((0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255);
    vals.sort((a, b) => a - b);
    // chetki qiymatlarni (soya va yaltirash) tashlab, o'rtachasini olamiz
    const core = vals.slice(Math.floor(vals.length * 0.2), Math.ceil(vals.length * 0.8));
    return core.reduce((s, v) => s + v, 0) / core.length;
  }
  sample(src: CanvasImageSource, w: number, h: number, pts: Pt[]) {
    const lipR = Math.abs(pts[P.mouthR].x - pts[P.mouthL].x) * 0.1;
    const upper = { x: (pts[0].x + pts[13].x) / 2, y: (pts[0].y + pts[13].y) / 2 };
    const lower = { x: (pts[17].x + pts[14].x) / 2, y: (pts[17].y + pts[14].y) / 2 };
    const lip = (this.region(src, w, h, upper.x, upper.y, lipR) + this.region(src, w, h, lower.x, lower.y, lipR) * 1.3) / 2.3;
    const fr = Math.abs(pts[P.sideR].x - pts[P.sideL].x) * 0.06;
    const face = (this.region(src, w, h, pts[P.cheekR].x, pts[P.cheekR].y, fr) + this.region(src, w, h, pts[P.cheekL].x, pts[P.cheekL].y, fr) + this.region(src, w, h, pts[P.forehead].x, pts[P.forehead].y, fr)) / 3;
    return { lip, face };
  }
}
