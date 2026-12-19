varying vec3 vWorld;
varying vec2 vMaskUv;

void main() {
  vec4 local = vec4(position, 1.0);
  #ifdef USE_INSTANCING
    local = instanceMatrix * local;
  #endif
  vec4 world = modelMatrix * local;
  vWorld = world.xyz;
  vMaskUv = uv;
  gl_Position = projectionMatrix * viewMatrix * world;
}
