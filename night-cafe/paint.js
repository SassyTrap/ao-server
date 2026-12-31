// The house style: light is repainted as brush strokes, stepped into bands, hatched in the dark and outlined in ink.
// Everything on screen goes through it, so every object looks drawn by the same hand.
import * as T from './vendor/three.module.min.js';
export function painter(pass, { main, b1, time, HF }) {
  main.depthTexture = new T.DepthTexture(4, 4, T.UnsignedIntType); main.depthTexture.format = T.DepthFormat; main.depthTexture.minFilter = main.depthTexture.magFilter = T.NearestFilter;
  const flat = new T.WebGLRenderTarget(4, 4, { depthBuffer: false }), px = { value: new T.Vector2() };
  // 1. exposure, bloom, tone curve and the ink-indigo to lamp-cream grade
  const grade = pass(`uniform sampler2D a,b0,b1,b2;uniform float e;varying vec2 u;vec3 T(vec3 x){x*=.62;return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
  void main(){vec3 x=texture2D(a,u).rgb+texture2D(b0,u).rgb*.2+texture2D(b1,u).rgb*.2+texture2D(b2,u).rgb*.22;x=pow(T(x*e),vec3(1./2.2));float l=dot(x,vec3(.3,.55,.15));
  x=mix(vec3(l),x,1.12);x=mix(vec3(.062,.042,.115)+x*.86,x,smoothstep(0.,.55,l));x=mix(x,x*vec3(1.04,1.,.9)+vec3(.015,.008,0.),smoothstep(.5,1.,l));gl_FragColor=vec4(clamp(x,0.,1.),texture2D(a,u).a);}`, { a: { value: main.texture }, b0: { value: b1[0][0].texture }, b1: { value: b1[1][0].texture }, b2: { value: b1[2][0].texture }, e: { value: 1 } });
  // 2. brush, bands, hatching, outline, paper
  const inkU = { a: { value: flat.texture }, dp: { value: main.depthTexture }, px, inv: { value: new T.Matrix4() }, eye: { value: new T.Vector3() }, near: { value: .05 }, far: { value: 140 }, k: { value: 1 }, w: { value: 1 }, ang: { value: .001 }, t: time };
  const ink = pass(`uniform sampler2D a,dp;uniform vec2 px;uniform mat4 inv;uniform vec3 eye;uniform float near,far,k,w,ang,t;varying vec2 u;
  float h(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}
  float D(vec2 p){return texture2D(dp,p).r;}
  float iz(float d){return (1./near)-d*(1./near-1./far);}          // 1/distance is straight across a flat surface,
  float edge(vec2 o,float c){return abs(iz(D(u+o))+iz(D(u-o))-2.*c);} // so any bend in it is a crease or a silhouette
  vec3 brush(){vec2 s=px*w*1.25;vec3 best=vec3(0.);float lo=1e9;for(int q=0;q<4;q++){vec2 d=vec2(q==0||q==3?1.:-1.,q<2?1.:-1.);vec3 m=vec3(0.),v=vec3(0.);for(int i=0;i<3;i++)for(int j=0;j<3;j++){vec3 c=texture2D(a,u+d*vec2(float(i),float(j))*s).rgb;m+=c;v+=c*c;}m/=9.;v=abs(v/9.-m*m);float z=v.r+v.g+v.b;if(z<lo){lo=z;best=m;}}return best;}
  float hatch(vec2 p,float dens,float dist){float o=log2(max(dist,.3)*ang*w*7.),f=floor(o),b=fract(o);float s=0.;for(int i=0;i<2;i++){float q=exp2(-f-float(i));float x=abs(fract(p.x*q+sin(p.y*q*.35)*.09)-.5)*2.;s+=smoothstep(1.-dens-.16,1.-dens+.16,x)*(i==0?1.-b:b);}return s;}
  void main(){
    vec4 src=texture2D(a,u);vec3 raw=src.rgb;float print=1.-src.a;/* signs, posters and screens stay readable */float d=D(u),c=iz(d),z=1./c;vec4 wp=inv*vec4(u*2.-1.,d*2.-1.,1.);vec3 P=wp.xyz/wp.w;vec3 n=normalize(cross(dFdx(P),dFdy(P)));float hand=step(z,.62),sky=step(.99999,d);
    vec3 x=mix(raw,brush(),k*(1.-print*.9));float l=max(dot(x,vec3(.3,.55,.15)),.004);
    // bands: seven steps of light with a soft lip
    float g=pow(l,.8)*7.,fr=fract(g),q=pow((floor(g)+smoothstep(.36,.64,fr))/7.,1.25);x*=mix(1.,clamp(q/l,.45,1.7),.62*k*(1.-print)*smoothstep(.03,.1,l));l=max(dot(x,vec3(.3,.55,.15)),.004);
    // hatching sticks to the surfaces, one set of lines in shade, crossed in deep shade
    vec3 m=abs(n);vec2 s=m.y>.6?P.xz:m.x>m.z?P.zy:P.xy;s=mix(s,(u/px).xy*ang*.5,hand);float a1=hatch(vec2(s.x+s.y,s.x-s.y)*.7071,clamp((.42-l)*1.5,0.,.5),mix(z,.5,hand)),a2=hatch(vec2(s.x-s.y*.8,s.x*.8+s.y)*.78,clamp((.2-l)*2.2,0.,.42),mix(z,.5,hand));
    float hz=(1.-sky)*k*smoothstep(26.,9.,z);hz*=1.-print*.8;x*=1.-hz*.32*a1*smoothstep(.46,.3,l);x*=1.-hz*.3*a2;x+=vec3(.05,.035,.085)*hz*(1.-a1)*smoothstep(.2,.05,l)*.55;
    // outline
    vec2 o=px*w;float e=(edge(vec2(o.x,0.),c)+edge(vec2(0.,o.y),c)+.7*edge(o,c)+.7*edge(vec2(o.x,-o.y),c))*z/(ang*w);float line=smoothstep(.55,1.9,e)*mix(1.,.45,smoothstep(5.,18.,z))*(1.-sky);
    vec3 lc=mix(vec3(.27,.21,.40),vec3(.055,.035,.09),smoothstep(.07,.17,l));x=mix(x,lc,line*k*mix(.5,.92,smoothstep(.06,.2,l)));
    // paper tooth and a soft vignette
    vec2 g2=floor(u/px/max(1.,w));x*=1.+(h(g2)-.5)*.07*k;x+=(h(u/px+fract(t))-.5)*.012;vec2 v=u-.5;x*=1.-dot(v,v)*.8;gl_FragColor=vec4(x,1.);}`, inkU);
  return { size(a, b) { flat.setSize(a, b); px.value.set(1 / a, 1 / b); inkU.w.value = Math.max(1, Math.sqrt(a * b) / 850); },
    draw(draw, cam, e, k) { grade.uniforms.e.value = e; draw(grade, flat); cam.updateMatrixWorld(); inkU.inv.value.multiplyMatrices(cam.matrixWorld, cam.projectionMatrixInverse); inkU.near.value = cam.near; inkU.far.value = cam.far; inkU.k.value = k; inkU.ang.value = 2 * Math.tan(cam.fov * Math.PI / 360) * px.value.y; draw(ink, null); } };
}
