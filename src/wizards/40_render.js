// ---------------------------------------------------------------- renderer, camera, shared uniforms, materials, post-process
const glCanvas = document.getElementById('view');
const renderer = new THREE.WebGLRenderer({ canvas: glCanvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.autoClear = false;
renderer.toneMapping = THREE.NoToneMapping; renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
THREE.ColorManagement.enabled = false;
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x000000);
const ELEV = 0.74, AZ = Math.PI / 4; // three-quarter view, long-lens (orthographic)
const camF = new V3(-Math.sin(AZ) * Math.cos(ELEV), -Math.sin(ELEV), -Math.cos(AZ) * Math.cos(ELEV)); // looking direction
const camR = new V3(Math.cos(AZ), 0, -Math.sin(AZ)), camU = new V3().crossVectors(camR, camF);
const camera = new THREE.OrthographicCamera(-10, 10, 8, -8, 1, 90);
const view = { w: 16, h: 15, lw: 640, lh: 360, focus: new V3(), sub: new THREE.Vector2(), scale: 1 };

const NF = 9;
const U = {
  uTime: { value: 0 }, uHero: { value: new V3() }, uHero2: { value: new V3() }, uAmb: { value: new V3(0.1, 0.13, 0.2) }, uLM: { value: null }, uLD: { value: null }, uFloorT: { value: makeFloorTexture() }, uGrain: { value: makeGrainTexture() },
  uCF: { value: camF }, uCR: { value: camR }, uCU: { value: camU }, uFl: { value: Array.from({ length: NF }, () => new THREE.Vector4(0, -50, 0, 0)) }, uFlC: { value: Array.from({ length: NF }, () => new V3()) }, uCut: { value: 1 },
};
const GLSL_COMMON = `
uniform float uTime; uniform vec3 uHero, uHero2, uAmb, uCF, uCR, uCU; uniform sampler2D uLM, uLD, uGrain, uFloorT; uniform float uCut;
varying vec3 vW; varying float vGlow;
float flick(vec3 p){ vec2 c=floor(p.xz/5.); float k=dot(c,vec2(3.1,7.7)); return .93+.05*sin(uTime*11.+k)+.05*sin(uTime*17.3+k*2.)+.03*sin(uTime*5.1+k*3.); }
float bayer4(vec2 p){ ivec2 q=ivec2(mod(p,4.)); int i=q.x+q.y*4; float m[16]=float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.); return (m[i]+.5)/16.; }
vec3 ambient(vec3 n){ return uAmb*.8*(.62+.38*n.y+.30*max(0.,dot(n,vec3(.35,.2,.92)))); }
// anything tall between the camera and the hero is cut away around the hero
float cutFor(vec3 c){ vec3 d=vW-c; if(dot(d.xz,normalize(uCF.xz))>-.3) return 1.; vec2 s=vec2(dot(d,uCR),dot(d,uCU)-.55); return smoothstep(1.35,2.05,length(s*vec2(1.,.85))); }
void cutaway(){ if(vW.y>.66){ float a=min(cutFor(uHero),cutFor(uHero2)); if(a*uCut+1.-uCut<bayer4(gl_FragCoord.xy)) discard; } }
`;
// kind: 'solid' (level stone and props, light baked per corner), 'floor', 'dyn' (everything that moves)
function patch(mat, kind, extra = {}) {
  const own = { uFlash: { value: 0 }, uRim: { value: extra.rim ?? 0.5 }, uGlowC: { value: new V3(...(extra.glow || [1, 0.5, 0.2])) }, uTintC: { value: new V3(1, 1, 1) }, uFade2: { value: 1 } };
  mat.userData.u = own;
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, own);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
varying vec3 vW; varying float vGlow; attribute float aGlow; ${kind === 'solid' ? 'attribute vec3 aBake; varying vec3 vBake;' : ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
vec4 w_=vec4(transformed,1.);
#ifdef USE_INSTANCING
w_=instanceMatrix*w_;
#endif
vW=(modelMatrix*w_).xyz; vGlow=aGlow; ${kind === 'solid' ? 'vBake=aBake;' : ''}`);
    let f = s.fragmentShader.replace('#include <common>', `#include <common>
${GLSL_COMMON}
uniform float uFlash,uRim,uFade2; uniform vec3 uGlowC,uTintC; ${kind === 'solid' ? 'varying vec3 vBake;' : ''} ${kind === 'floor' ? `uniform vec4 uFl[${NF}]; uniform vec3 uFlC[${NF}];` : ''}
vec3 gN; float gWet=0.; vec3 gRefl=vec3(0.);`);
    f = f.replace('#include <clipping_planes_fragment>', kind === 'floor' ? '' : kind === 'dyn' ? 'if(uFade2<bayer4(gl_FragCoord.xy)) discard;' + (extra.cut ? 'cutaway();' : '') : 'cutaway();');
    // surface detail: slopes from the stone textures bend the normal
    if (kind === 'floor') f = f.replace('#include <normal_fragment_maps>', `
vec4 ft=texture2D(uFloorT,vW.xz*.25); vec4 lm=texture2D(uLM,(vW.xz+.5)/vec2(${GW}.,${GH}.));
float wn_=texture2D(uGrain,vW.xz*.11).a+texture2D(uGrain,vW.xz*.37).a*.4;
gWet=smoothstep(.45,.52,lm.a+(wn_-.75)*.5-ft.a*.08);
vec3 wnrm=normalize(vec3((ft.g-.5)*1.5,1.,(ft.b-.5)*1.5));
vec2 rp=vec2(sin(vW.x*7.+uTime*1.7)+sin(vW.z*9.-uTime*1.3),sin(vW.z*8.+uTime*1.5)+sin(vW.x*6.-uTime*1.9))*.012;
wnrm=normalize(mix(wnrm,vec3(rp.x,1.,rp.y),gWet)); gN=wnrm; normal=normalize((viewMatrix*vec4(gN,0.)).xyz);
diffuseColor.rgb*=ft.r*1.42*mix(1.,.26,gWet);
if(gWet>.02){ vec3 R=reflect(uCF,gN); float rl=dot(R.xz,R.xz); for(int i=0;i<${NF};i++){ vec3 L=uFl[i].xyz-vW; float t=dot(L.xz,R.xz)/rl; if(t>0.){ vec2 m=L.xz-R.xz*t; float dx=dot(m,m), dy=R.y*t-L.y; gRefl+=uFlC[i]*(exp(-dx*48.-dy*dy*9.)*2.3+exp(-dx*3.2-dy*dy*.9)*.15)*uFl[i].w; } } gRefl*=gWet; }`);
    else if (kind === 'solid') f = f.replace('#include <normal_fragment_maps>', `
gN=normalize((vec4(normal,0.)*viewMatrix).xyz); { vec3 a=abs(gN); vec2 uv=a.y>.6?vW.xz:a.x>a.z?vW.zy:vW.xy; vec4 g=texture2D(uGrain,uv*.47); vec2 b=(g.gb-.5)*1.15*step(abs(vGlow),.01); gN=normalize(gN+(a.y>.6?vec3(b.x,0.,b.y):a.x>a.z?vec3(0.,-b.y,b.x):vec3(b.x,-b.y,0.))); diffuseColor.rgb*=mix(g.r*1.42,1.,step(.01,abs(vGlow))); }
normal=normalize((viewMatrix*vec4(gN,0.)).xyz);`);
    else f = f.replace('#include <normal_fragment_maps>', `gN=normalize((vec4(normal,0.)*viewMatrix).xyz); diffuseColor.rgb*=uTintC;`);
    // light baked from every wall torch, plus the faint cold ambient
    const baked = kind === 'solid' ? 'vBake*flick(vW)' : kind === 'floor' ? `lm.rgb*lm.rgb*4.*flick(vW)*max(0.,.25+1.05*dot(gN,normalize(texture2D(uLD,(vW.xz+.5)/vec2(${GW}.,${GH}.)).rgb*2.-1.)))`
      : `pow(texture2D(uLM,(vW.xz+.5)/vec2(${GW}.,${GH}.)).rgb,vec3(2.))*4.*flick(vW)*(.35+1.1*max(0.,dot(gN,normalize(texture2D(uLD,(vW.xz+.5)/vec2(${GW}.,${GH}.)).rgb*2.-1.+vec3(0.,.001,0.)))))`;
    f = f.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
${kind==='dyn'?'{ float q_=dot(reflectedLight.directDiffuse,vec3(.3,.6,.1)); reflectedLight.directDiffuse*=1./(1.+q_*2.4); }':''}
reflectedLight.indirectDiffuse+=diffuseColor.rgb*(ambient(gN)+${baked});`);
    f = f.replace('#include <opaque_fragment>', `
${kind === 'floor' ? 'outgoingLight+=gRefl+gWet*uAmb*.35;' : ''}
${kind === 'dyn' ? 'float rim_=pow(1.-clamp(dot(gN,-uCF),0.,1.),2.2); outgoingLight+=rim_*uRim*vec3(.40,.55,.80)*(.35+.65*max(0.,gN.y+.3));' : ''}
outgoingLight+=${kind === 'solid' ? '(vGlow<0.?-vGlow*vec3(.12,.52,1.5)*(.8+.3*sin(uTime*2.+vW.x*1.7)):vGlow*uGlowC*(.85+.2*sin(uTime*1.7+vW.x*3.+vW.z*2.)))' : 'vGlow*uGlowC*(1.+.15*sin(uTime*9.))'}; outgoingLight=mix(outgoingLight,vec3(1.7,1.6,1.45),uFlash);
#include <opaque_fragment>`);
    s.fragmentShader = f;
  };
  mat.customProgramCacheKey = () => 'td-' + kind + (extra.cut ? 'c' : '');
  return mat;
}
const matSolid = patch(new THREE.MeshLambertMaterial({ vertexColors: true }), 'solid', { glow: [1.6, 0.42, 0.08] });
const matFloor = patch(new THREE.MeshLambertMaterial({ vertexColors: true }), 'floor');
const dynMat = (o = {}) => patch(new THREE.MeshLambertMaterial({ vertexColors: true }), 'dyn', o);
const matProxy = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });

const isMobile = !!(window.matchMedia && matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window);
// the hero's torch: the one light with real moving shadows
const torchLight = new THREE.PointLight(0xffffff, 6.6, 11, 1.45); torchLight.color.setRGB(1.0, 0.47, 0.155);
torchLight.castShadow = true; torchLight.shadow.mapSize.set(isMobile ? 256 : 512, isMobile ? 256 : 512); torchLight.shadow.camera.near = 0.15; torchLight.shadow.camera.far = 14; torchLight.shadow.bias = -0.004; torchLight.shadow.normalBias = 0.03; torchLight.shadow.radius = isMobile ? 1.2 : 1.6;
if (isMobile) renderer.shadowMap.autoUpdate = false;
scene.add(torchLight);
// the ice staff, and the light that flying and bursting spells throw on the walls: no shadows, so they stay cheap
const iceLight = new THREE.PointLight(0xffffff, 4, 7.5, 1.4), spellFire = new THREE.PointLight(0xffffff, 0, 7.5, 1.2), spellIce = new THREE.PointLight(0xffffff, 0, 7, 1.2), spellHex = new THREE.PointLight(0xffffff, 0, 6.8, 1.3);
iceLight.color.setRGB(0.22, 0.52, 1.0); spellFire.color.setRGB(1.0, 0.45, 0.12); spellIce.color.setRGB(0.25, 0.6, 1.0); spellHex.color.setRGB(0.68, 0.22, 1.0); scene.add(iceLight, spellFire, spellIce, spellHex);

// ---- post: tilt-shift, tone curve, fine ordered dither, vignette, grain
let rt = null;
const quadScene = new THREE.Scene(), quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const postMat = new THREE.ShaderMaterial({
  uniforms: { tC: { value: null }, tD: { value: null }, uRes: { value: new THREE.Vector2() }, uSub: { value: view.sub }, uTime: U.uTime, uFade: { value: 1 }, uHurt: { value: 0 }, uFoc: { value: 0.5 }, uDK: { value: 1 }, uCool: { value: 0 }, uDof: { value: isMobile ? 0.55 : 1 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }',
  fragmentShader: `precision highp float; varying vec2 vUv; uniform sampler2D tC,tD; uniform vec2 uRes,uSub; uniform float uTime,uFade,uHurt,uFoc,uDK,uCool,uDof;
float b2(vec2 a){ a=floor(a); return fract(a.x/2.+a.y*a.y*.75); }
float b8(vec2 a){ return ((b2(.25*a)*.25+b2(.5*a))*.25+b2(a)); }
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
vec3 tone(vec3 c){ c*=.8; vec3 t=clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.); t=pow(t,vec3(1./2.12)); return mix(t,t*t*(3.-2.*t),.3); }
float coc(vec2 uv){ float d=texture2D(tD,uv).r; float band=abs(uv.y-.5)*2.; return smoothstep(.66,1.12,band*.82+min(.5,abs(d-uFoc)*uDK)*.36); }
void main(){
  vec2 uv=vUv+uSub; vec3 c=texture2D(tC,uv).rgb;
  if(uDof>.01){ float k=coc(uv)*uDof; if(k>.02){ float w=1., rad=k*uRes.y*.011; vec3 s=c; float a=hash(floor(uv*uRes))*6.283; for(int i=1;i<=8;i++){ float r=sqrt(float(i)/8.)*rad; a+=2.39996; vec2 q=uv+vec2(cos(a),sin(a))*r/uRes; float g=smoothstep(0.,.25,coc(q))+.02; s+=min(texture2D(tC,q).rgb,vec3(4.))*g; w+=g; } c=s/w; } }
  c=tone(c);
  float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,1.16); c=mix(c,c*vec3(.93,.98,1.07),(1.-smoothstep(.05,.4,l))*(.6+uCool));
  vec2 v=(vUv-.5)*vec2(1.,.92); c*=1.-smoothstep(.36,.86,length(v)*1.12)*.62;
  c=mix(c,vec3(.6,.04,.03)*(.12+l),uHurt*.8*smoothstep(.3,.8,length(v)));
  vec2 px=floor(uv*uRes); c+=(hash(px+fract(uTime)*91.)-.5)*.022;
  float n=30.; c=floor(c*n+b8(px))/n; // ordered dither over 30 levels: a texture in the gradients, not a screen door
  gl_FragColor=vec4(c*uFade,1.); }`, depthTest: false, depthWrite: false,
});
quadScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), postMat));

function resize() {
  const W = Math.max(1, window.innerWidth), H = Math.max(1, window.innerHeight), asp = W / H;
  // the hero stays about a tenth of the picture; a narrow window pulls back until a room fits
  view.h = clamp(11.2 / asp, 15.2, 21.5); view.w = view.h * asp;
  const target = clamp(H / 2, isMobile ? 340 : 430, isMobile ? 480 : 620) * view.scale; view.lh = Math.round(target); view.lw = Math.max(2, Math.round(target * asp));
  camera.left = -view.w / 2; camera.right = view.w / 2; camera.top = view.h / 2; camera.bottom = -view.h / 2; camera.updateProjectionMatrix();
  if (rt) { rt.depthTexture.dispose(); rt.dispose(); }
  rt = new THREE.WebGLRenderTarget(view.lw, view.lh, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthTexture: new THREE.DepthTexture(view.lw, view.lh) });
  renderer.setPixelRatio(1); renderer.setSize(view.lw * 2, view.lh * 2, false); glCanvas.style.width = W + 'px'; glCanvas.style.height = H + 'px';
  postMat.uniforms.tC.value = rt.texture; postMat.uniforms.tD.value = rt.depthTexture; postMat.uniforms.uRes.value.set(view.lw, view.lh);
  postMat.uniforms.uDK.value = 89 / 9; if (window.Hud) Hud.resize(W, H);
}
// the camera moves in whole picture cells, the rest is shifted in the post pass: no shimmer, smooth scrolling
function placeCamera(shx, shy) {
  const t = view.h / view.lh, r = view.focus.dot(camR) + shx, u = view.focus.dot(camU) + shy, f = view.focus.dot(camF), sr = Math.round(r / t) * t, su = Math.round(u / t) * t;
  camera.position.set(0, 0, 0).addScaledVector(camR, sr).addScaledVector(camU, su).addScaledVector(camF, f - 40);
  camera.up.copy(camU); camera.quaternion.setFromRotationMatrix(_m.makeBasis(camR, camU, _v.copy(camF).negate())); camera.updateMatrixWorld();
  view.sub.set((r - sr) / view.w, (u - su) / view.h);
}
function render() {
  postMat.uniforms.uFoc.value = (40 - 1) / 89;
  renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, camera);
  renderer.setRenderTarget(null); renderer.render(quadScene, quadCam);
}
