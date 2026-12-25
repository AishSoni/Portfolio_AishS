attribute vec3 aCenter;
attribute vec4 aPose;
varying vec2 vUv;
varying float vFade;

void main() {
  vec2 corner = position.xy * vec2(aPose.z, 1.0);
  float c = cos(aPose.y);
  float s = sin(aPose.y);
  corner = mat2(c, -s, s, c) * corner * aPose.x;
  vec4 center = viewMatrix * vec4(aCenter, 1.0);
  center.xy += corner;
  gl_Position = projectionMatrix * center;
  vUv = uv;
  vFade = aPose.w;
}
