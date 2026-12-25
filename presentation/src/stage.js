// The 3D stage and the person. The presentation and the live page of the phone app both use it.
import * as THREE from "three";
import gsap from "gsap";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { ACTIVITIES } from "./activities.js";
import { Boxes } from "./boxes.js";
import { Person, RISE, TREAD, stairOffset } from "./person.js";

// ---------- Stage ----------
export const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById("stage"), antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
export const scene = new THREE.Scene();
scene.background = new THREE.Color(ACTIVITIES[0].ground);
const room = new THREE.PMREMGenerator(renderer);
scene.environment = room.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.3;
export const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 80);
export const view = { x: 0, y: 1.6, z: 9, lookX: 0, lookY: 1.2, lookZ: 0 };

export const bounce = new THREE.HemisphereLight("#ffffff", ACTIVITIES[0].ground, 0.95);
const sun = new THREE.DirectionalLight("#ffffff", 1.75);
sun.position.set(-4.5, 7.5, 5);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 7, bottom: -6, far: 25 });
sun.shadow.normalBias = 0.02;
sun.shadow.radius = 5;
export const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.ShadowMaterial({ opacity: 0.24 }));
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(bounce, sun, floor);

export const boxes = new Boxes();
scene.add(boxes.mesh);

// ---------- People, stairs and chair ----------
const stairMaterial = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.6 });

export class Actor {
  constructor() {
    this.person = new Person();
    this.root = new THREE.Group();
    this.stairs = Array.from({ length: 13 }, () => {
      const stair = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), stairMaterial);
      stair.castShadow = stair.receiveShadow = true;
      return stair;
    });
    this.chair = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1, 0.52), stairMaterial);
    this.chair.castShadow = this.chair.receiveShadow = true;
    this.root.add(this.person.group, this.chair, ...this.stairs);
    this.weights = { wlk: 1, jog: 0, ups: 0, dws: 0, sit: 0, std: 0 };
    this.phase = Math.random();
    this.stepsPerSecond = 1.65;
    this.spiral = false;
    this.showStairs = true;
    this.activity = "wlk";
    scene.add(this.root);
  }

  become(id, stepsPerSecond, duration = 0.7) {
    this.activity = id;
    const goal = Object.fromEntries(ACTIVITIES.map((activity) => [activity.id, activity.id === id ? 1 : 0]));
    gsap.to(this.weights, { ...goal, duration, ease: "power2.inOut", overwrite: true });
    if (id !== "sit" && id !== "std") gsap.to(this, { stepsPerSecond, duration, overwrite: "auto" });
  }

  update(delta, time) {
    this.phase = (this.phase + (delta * this.stepsPerSecond) / 2) % 1;
    this.person.update(this.weights, this.phase, time);
    const { ups, dws, sit } = this.weights;
    const amount = Math.max(ups, dws);
    const id = dws > ups ? "dws" : "ups";
    const slope = (id === "ups" ? RISE : -RISE) / TREAD;
    this.lift = !this.showStairs ? 0 : amount * (this.spiral ? 1.25 : 0.85);      // room for the stairs below
    this.person.group.position.y = this.lift;
    const radius = 1.25;
    this.stairs.forEach((stair, i) => {
      const x = stairOffset(id, this.phase) + (i - 6) * TREAD;
      const top = this.lift + slope * x;
      const edge = Math.min(1, Math.max(0, (6 * TREAD - Math.abs(x)) / (1.3 * TREAD)));
      const size = this.showStairs ? amount * edge : 0;
      stair.visible = size > 0.01;
      if (this.spiral) {
        const angle = x / radius;
        const thick = 0.1;
        stair.position.set(Math.sin(angle) * radius, top - thick / 2, Math.cos(angle) * radius - radius);
        stair.rotation.y = angle;
        stair.scale.set(TREAD * 0.93 * size, thick * size, 0.85 * size);
      } else {
        const height = Math.max(0.02, top);
        stair.position.set(x, (height * size) / 2, 0);
        stair.rotation.y = 0;
        stair.scale.set(TREAD * 0.97, Math.max(0.001, height * size), 0.95 * size);
      }
    });
    this.chair.visible = sit > 0.01;
    this.chair.scale.y = Math.max(0.01, 0.4 * sit);
    this.chair.position.set(-0.05, 0.2 * sit, 0);
  }
}
