// All deformation happens at the fragment's centre so the four faces of a tumbling
// chip stay together. Fine grains use the same release, advection, and brush field.
const debrisVertex = `
  uniform float phase, age, longitude, flattening, pixelRatio;
  uniform vec2 viewport, pointer;
  uniform float pointerStrength;
  uniform vec4 strokes[5];
  uniform float strokeStrength[5];
  uniform sampler2D albedo, ringMap;
  uniform bool hasAlbedo, hasRingMap;
  uniform vec3 fallbackColour;
  attribute vec4 grain;
  attribute vec2 materialUV;
  #ifdef SOLID_CHIP
    attribute vec3 corner, facet;
  #endif
  varying vec3 colour;
  varying float opacity;
  #ifndef SOLID_CHIP
    varying float suspended;
  #endif

  mat2 turn(float angle) {
    float c = cos(angle), s = sin(angle);
    return mat2(c,s,-s,c);
  }

  float brushWeight(vec2 delta, float reach) {
    float falloff = max(0., 1. - dot(delta, delta) / (reach * reach));
    return falloff * falloff;
  }

  vec2 brushOffset(vec2 screen, float reach) {
    // All distances are CSS pixels. Projection and DPR must not change either the
    // brush footprint or the direction of the wake across portrait/desktop cameras.
    vec2 delta = (screen - pointer) * viewport * .5;
    float near = brushWeight(delta, reach) * pointerStrength;
    vec2 force = delta / max(length(delta), 1.) * (reach * .48 * near);
    for (int i = 0; i < 5; i++) {
      vec2 d = (screen - strokes[i].xy) * viewport * .5;
      float weight = strokeStrength[i] * brushWeight(d, reach * 1.12);
      vec2 velocity = strokes[i].zw;
      // Opposite sides of a swipe curl in opposite directions behind the moving hand.
      float side = clamp((d.x * velocity.y - d.y * velocity.x) / (reach * reach), -1., 1.);
      force += weight * (.50 * velocity + .50 * side * vec2(-velocity.y, velocity.x));
    }
    return force / (1. + length(force) / (reach * 1.35));
  }

  void main() {
    bool ring = grain.w > .5;
    vec3 origin = position;
    vec3 normal = normalize(origin);
    if (!ring) {
      origin.xz = turn(-longitude) * origin.xz;
      origin.y *= flattening;
      normal = normalize(vec3(origin.x, origin.y / (flattening * flattening), origin.z));
    }
    vec3 radial = normalize(origin);
    vec3 polarTangent = normalize(vec3(-radial.z, 0., radial.x) + vec3(.0001,0.,0.));
    float lost = smoothstep(.03,.30,phase) * (1. - smoothstep(.60,.98,phase));
    float release = smoothstep(grain.z * .70, .98, lost);
    float drift = 1. - exp(-age * .58);
    vec3 randomAxis = vec3(sin(grain.x * 132.), cos(grain.y * 177.), sin(grain.z * 125.));
    // Neighbouring grains follow a common plume. Smaller grains shear away from the
    // denser pieces, leaving open channels between the ejecta instead of a hollow orb.
    float plume = sin(dot(origin, vec3(3.2,-2.1,1.9)) + 1.7 * sin(origin.z * 4.));
    vec3 direction = normalize(vec3(.65,-.28,.23) + .60 * vec3(
      sin(origin.y * 4. + origin.z), cos(origin.x * 3. + origin.y), sin(origin.z * 4. - origin.x)));
    float mobility = .70 + .56 * grain.y;
    #ifdef SOLID_CHIP
      mobility *= .62;
    #endif
    vec3 movement;
    if (ring) {
      movement = polarTangent * (.22 + .59 * grain.x + .30 * drift)
               + radial * (.05 + .22 * grain.y)
               + vec3(randomAxis.x * .11, randomAxis.y * (.08 + .27 * grain.y), randomAxis.z * .11);
    } else {
      movement = radial * (.035 + .38 * grain.x * grain.x)
               + direction * (.14 + .68 * max(plume,0.) + .28 * drift)
               + polarTangent * (.20 * plume)
               + randomAxis * (.065 + .22 * grain.y * grain.y);
    }
    movement += .055 * vec3(sin(age * .57 + grain.x * 15.),
                             cos(age * .68 + grain.y * 12.), sin(age * .49 + grain.z * 16.));
    vec3 centre = origin + release * mobility * movement;
    vec4 view = modelViewMatrix * vec4(centre, 1.);
    vec4 clip = projectionMatrix * view;
    float projectedRadius = .5 * viewport.y * projectionMatrix[1][1]
                          * length(modelViewMatrix[0].xyz) / max(.0001,clip.w);
    float reach = clamp(.65 * projectedRadius, 32., 96.);
    vec2 push = brushOffset(clip.xy / max(.0001,clip.w), reach) * release * mobility;
    view.xy += 2. * clip.w * push / (viewport * vec2(projectionMatrix[0][0], projectionMatrix[1][1]));

    vec3 litNormal = normal;
    vec2 sourceUV = materialUV;
    if (ring) litNormal = normalize(vec3(.2 * randomAxis.x, 1., .2 * randomAxis.z));
    #ifdef SOLID_CHIP
      vec3 axisA = normalize(cross(litNormal, polarTangent));
      float spin = release * ((1.4 + 3.2 * grain.y) * sin(.46 * age + grain.x * 12.));
      vec3 localCorner = corner;
      vec3 localNormal = facet;
      localCorner.xy = turn(grain.x * 6.283) * localCorner.xy;
      localNormal.xy = turn(grain.x * 6.283) * localNormal.xy;
      vec2 mappedCorner = localCorner.xy;
      localCorner.yz = turn(spin) * localCorner.yz;
      localNormal.yz = turn(spin) * localNormal.yz;
      mat3 basis = mat3(polarTangent, axisA, litNormal);
      view.xyz += mat3(modelViewMatrix) * basis * localCorner;
      litNormal = normalize(basis * localNormal);
      // Sample each corner on the intact surface before applying the chip's spin;
      // Rust, cloud bands and ice keep their local colour gradients as the chip turns.
      if (ring) sourceUV.x = clamp(sourceUV.x + mappedCorner.y / .93, 0., 1.);
      else sourceUV += vec2(-mappedCorner.x / max(.8, 6.283 * length(position.xz)), -mappedCorner.y / 3.142);
    #else
      suspended = smoothstep(.82,.92,grain.z);
      float diameter = mix(.006 + .013 * grain.y * grain.y, .044 + .053 * grain.x, suspended);
      gl_PointSize = clamp(projectedRadius * diameter * pixelRatio, 1.05, 16. * pixelRatio);
    #endif
    gl_Position = projectionMatrix * view;

    vec4 sampleColour = vec4(fallbackColour, 1.);
    if (ring) {
      sampleColour = hasRingMap ? texture2D(ringMap, sourceUV) : vec4(.60,.48,.33,.8);
    } else if (hasAlbedo) {
      sampleColour = texture2D(albedo, sourceUV);
    }
    float sunlight = dot(normalize(mat3(modelMatrix) * litNormal), normalize(vec3(-.87,.49,.58)));
    float light = (ring ? .48 : .13) + 1.04 * max(sunlight, 0.);
    colour = sampleColour.rgb * light * (.86 + .33 * grain.x);
    opacity = smoothstep(max(0.,grain.z * .70 - .09), min(1.,grain.z * .70 + .20), lost)
            * sqrt(sampleColour.a);
  }
`;

export const chipVertex = '#define SOLID_CHIP\n' + debrisVertex;
export const dustVertex = debrisVertex;

export const chipFragment = `
  varying vec3 colour;
  varying float opacity;
  void main() {
    if (opacity < .035) discard;
    gl_FragColor = vec4(colour, opacity);
    #include <colorspace_fragment>
  }`;

export const dustFragment = `
  varying vec3 colour;
  varying float opacity, suspended;
  void main() {
    vec2 p = gl_PointCoord * 2. - 1.;
    float radial = dot(p,p);
    float coverage = mix(1. - smoothstep(.23, 1., radial), exp(-4.4 * radial), suspended);
    float alpha = opacity * coverage * mix(.89, .18, suspended);
    if (alpha < .008 || radial > 1.) discard;
    gl_FragColor = vec4(colour, alpha);
    #include <colorspace_fragment>
  }`;
