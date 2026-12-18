/**
 * Earth shader. Deliberately stylized rather than photographic: a cool slate
 * sphere with depth shading and a faint warm rim — the "cool world" of the
 * design thesis. Continents come from a land-mask texture: land is a lifted
 * slate, sea sinks darker, and a hairline of fog traces the coast.
 */
export const earthVertexShader = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vViewPosition;
  varying vec2 vUv;

  void main() {
    vUv = uv;
    vNormal = normalize(normalMatrix * normal);
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    vViewPosition = mvPosition.xyz;
    gl_Position = projectionMatrix * mvPosition;
  }
`;

export const earthFragmentShader = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vViewPosition;
  varying vec2 vUv;

  uniform vec3 uLandColor;
  uniform vec3 uRimColor;
  uniform vec3 uCoastColor;
  uniform sampler2D uLandMask;

  void main() {
    vec3 viewDir = normalize(-vViewPosition);
    float facing = max(dot(viewDir, vNormal), 0.0);

    float land = smoothstep(0.12, 0.88, texture2D(uLandMask, vUv).r);
    // Peaks at the 50% contour of the filtered mask, i.e. on the coastline.
    float coast = 1.0 - abs(land * 2.0 - 1.0);
    vec3 surface = mix(uLandColor * 0.7, uLandColor * 2.1, land);
    surface = mix(surface, uCoastColor, coast * 0.45);

    // Darken toward the limb for volume; add a faint warm rim at the edge.
    float rim = pow(1.0 - facing, 4.0);
    vec3 color = mix(surface * 0.82, surface, facing);
    color += uRimColor * rim * 0.35;
    gl_FragColor = vec4(color, 1.0);
    // Uniform colors arrive linear; convert so palette tokens render as designed.
    #include <colorspace_fragment>
  }
`;
