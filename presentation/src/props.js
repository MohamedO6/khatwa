// The world around the person: signal rings, colour lanes, a big phone, crowds and arrows.
import * as THREE from "three";
import gsap from "gsap";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { ACTIVITIES, INK } from "./activities.js";

const SAMPLES = 256, RATE = 50;

/** 0: rings from the pocket, 1: two mirrored sets of light bands, 2: bands that rise. */
export const LIGHT = { rings: 0, mirror: 1, rise: 2 };

/** Rings around the person. Their darkness is a piece of the recorded signal. They stand still, so the words in front stay easy to read. */
export class Rings {
  constructor(background) {
    this.signal = new THREE.DataTexture(new Float32Array(SAMPLES), SAMPLES, 1, THREE.RedFormat, THREE.FloatType);
    this.uniforms = { signal: { value: this.signal }, ground: { value: background }, center: { value: new THREE.Vector2(0.7, 0.4) }, aspect: { value: 1 }, amount: { value: 1 }, shape: { value: 0 } };
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      uniforms: this.uniforms, depthTest: false, depthWrite: false,
      vertexShader: "varying vec2 place; void main() { place = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 1.0, 1.0); }",
      fragmentShader: /* glsl */ `
        uniform sampler2D signal; uniform vec3 ground; uniform vec2 center; uniform float aspect, amount; uniform int shape;
        varying vec2 place;
        float read(float at) {
          int first = int(at);
          return mix(texelFetch(signal, ivec2(min(first, 255), 0), 0).r, texelFetch(signal, ivec2(min(first + 1, 255), 0), 0).r, fract(at));
        }
        void main() {
          float age = length((place - center) * vec2(aspect, 1.0)) * 125.0;
          if (shape == 1) age = 8.0 + abs(place.x - 0.5) * aspect * 120.0 + (1.0 - place.y) * 55.0;
          if (shape == 2) age = 8.0 + place.y * 150.0;
          float band = (floor(age / 3.0) + 0.5) * 3.0;
          float gap = smoothstep(0.0, 0.4, abs(fract(age / 3.0) - 0.5) * 2.0 + 0.15);
          float strength = clamp(read(min(band, 254.0)), -1.0, 1.0);
          float fade = smoothstep(4.0, 14.0, age) * (1.0 - smoothstep(130.0, 235.0, age));
          vec3 paint = strength > 0.0 ? mix(ground, ground * 0.7, strength * fade * gap * amount) : mix(ground, vec3(1.0), -strength * 0.75 * fade * gap * amount);
          gl_FragColor = vec4(paint, 1.0);
          #include <colorspace_fragment>
        }`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -10;
    this.point = new THREE.Vector3();
    this.fresh = true;       // true: take a new piece of the signal
  }

  update(read, person, camera) {
    if (this.fresh) {
      for (let i = 0; i < SAMPLES; i++) this.signal.image.data[i] = Math.tanh(read(i) / 90);
      this.signal.needsUpdate = true;
      this.fresh = false;
    }
    this.point.copy(person.position).add({ x: 0, y: 0.8 * person.scale.y, z: 0 }).project(camera);
    this.uniforms.center.value.set(this.point.x / 2 + 0.5, this.point.y / 2 + 0.5);
    this.uniforms.aspect.value = camera.aspect;
  }
}

/** Six colour lanes, one for each activity. */
export class Lanes {
  static WIDTH = 1.66;
  static x(i) { return (i - 2.5) * Lanes.WIDTH; }

  constructor() {
    this.group = new THREE.Group();
    this.backs = [];
    ACTIVITIES.forEach(({ ground }, i) => {
      const paint = new THREE.MeshBasicMaterial({ color: ground });
      const outer = i === 0 || i === 5 ? 12 : 0;        // the outer lanes reach the edge of any screen
      const width = Lanes.WIDTH + outer, x = Lanes.x(i) + (i ? outer / 2 : -outer / 2);
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(width, 14), paint);
      floor.rotation.x = -Math.PI / 2;
      floor.position.set(x, -0.004, 4.6);
      const back = new THREE.Mesh(new THREE.PlaneGeometry(width, 12), paint);
      back.position.set(x, 5.97, -2.4);
      this.backs.push(back);
      this.group.add(floor, back);
    });
    this.group.visible = false;
  }

  show(depth) {
    for (const back of this.backs) back.position.z = depth;
    this.group.visible = true;
  }
}

/** How strong each rhythm is, from 0.4 to 8 Hz, for the last 5.12 seconds. */
function rhythms(read) {
  const bars = [];
  for (let k = 2; k <= 41; k++) {
    let a = 0, b = 0;
    for (let i = 0; i < SAMPLES; i++) {
      const value = read(i) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (SAMPLES - 1)));
      a += value * Math.cos((2 * Math.PI * k * i) / SAMPLES);
      b += value * Math.sin((2 * Math.PI * k * i) / SAMPLES);
    }
    bars.push(Math.hypot(a, b) / SAMPLES);
  }
  return bars;
}

/** A big copy of the phone in the pocket. Its screen draws the signal and its rhythm. */
export class BigPhone {
  constructor() {
    this.canvas = Object.assign(document.createElement("canvas"), { width: 512, height: 1024 });
    this.pen = this.canvas.getContext("2d");
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 8;
    this.group = new THREE.Group();
    const body = new THREE.Mesh(new RoundedBoxGeometry(1.36, 2.62, 0.14, 6, 0.07), new THREE.MeshStandardMaterial({ color: INK, roughness: 0.35 }));
    body.castShadow = true;
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.24, 2.48), new THREE.MeshBasicMaterial({ map: this.texture }));
    screen.position.z = 0.0715;
    this.group.add(body, screen);
    this.group.visible = false;
    this.last = -1;
    this.top = 90;
    this.bars = new Array(40).fill(0);
  }

  update(read, { name, ground }, time) {
    if (!this.group.visible) return;
    this.group.rotation.set(0, -0.2, 0);
    if (time - this.last < 1 / 30) return;
    this.last = time;
    const { pen } = this;
    pen.fillStyle = "#ffffff";
    pen.fillRect(0, 0, 512, 1024);
    pen.fillStyle = ground;
    pen.fillRect(0, 0, 512, 300);
    pen.fillStyle = INK;
    pen.font = '900 158px "Big Shoulders Variable"';
    pen.fillText(name, 34, 205, 446);
    pen.font = '800 80px "Archivo Variable"';
    pen.fillText("Movement", 32, 388);
    pen.lineWidth = 13;
    pen.lineJoin = "round";
    pen.strokeStyle = INK;
    // The scale follows the largest value, so high peaks are not cut off.
    let top = 90;
    for (let i = 0; i < 170; i++) top = Math.max(top, Math.abs(read(i)));
    this.top += (top - this.top) * (top > this.top ? 1 : 0.05);
    pen.beginPath();
    for (let i = 0; i < 170; i++) pen.lineTo(486 - i * 2.7, 528 - (read(i) / this.top) * 100);
    pen.stroke();
    pen.fillText("Rhythm", 32, 724);
    const now = rhythms(read), strongest = Math.max(6, ...now);
    now.forEach((value, i) => {
      this.bars[i] += (value / strongest - this.bars[i]) * 0.08;
      pen.fillStyle = this.bars[i] > 0.6 ? INK : ground;
      const height = 8 + this.bars[i] * 200;
      pen.fillRect(36 + i * 11.1, 985 - height, 8.5, height);
    });
    this.texture.needsUpdate = true;
  }
}

/** Dots that carry the measurements from the pocket to the big phone. */
export class Stream {
  constructor(count = 26) {
    this.count = count;
    this.arc = 0.45;       // how high the dots fly
    this.on = true;
    this.mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.035, 12, 8), new THREE.MeshBasicMaterial({ color: INK }), count);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.start = new THREE.Vector3();
    this.end = new THREE.Vector3();
    this.dummy = new THREE.Object3D();
  }

  update(phone, big, time) {
    this.mesh.visible = big.visible && this.on;
    if (!this.mesh.visible) return;
    phone.getWorldPosition(this.start);
    this.end.copy(big.position).add({ x: -0.62, y: 0.1, z: 0 });
    for (let i = 0; i < this.count; i++) {
      const t = (i / this.count + time * 0.15) % 1;
      this.dummy.position.lerpVectors(this.start, this.end, t);
      this.dummy.position.y += Math.sin(Math.PI * t) * this.arc;
      this.dummy.position.z += 0.25;
      this.dummy.scale.setScalar(0.35 + Math.sin(Math.PI * t) * 0.9);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/** Small figures that stand for real numbers of people. */
export class Crowd {
  constructor(most = 60) {
    const material = () => new THREE.MeshStandardMaterial({ roughness: 0.55, envMapIntensity: 0.4 });
    this.bodies = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.105, 0.3, 6, 18), material(), most);
    this.heads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.1, 20, 14), material(), most);
    this.group = new THREE.Group();
    for (const mesh of [this.bodies, this.heads]) {
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      this.group.add(mesh);
    }
    this.dummy = new THREE.Object3D();
    this.people = [];
    this.group.visible = false;
  }

  /** Each one has x, z and a colour. They drop in one after another. */
  show(people, time, size = 1) {
    Object.assign(this, { people, size, started: time });
    this.bodies.count = this.heads.count = people.length;
    people.forEach(({ color }, i) => { const paint = new THREE.Color(color); this.bodies.setColorAt(i, paint); this.heads.setColorAt(i, paint); });
    this.bodies.instanceColor.needsUpdate = this.heads.instanceColor.needsUpdate = true;
    this.group.visible = true;
  }

  update(time) {
    if (!this.group.visible) return;
    this.people.forEach(({ x, z }, i) => {
      const t = Math.min(1, Math.max(0, (time - this.started - 0.5 - i * 0.035) / 0.5));
      const fall = (1 - t) ** 2 * 3;
      const scale = t > 0 ? this.size : 0.0001;
      this.dummy.scale.setScalar(scale);
      this.dummy.position.set(x, 0.255 * this.size + fall, z);
      this.dummy.updateMatrix();
      this.bodies.setMatrixAt(i, this.dummy.matrix);
      this.dummy.position.y += 0.37 * this.size;
      this.dummy.updateMatrix();
      this.heads.setMatrixAt(i, this.dummy.matrix);
    });
    this.bodies.instanceMatrix.needsUpdate = this.heads.instanceMatrix.needsUpdate = true;
  }
}

/** Three bands that show the colour of each signal. */
export class Strips {
  constructor() {
    this.group = new THREE.Group();
    [["wlk", 1.48, 12], ["ups", 0.2, 1.48], ["dws", -9, 0.2]].forEach(([id, low, high]) => {
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(60, high - low), new THREE.MeshBasicMaterial({ color: ACTIVITIES.find((activity) => activity.id === id).ground }));
      strip.position.set(0, (high + low) / 2, -0.3);
      this.group.add(strip);
    });
    this.group.visible = false;
  }
}

/** One coloured cube for each vote. They fly to the middle, and the vote that lost is thrown out. */
export class Ballots {
  constructor() {
    this.group = new THREE.Group();
    this.cubes = [0, 1, 2].map(() => {
      const cube = new THREE.Mesh(new RoundedBoxGeometry(0.62, 0.62, 0.62, 4, 0.05), new THREE.MeshStandardMaterial({ roughness: 0.6, envMapIntensity: 0.3 }));
      cube.castShadow = cube.receiveShadow = true;
      this.group.add(cube);
      return cube;
    });
    this.group.visible = false;
  }

  play(colors, winner, startX, startY, x) {
    gsap.getById("ballots")?.kill();
    this.group.visible = true;
    const story = gsap.timeline({ id: "ballots", delay: 1.9 });
    this.cubes.forEach((cube, i) => {
      cube.material.color.set(colors[i]);
      cube.position.set(startX(i), startY, 0.1);
      cube.rotation.set(0, 0, 0);
      cube.scale.setScalar(0.001);
      const at = i * 0.32;
      story.to(cube.scale, { x: 1, y: 1, z: 1, duration: 0.25 }, at)
        .to(cube.position, { x, duration: 0.85, ease: "none" }, at)
        .to(cube.position, { y: startY + 0.7, duration: 0.4, ease: "power2.out" }, at)
        .to(cube.position, { y: 0.31 + i * 0.64, duration: 0.45, ease: "power2.in" }, at + 0.4);
    });
    const lost = colors.findIndex((color) => color !== winner);
    if (lost < 0) return;
    story.to(this.cubes[lost].position, { x: x - 0.74, z: 0.55, duration: 0.6, ease: "power2.out" }, 1.9)
      .to(this.cubes[lost].rotation, { y: 1.1, duration: 0.6 }, 1.9);
    this.cubes.forEach((cube, i) => { if (i > lost) story.to(cube.position, { y: 0.31 + (i - 1) * 0.64, duration: 0.4, ease: "power2.in" }, 2.05); });
  }
}

/** A flat arrow on the floor that turns around a spiral staircase. */
export function turningArrow(direction, color, radius = 1.72) {
  const group = new THREE.Group();
  const paint = new THREE.MeshBasicMaterial({ color });
  const length = Math.PI * 1.45;
  const arc = new THREE.Mesh(new THREE.RingGeometry(radius - 0.13, radius + 0.13, 64, 1, 0, length), paint);
  const tip = new THREE.Shape([new THREE.Vector2(-0.4, 0), new THREE.Vector2(0.4, 0), new THREE.Vector2(0, 0.62)]);
  const head = new THREE.Mesh(new THREE.ShapeGeometry(tip), paint);
  head.position.set(Math.cos(length) * radius, Math.sin(length) * radius, 0);
  head.rotation.z = length;
  const flat = new THREE.Group();
  flat.add(arc, head);
  flat.rotation.x = -Math.PI / 2;
  flat.scale.x = direction;
  paint.side = THREE.DoubleSide;
  group.add(flat);
  group.visible = false;
  group.userData.direction = direction;
  return group;
}

/** A thick arrow that stands beside a staircase. direction 1: up, -1: down. */
export function climbArrow(direction, color) {
  const shape = new THREE.Shape([[-0.13, -0.6], [0.13, -0.6], [0.13, 0.1], [0.38, 0.1], [0, 0.62], [-0.38, 0.1], [-0.13, 0.1]].map(([x, y]) => new THREE.Vector2(x, y)));
  const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.14, bevelSize: 0.02, bevelThickness: 0.02 }), new THREE.MeshStandardMaterial({ color, roughness: 0.5 }));
  mesh.rotation.z = direction > 0 ? 0 : Math.PI;
  mesh.castShadow = true;
  mesh.visible = false;
  mesh.userData.direction = direction;
  return mesh;
}

/** Three phones at different angles. The white arrow turns with the phone, and the dark arrow always points down. */
export class GravityPhones {
  constructor() {
    this.group = new THREE.Group();
    this.group.visible = false;
    const dark = new THREE.MeshStandardMaterial({ color: "#0d0a12", roughness: 0.5 }), white = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.5 });
    const arrow = (material, length) => {
      const shape = new THREE.Group();
      const line = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, length - 0.3, 20), material), head = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.34, 28), material);
      line.position.y = (length - 0.3) / 2;
      head.position.y = length - 0.16;
      line.castShadow = head.castShadow = true;
      shape.add(line, head);
      return shape;
    };
    this.phones = [-3, 0, 3].map((x) => {
      const phone = new THREE.Group();
      const body = new THREE.Mesh(new RoundedBoxGeometry(0.72, 1.4, 0.12, 5, 0.06), dark), screen = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 1.28), new THREE.MeshBasicMaterial({ color: "#ffc21a" }));
      body.castShadow = true;
      screen.position.z = 0.062;
      const up = arrow(white, 1.35);
      up.position.z = 0.16;
      phone.add(body, screen, up);
      phone.position.set(x, 1.45, 0);
      const down = arrow(dark, 1.35);
      down.rotation.z = Math.PI;
      down.position.set(x, 1.45, 0.3);
      this.group.add(phone, down);
      return phone;
    });
  }

  update(time) {
    if (!this.group.visible) return;
    this.phones.forEach((phone, i) => { phone.rotation.z = [0.45, -0.95, 2.2][i] + 0.35 * Math.sin(time * 0.9 + i * 2); });
  }
}
