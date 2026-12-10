uniform sampler2D uSharp, uBlurred;
uniform float uOpacity;
varying vec2 vUv;

void main() {
  vec3 sharp = texture2D(uSharp, vUv).rgb;
  vec3 blurred = texture2D(uBlurred, vUv).rgb;
  // Both Orton Effect inputs are already display RGB; do not encode the canvas output again.
  gl_FragColor = vec4(mix(sharp, max(sharp, blurred), uOpacity), 1.0);
}
