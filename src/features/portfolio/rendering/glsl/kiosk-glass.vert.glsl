uniform float uFxGlassOffset;
varying vec2 vUv;
varying vec3 vFxWorldPos;
varying vec3 vFxWorldNormal;

void main() {
  vUv = uv;
  vec4 world = modelMatrix * vec4(position, 1.0);
  vec3 worldNormal = normalize(mat3(modelMatrix) * normal);
  // Sit just in front of the emissive display so depth testing stays clean.
  world.xyz += worldNormal * uFxGlassOffset;
  vFxWorldPos = world.xyz;
  vFxWorldNormal = worldNormal;
  gl_Position = projectionMatrix * viewMatrix * world;
}
