uniform sampler2D uPanorama;
varying vec3 vDirection;
layout(location = 1) out vec4 surface;
#include <common>

void main() {
  gl_FragColor = texture2D(uPanorama, equirectUv(normalize(vDirection)));
  surface = vec4(0.0);
  #include <colorspace_fragment>
}
