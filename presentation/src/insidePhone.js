// Inside the phone: thousands of points gather into nine real signals of one walking recording.
// Each line is drawn on its own scale, so the shapes can be compared but not the sizes.
import * as THREE from "three";
import sensors from "./data/sensors.json";

const PER_LINE = 5200, LINES = 9;
const COLORS = ["#e8300f", "#0a86d1", "#6a35ea"];

export class InsidePhone {
  static HEIGHT = -40;        // far below the stage, so the two worlds never meet

  constructor() {
    const count = PER_LINE * LINES;
    const place = new Float32Array(count * 3), scatter = new Float32Array(count * 3), color = new Float32Array(count * 3);
    const paint = new THREE.Color();
    for (let i = 0; i < count; i++) {
      const line = Math.floor(i / PER_LINE);
      const loose = Math.random() < 0.3;      // some points float near the line instead of on it
      place.set([Math.random(), line, (Math.random() - 0.5) * (loose ? 1 : 0.12)], i * 3);
      const angle = Math.random() * Math.PI * 2, height = Math.random() * 2 - 1, radius = 3 + Math.random() * 9;
      const flat = Math.sqrt(1 - height * height);
      scatter.set([Math.cos(angle) * flat * radius, height * radius, Math.sin(angle) * flat * radius], i * 3);
      paint.set(COLORS[Math.floor(line / 3)]);
      if (loose) paint.lerp(new THREE.Color("#ffffff"), 0.35);
      color.set([paint.r, paint.g, paint.b], i * 3);
    }
    const length = sensors[0].length;
    const signal = new THREE.DataTexture(new Float32Array(sensors.flat().map((value) => value / 1000)), length, LINES, THREE.RedFormat, THREE.FloatType);
    signal.needsUpdate = true;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(place, 3));
    geometry.setAttribute("scatter", new THREE.BufferAttribute(scatter, 3));
    geometry.setAttribute("tint", new THREE.BufferAttribute(color, 3));
    this.uniforms = { signal: { value: signal }, samples: { value: length }, time: { value: 0 }, form: { value: 0 }, size: { value: 1 } };
    this.points = new THREE.Points(geometry, new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      transparent: true,
      vertexShader: /* glsl */ `
        uniform sampler2D signal;
        uniform float samples, time, form, size;
        attribute vec3 scatter, tint;
        varying vec3 paint;

        float read(float place, int line) {
          float at = mod(place, samples - 1.0);
          int first = int(at);
          return mix(texelFetch(signal, ivec2(first, line), 0).r, texelFetch(signal, ivec2(first + 1, line), 0).r, fract(at));
        }

        void main() {
          int line = int(position.y + 0.5);
          float along = position.x;
          float value = read(along * 420.0 + time * 50.0, line);
          float group = floor(position.y / 3.0), axis = mod(position.y, 3.0) - 1.0;
          vec3 goal = vec3((along - 0.29) * 15.5, 1.25 - group * 1.8 - axis * 0.42 + value * 0.42, -axis * 0.5);
          goal.yz += position.z * vec2(0.34, 1.1);
          goal.y += 0.03 * sin(time * 2.0 + along * 40.0 + position.y);
          float arrive = smoothstep(0.0, 1.0, clamp(form * 1.7 - along * 0.7, 0.0, 1.0));
          float swirl = (1.0 - arrive) * 2.2 + time * 0.1 * (1.0 - arrive);
          vec3 far = vec3(scatter.x * cos(swirl) - scatter.z * sin(swirl), scatter.y, scatter.x * sin(swirl) + scatter.z * cos(swirl));
          vec4 seen = modelViewMatrix * vec4(mix(far, goal, arrive), 1.0);
          gl_Position = projectionMatrix * seen;
          gl_PointSize = min(size * (abs(position.z) < 0.061 ? 0.05 : 0.033) / -seen.z, 40.0);
          paint = tint;
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 paint;
        void main() {
          float far = length(gl_PointCoord - 0.5);
          if (far > 0.5) discard;
          gl_FragColor = vec4(paint, 1.0 - smoothstep(0.4, 0.5, far));
          #include <colorspace_fragment>
        }`,
    }));
    this.points.position.y = InsidePhone.HEIGHT;
    this.points.frustumCulled = false;
    this.points.visible = false;
    this.points.onBeforeRender = (renderer, scene, camera) => {
      this.uniforms.size.value = renderer.domElement.height / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    };
  }

  open(time) { this.points.visible = true; this.opened = time; }

  update(time) {
    if (!this.points.visible) return;
    this.uniforms.time.value = time;
    this.uniforms.form.value = Math.min(1, Math.max(0, (time - this.opened - 0.35) / 2.4));
  }
}
