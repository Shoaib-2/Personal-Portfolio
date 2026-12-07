import { createDustMotion, makeCrust } from './earthFragments';

// The canvas extends beyond the CSS photograph so its limb can eject material
// into space. These bounds match the overscan in SiteBackground.module.css.
const project = `
  vec4 projectEarth(vec2 world) {
    vec2 uv = world / vec2(1., 482./1536.);
    vec2 view = (uv + vec2(.12, .85)) / vec2(1.24, 1.96);
    return vec4(view.x * 2. - 1., 1. - view.y * 2., 0., 1.);
  }`;

const crustVertex = `#version 300 es
  layout(location=0) in vec2 uv;
  layout(location=1) in vec3 shard;
  uniform vec2 impact;
  uniform float phase;
  out vec2 texCoord;
  out float opacity;
  ${project}
  void main() {
    vec2 scale = vec2(1., 482./1536.);
    vec2 centre = shard.xy * scale;
    vec2 offset = uv * scale - centre;
    vec2 radial = centre - impact;
    float opening = smoothstep(0., 1., phase * 1.4 - length(radial) * .64);
    float spin = (shard.z - .5) * opening * 3.;
    offset = mat2(cos(spin), sin(spin), -sin(spin), cos(spin)) * offset;
    vec2 outward = radial / max(length(radial), .02);
    vec2 launch = .043 * outward + vec2((shard.x-.5)*.09, -.075);
    vec2 position = centre + offset * (1. - opening * .73)
      + launch * opening * (.42 + shard.z);
    gl_Position = projectEarth(position);
    texCoord = uv;
    opacity = 1. - smoothstep(.09, .74 + .2 * shard.z, opening);
  }`;
const crustFragment = `#version 300 es
  precision highp float;
  uniform sampler2D surface;
  in vec2 texCoord;
  in float opacity;
  out vec4 colour;
  void main() {
    vec3 pixel = texture(surface, texCoord).rgb;
    if (max(max(pixel.r, pixel.g), pixel.b) < .023 || opacity < .002) discard;
    colour = vec4(pixel, opacity);
  }`;
const dustVertex = `#version 300 es
  layout(location=0) in vec2 position;
  layout(location=1) in vec3 grainColour;
  layout(location=2) in float size;
  uniform float extent;
  out vec3 tint;
  ${project}
  void main() {
    gl_Position = projectEarth(position);
    gl_PointSize = clamp(extent * size, 1., 8.);
    tint = min(grainColour * 1.24, vec3(1.));
  }`;
const dustFragment = `#version 300 es
  precision highp float;
  uniform float opacity;
  in vec3 tint;
  out vec4 colour;
  void main() {
    float r = length(gl_PointCoord-.5) * 2.;
    if (r >= 1.) discard;
    colour = vec4(tint, (1.-smoothstep(.15, 1., r)) * opacity);
  }`;

export function createEarthRenderer(canvas, gl, image, samples) {
  const cleanup = [];
  function allocate(resource, dispose) {
    if (!resource) throw new Error('Could not allocate Earth graphics.');
    cleanup.push(() => dispose.call(gl, resource));
    return resource;
  }
  function programFor(vertex, fragment) {
    const program = allocate(gl.createProgram(), gl.deleteProgram);
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
      const shader = allocate(gl.createShader(type), gl.deleteShader);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    return program;
  }
  function vertices() {
    const array = allocate(gl.createVertexArray(), gl.deleteVertexArray);
    gl.bindVertexArray(array);
    return array;
  }
  function buffer(data, usage) {
    const handle = allocate(gl.createBuffer(), gl.deleteBuffer);
    gl.bindBuffer(gl.ARRAY_BUFFER, handle);
    gl.bufferData(gl.ARRAY_BUFFER, data, usage);
    return handle;
  }
  function attribute(index, size, stride = 0, offset = 0) {
    gl.enableVertexAttribArray(index);
    gl.vertexAttribPointer(index, size, gl.FLOAT, false, stride * 4, offset * 4);
  }
  function dispose() {
    for (const release of cleanup.reverse()) release();
    cleanup.length = 0;
  }
  try {
    const crust = programFor(crustVertex, crustFragment);
    const dust = programFor(dustVertex, dustFragment);
    const phaseLocation = gl.getUniformLocation(crust, 'phase');
    const impactLocation = gl.getUniformLocation(crust, 'impact');
    const extentLocation = gl.getUniformLocation(dust, 'extent');
    const opacityLocation = gl.getUniformLocation(dust, 'opacity');
    const texture = allocate(gl.createTexture(), gl.deleteTexture);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);

    const crustArray = vertices();
    const triangles = makeCrust();
    buffer(triangles, gl.STATIC_DRAW);
    attribute(0, 2, 5);
    attribute(1, 3, 5, 2);
    const dustArray = vertices();
    const motion = createDustMotion(samples);
    const dustPositions = buffer(motion.positions, gl.DYNAMIC_DRAW);
    attribute(0, 2);
    buffer(samples.colours, gl.STATIC_DRAW);
    attribute(1, 3);
    buffer(samples.sizes, gl.STATIC_DRAW);
    attribute(2, 1);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0, 0, 0, 0);
    let extent = 1;
    function resize() {
      const bounds = canvas.getBoundingClientRect();
      if (!bounds.width || !bounds.height) return;
      const ratio = Math.min(devicePixelRatio || 1, 1.5, Math.sqrt(1300000 / (bounds.width * bounds.height)));
      const width = Math.max(1, Math.round(bounds.width * ratio));
      const height = Math.max(1, Math.round(bounds.height * ratio));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
        gl.viewport(0, 0, width, height);
      }
      extent = ratio * Math.max(.77, Math.min(1.45, bounds.width / 1080));
    }
    function draw(dt, phase, impact, pointer) {
      motion.advance(dt, phase, impact, pointer);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(crust);
      gl.bindVertexArray(crustArray);
      gl.uniform2f(impactLocation, impact.x, impact.y);
      gl.uniform1f(phaseLocation, phase);
      gl.drawArrays(gl.TRIANGLES, 0, triangles.length / 5);
      gl.useProgram(dust);
      gl.bindVertexArray(dustArray);
      gl.bindBuffer(gl.ARRAY_BUFFER, dustPositions);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, motion.positions);
      gl.uniform1f(extentLocation, extent);
      gl.uniform1f(opacityLocation, Math.min(1, phase * 2.65));
      gl.drawArrays(gl.POINTS, 0, samples.sizes.length);
    }
    function containsDust(x, y, radius) {
      // Test a subset of the live grains, including grains already swept beyond
      // the original outline. Empty space outside the cloud releases the effect.
      for (let p = 0; p < motion.positions.length; p += 18) {
        const dx = motion.positions[p] - x, dy = motion.positions[p + 1] - y;
        if (dx * dx + dy * dy <= radius * radius) return true;
      }
      return false;
    }
    return { draw, resize, containsDust, reset: motion.reset, dispose };
  } catch (error) {
    dispose();
    throw error;
  }
}
