varying vec2 vUv;
uniform sampler2D uTrail;
uniform vec2 uTexel;
uniform float uDelta;
uniform bool uReset;
uniform bool uByte;
uniform float uPersistence;
uniform float uInertia;
uniform int uCount;
uniform vec4 uSegments[12];
uniform vec4 uMotion[12];

void main() {
  if (uReset) {
    gl_FragColor = vec4(0.0, 0.5, 0.5, 1.0);
    return;
  }

  const vec2 aspect = vec2(2.07, 1.0);
  vec4 previous = texture2D(uTrail, vUv);
  vec2 flow = (previous.gb * 2.0 - 1.0) * previous.r;
  vec2 uv = vUv - flow * (0.16 * uInertia / 0.55 * uDelta) / aspect;
  vec4 wake = texture2D(uTrail, uv);
  float neighbours = (
    texture2D(uTrail, uv + vec2(uTexel.x, 0.0)).r +
    texture2D(uTrail, uv - vec2(uTexel.x, 0.0)).r +
    texture2D(uTrail, uv + vec2(0.0, uTexel.y)).r +
    texture2D(uTrail, uv - vec2(0.0, uTexel.y)).r
  ) * 0.25;
  float wakeDelta = uDelta / uPersistence;
  float strength = mix(wake.r, neighbours, 1.0 - exp(-11.0 * uDelta)) * exp(-3.0 * wakeDelta);
  if (uByte && uDelta > 0.0) strength = min(strength, wake.r - step(0.0, strength - wake.r + 0.5 / 255.0)
    * step(strength, wake.r) * (0.51 / 255.0));
  float age = min(1.0, wake.a + 0.82 * wakeDelta);
  vec2 velocity = mix(vec2(0.5), wake.gb, exp(-1.5 * uDelta));

  for (int i = 0; i < 12; i++) {
    if (i >= uCount) break;
    vec2 start = uSegments[i].xy;
    vec2 line = (uSegments[i].zw - start) * aspect;
    vec2 point = (vUv - start) * aspect;
    float along = clamp(dot(point, line) / max(dot(line, line), 0.000001), 0.0, 1.0);
    float distanceToStroke = length(point - line * along);
    float stamp = 1.0 - smoothstep(0.12 * uMotion[i].z, uMotion[i].z, distanceToStroke);
    if (stamp > 0.002) {
      strength = max(strength, stamp);
      velocity = mix(velocity, 0.5 + 0.5 * uMotion[i].xy, stamp);
      age = mix(age, 0.0, stamp);
    }
  }
  gl_FragColor = vec4(max(0.0, strength), velocity, age);
}
