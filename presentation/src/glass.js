// The mirror between the two people. It can break into pieces.
import * as THREE from "three";

const COLUMNS = 9, ROWS = 10;

export class Glass {
  constructor(width, height) {
    // A grid with moved corners gives pieces of different shapes that still fit together.
    const corner = [];
    for (let row = 0; row <= ROWS; row++) {
      for (let column = 0; column <= COLUMNS; column++) {
        const edgeX = column === 0 || column === COLUMNS, edgeY = row === 0 || row === ROWS;
        corner.push([((column + (edgeX ? 0 : (Math.random() - 0.5) * 0.8)) / COLUMNS - 0.5) * width, ((row + (edgeY ? 0 : (Math.random() - 0.5) * 0.8)) / ROWS - 0.5) * height]);
      }
    }
    const position = [], center = [], speed = [], spin = [];
    const add = (...points) => {
      const middle = [0, 1].map((axis) => points.reduce((sum, point) => sum + point[axis], 0) / 3);
      const away = [middle[0] * 1.5 + (Math.random() - 0.5) * 2, middle[1] * 0.7 + Math.random() * 1.6, (Math.random() < 0.5 ? -1 : 1) * (1 + Math.random() * 4.5)];
      const turn = [Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5].map((value) => value * 16);
      for (const point of points) {
        position.push(point[0], point[1], 0);
        center.push(middle[0], middle[1], 0);
        speed.push(...away);
        spin.push(...turn);
      }
    };
    for (let row = 0; row < ROWS; row++) {
      for (let column = 0; column < COLUMNS; column++) {
        const i = row * (COLUMNS + 1) + column, [a, b, c, d] = [corner[i], corner[i + 1], corner[i + COLUMNS + 2], corner[i + COLUMNS + 1]];
        if (Math.random() < 0.5) { add(a, b, c); add(a, c, d); } else { add(a, b, d); add(b, c, d); }
      }
    }
    const geometry = new THREE.BufferGeometry();
    for (const [name, values] of Object.entries({ position, center, speed, spin })) geometry.setAttribute(name, new THREE.Float32BufferAttribute(values, 3));
    this.uniforms = { age: { value: 0 } };
    this.mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      side: THREE.DoubleSide,
      transparent: true,
      depthWrite: false,
      vertexShader: /* glsl */ `
        uniform float age;
        attribute vec3 center, speed, spin;
        varying float shine;
        void main() {
          vec3 angle = spin * age;
          mat3 turnX = mat3(1.0, 0.0, 0.0, 0.0, cos(angle.x), sin(angle.x), 0.0, -sin(angle.x), cos(angle.x));
          mat3 turnY = mat3(cos(angle.y), 0.0, -sin(angle.y), 0.0, 1.0, 0.0, sin(angle.y), 0.0, cos(angle.y));
          mat3 turnZ = mat3(cos(angle.z), sin(angle.z), 0.0, -sin(angle.z), cos(angle.z), 0.0, 0.0, 0.0, 1.0);
          mat3 turn = turnX * turnY * turnZ;
          vec3 place = center + turn * (position - center) + speed * age;
          place.y -= 4.6 * age * age;
          vec3 normal = normalize(normalMatrix * (turn * vec3(0.0, 0.0, 1.0)));
          shine = abs(dot(normal, normalize(vec3(-0.4, 0.6, 0.7))));
          gl_Position = projectionMatrix * modelViewMatrix * vec4(place, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform float age;
        varying float shine;
        void main() {
          vec3 paint = mix(vec3(0.02, 0.17, 0.4), vec3(1.0), smoothstep(0.15, 0.75, shine));
          gl_FragColor = vec4(paint, age > 0.0 ? 0.92 * (1.0 - smoothstep(1.3, 2.0, age)) : 0.55);
          #include <colorspace_fragment>
        }`,
    }));
    this.mesh.frustumCulled = false;
    this.started = null;
  }

  reset() { this.started = null; this.healing = false; }
  break(time) { this.started = time; this.healing = false; }
  heal(time) { this.started = time; this.healing = true; }

  update(time) {
    // Slow for a moment, so everyone sees the mirror break.
    if (this.healing) { this.uniforms.age.value = 1.5 * Math.max(0, 1 - (time - this.started) / 1.5) ** 1.6; return; }
    const age = this.started === null ? 0 : time - this.started;
    this.uniforms.age.value = age < 0.9 ? age * 0.6 : 0.54 + (age - 0.9);
  }
}
