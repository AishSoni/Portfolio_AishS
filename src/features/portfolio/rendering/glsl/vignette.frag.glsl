uniform sampler2D uInput;
uniform float uStrength, uRadius, uSoftness;
varying vec2 vUv;

void main() {
  // Normalize the centered distance so the corners sit at 1 while the edges stay inside.
  float distanceFromCenter = length(vUv - 0.5) * 1.41421356;
  float falloff = smoothstep(uRadius, uRadius + max(uSoftness, 0.0001), distanceFromCenter);
  // The input is already display RGB; darken it without encoding the canvas output again.
  gl_FragColor = vec4(texture2D(uInput, vUv).rgb * (1.0 - falloff * uStrength), 1.0);
}
