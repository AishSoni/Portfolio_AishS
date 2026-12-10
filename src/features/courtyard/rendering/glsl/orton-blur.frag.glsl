uniform sampler2D uInput;
uniform vec2 uStep, uSourcePixel;
uniform bool uDownsample;
uniform float uCenterWeight;
uniform int uPairCount;
uniform vec2 uPairs[ORTON_KERNEL_PAIRS];
varying vec2 vUv;

vec3 tap(vec2 uv) {
  if (!uDownsample) return texture2D(uInput, uv).rgb;

  // Four bilinear samples cover the 4x4 source footprint before the first blur pass.
  return 0.25 * (
    texture2D(uInput, uv + uSourcePixel * vec2(-1.0, -1.0)).rgb +
    texture2D(uInput, uv + uSourcePixel * vec2( 1.0, -1.0)).rgb +
    texture2D(uInput, uv + uSourcePixel * vec2(-1.0,  1.0)).rgb +
    texture2D(uInput, uv + uSourcePixel * vec2( 1.0,  1.0)).rgb
  );
}

void main() {
  vec3 blurred = tap(vUv) * uCenterWeight;
  for (int i = 0; i < ORTON_KERNEL_PAIRS; i++) {
    if (i >= uPairCount) break;
    vec2 offset = uStep * uPairs[i].x;
    blurred += (tap(vUv + offset) + tap(vUv - offset)) * uPairs[i].y;
  }
  gl_FragColor = vec4(blurred, 1.0);
}
