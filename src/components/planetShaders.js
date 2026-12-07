// Positions used for lighting and occlusion are measured in equatorial radii.
// This keeps the day/night boundary and both ring shadows stable at every viewport size.
const textureNoise = `
  float hash3(vec3 p) {
    p = fract(p * .3183099 + vec3(.11,.37,.61));
    p *= 17.;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }
  float noise3(vec3 p) {
    vec3 cell = floor(p), t = fract(p);
    t = t*t*(3.-2.*t);
    return mix(
      mix(mix(hash3(cell), hash3(cell + vec3(1,0,0)), t.x),
          mix(hash3(cell + vec3(0,1,0)), hash3(cell + vec3(1,1,0)), t.x), t.y),
      mix(mix(hash3(cell + vec3(0,0,1)), hash3(cell + vec3(1,0,1)), t.x),
          mix(hash3(cell + vec3(0,1,1)), hash3(cell + vec3(1,1,1)), t.x), t.y), t.z);
  }`;

const breakup = `
  uniform float burst;
  uniform vec3 impact;
  // Erode neighbouring pieces of material together. The threshold follows the same
  // envelope in the ring and globe and reverses continuously when the dust returns.
  float fractureEdge(vec3 point, vec3 relativePosition) {
    if (burst < .03 || burst > .98) return 0.;
    float lost = smoothstep(.03,.30,burst) * (1.-smoothstep(.60,.98,burst));
    float grain = .64 * noise3(point * 16.) + .36 * noise3(point * 49. + 12.);
    float fissure = .41 * grain + .59 * clamp(distance(relativePosition,impact)/3.8,0.,1.);
    if (fissure < lost) discard;
    return (1.-smoothstep(0.,.085,fissure-lost)) * smoothstep(0.,.12,lost);
  }`;

const ringProfile = `
  uniform sampler2D ringMap;
  uniform bool hasRingMap;
  // Radius increases towards the edge of the A ring. The strip carries both ice
  // colour and the gaps, so a division seen in the rings also appears in their shadow.
  vec4 ringSample(float r) {
    float band = clamp((r-1.20)/.93,0.,1.);
    float edges = smoothstep(1.20,1.215,r) * (1.-smoothstep(2.105,2.13,r));
    if (hasRingMap) {
      vec4 sampleValue = texture2D(ringMap,vec2(band,.5));
      return vec4(sampleValue.rgb, sampleValue.a * edges);
    }
    float gap = smoothstep(.012,.029,abs(r-1.912));
    float density = .23 + .62 * smoothstep(1.36,1.55,r) - .18 * smoothstep(1.91,2.02,r);
    // Suppress the finest repeating bands when one pixel covers many ringlets.
    float fine = sin(r*432. + 2.*sin(r*47.)) / (1.+130.*fwidth(r));
    float lanes = .074*fine + .07*sin(73.*r + sin(r*26.));
    vec3 ice = mix(vec3(.27,.215,.164),vec3(.77,.67,.52),density+lanes);
    return vec4(ice, clamp((density+lanes)*gap*edges,0.,1.));
  }`;

export const surfaceVertex = `
  varying vec2 surfaceUV;
  varying vec3 localPoint, radial, surfaceNormal, ringNormal, worldPoint;
  void main() {
    localPoint = position;
    surfaceUV = uv;
    vec3 xAxis = modelMatrix[0].xyz, yAxis = modelMatrix[1].xyz, zAxis = modelMatrix[2].xyz;
    radial = mat3(modelMatrix)*position / length(xAxis);
    ringNormal = normalize(yAxis);
    // Inverse-transpose for the oblate globe, expressed in world space.
    surfaceNormal = normalize(xAxis*normal.x/dot(xAxis,xAxis)
                         + yAxis*normal.y/dot(yAxis,yAxis) + zAxis*normal.z/dot(zAxis,zAxis));
    worldPoint = (modelMatrix * vec4(position,1.)).xyz;
    gl_Position = projectionMatrix * viewMatrix * vec4(worldPoint,1.);
  }`;

export const surfaceFragment = `
  uniform sampler2D albedo;
  uniform bool hasAlbedo;
  uniform int bodyType;
  uniform vec3 sunlight;
  varying vec2 surfaceUV;
  varying vec3 localPoint, radial, surfaceNormal, ringNormal, worldPoint;
  ${textureNoise}
  ${breakup}
  ${ringProfile}

  vec3 proceduralColour(vec3 p) {
    float broad = noise3(p*4.);
    float rough = noise3(p*26. + broad) + .27*noise3(p*95.);
    float bands = .5 + .5*sin(40.*p.y + 2.3*broad + .7*rough);
    if (bodyType == 0) {
      return mix(vec3(.34,.195,.094),vec3(.84,.66,.42), .29+.45*bands+.18*rough);
    }
    if (bodyType == 1) {
      float cloud = smoothstep(.69,.94,bands) * smoothstep(.72,.92,rough);
      return mix(vec3(.047,.19,.37),vec3(.22,.45,.60),.2+.25*bands+.7*cloud);
    }
    float dust = smoothstep(.22,.87,broad+.3*(rough-.55));
    return mix(vec3(.17,.061,.035), vec3(.66,.295,.132),dust);
  }

  void main() {
    vec3 p = normalize(localPoint);
    float edge = fractureEdge(p, radial);
    vec3 base = hasAlbedo ? texture2D(albedo,surfaceUV).rgb : proceduralColour(p);
    vec3 n = normalize(surfaceNormal);
    if (bodyType == 2) {
      // A small screen-space bump from albedo variation keeps dark terrain relief subtle.
      vec3 dx = dFdx(radial), dy = dFdy(radial);
      vec3 alongX = cross(dy,n), alongY = cross(n,dx);
      float determinant = dot(dx,alongX);
      float elevation = dot(base,vec3(.3,.55,.15));
      n = normalize(max(abs(determinant),.0000001)*n - sign(determinant)*.0035
        *(dFdx(elevation)*alongX + dFdy(elevation)*alongY));
    }
    vec3 viewDir = isOrthographic ? vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2])
                                  : normalize(cameraPosition-worldPoint);
    float mu = dot(n,sunlight);
    float day = max(0.,mu);
    float rim = pow(1.-clamp(dot(n,viewDir),0.,1.),3.);
    float occlusion = 1.;
    if (bodyType == 0) {
      vec3 axis = normalize(ringNormal);
      float distanceToPlane = -dot(radial,axis)/dot(sunlight,axis);
      if (distanceToPlane > 0.) {
        float intercept = length(radial + distanceToPlane*sunlight);
        occlusion -= .82*ringSample(intercept).a;
      }
    }
    vec3 sky = bodyType == 1 ? vec3(.25,.54,.86) :
               bodyType == 2 ? vec3(.69,.31,.14) : vec3(.71,.60,.40);
    float air = bodyType == 2 ? .052 : .12;
    vec3 lit = base * (.022 + 1.34*pow(day,.78)*occlusion);
    lit += sky * air * rim * smoothstep(-.24,.50,mu) * occlusion;
    lit += edge * (.04 + base * .42);
    gl_FragColor = vec4(lit,1.);
    #include <colorspace_fragment>
  }`;

export const ringVertex = `
  varying vec3 radial;
  varying vec2 localRing;
  varying vec3 polarAxis;
  void main() {
    radial = mat3(modelMatrix) * position / length(modelMatrix[0].xyz);
    localRing = position.xy;
    polarAxis = normalize(modelMatrix[2].xyz);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
  }`;

export const ringFragment = `
  uniform vec3 sunlight;
  varying vec3 radial, polarAxis;
  varying vec2 localRing;
  ${textureNoise}
  ${breakup}
  ${ringProfile}
  void main() {
    float edge = fractureEdge(vec3(localRing,0.), radial);
    vec4 ice = ringSample(length(localRing));
    if (ice.a < .008) discard;
    // Test the ray to the light against an ellipsoid. Stretching the polar axis turns
    // the globe into a unit sphere, so the narrow penumbra wraps around the back ring.
    vec3 axis = normalize(polarAxis);
    vec3 fromCentre = radial + axis*dot(radial,axis)*(.0989);
    vec3 ray = normalize(sunlight + axis*dot(sunlight,axis)*(.0989));
    float closest = max(0.,-dot(fromCentre,ray));
    float shadow = smoothstep(.978,1.034,length(fromCentre+closest*ray));
    vec3 lit = ice.rgb * (mix(.052,1.04,shadow) + .48*edge);
    gl_FragColor = vec4(lit,ice.a);
    #include <colorspace_fragment>
  }`;
