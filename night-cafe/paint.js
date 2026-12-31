// The final picture: exposure, a little glow round lamps, one soft tone curve and a gentle vignette. No drawing filter.
import * as T from './vendor/three.module.min.js';
export function painter(pass, { main, b1 }) {
  const grade = pass(`uniform sampler2D a,b0,b1,b2;uniform float e;varying vec2 u;vec3 T(vec3 x){x*=.62;return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
  void main(){vec4 s=texture2D(a,u);vec3 x=s.rgb+texture2D(b0,u).rgb*.07+texture2D(b1,u).rgb*.08+texture2D(b2,u).rgb*.09;x=pow(T(x*e),vec3(1./2.2));float l=dot(x,vec3(.3,.55,.15));x=mix(vec3(l),x,.92);x=mix(vec3(.05,.045,.08)+x*.9,x,smoothstep(0.,.5,l));
  vec2 v=u-.5;x*=1.-dot(v,v)*.7;x+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.98,78.23)))*43758.5)-.5)/255.;gl_FragColor=vec4(clamp(x,0.,1.),1.);}`, { a: { value: main.texture }, b0: { value: b1[0][0].texture }, b1: { value: b1[1][0].texture }, b2: { value: b1[2][0].texture }, e: { value: 1 } });
  return { size() { }, draw(draw, cam, e) { grade.uniforms.e.value = e; draw(grade, null); } };
}
