// A short acted comedy that shows what an activity alarm can do. It is a drawn scene, not a test of the model.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { INK } from "./activities.js";
import { Actor, scene } from "./stage.js";

const paint = (color, roughness = 0.6) => new THREE.MeshStandardMaterial({ color, roughness, envMapIntensity: 0.4 });
const ink = paint(INK, 0.5), white = paint("#ffffff"), wood = paint("#c98745", 0.8), rope = paint("#d9a441", 0.9), red = paint("#e3120b", 0.35);

function part(geometry, material, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
const box = (width, height, depth, ...rest) => part(new RoundedBoxGeometry(width, height, depth, 3, 0.02), ...rest);
const tube = (top, bottom, height, ...rest) => part(new THREE.CylinderGeometry(top, bottom, height, 32), ...rest);

function crate(size, x, y, z, turn) {
  const group = new THREE.Group();
  group.add(box(size * 0.94, size * 0.94, size * 0.94, wood));
  const edge = size * 0.12;
  for (const side of [-1, 1]) {
    group.add(box(size, edge, size, wood, 0, side * (size - edge) / 2, 0));
    const plank = box(edge, size * 1.2, 0.02, wood, 0, 0, side * size * 0.48);
    plank.rotation.z = Math.PI / 4;
    group.add(plank);
  }
  group.position.set(x, y + size / 2, z);
  group.rotation.y = turn;
  return group;
}

/** A dark suit, a hat, sunglasses, a tie and a moustache. Returns a function that swaps the hat for a party hat. */
function dressAsGangster({ person }, band) {
  for (const mesh of [person.torso, person.hips, ...person.legs.flatMap(Object.values), ...person.arms.flatMap(Object.values)]) mesh.material = ink;
  person.phone.visible = false;
  const hat = new THREE.Group(), glasses = box(0.03, 0.05, 0.2, ink, 0.112, 0.02, 0);
  hat.add(tube(0.23, 0.23, 0.022, ink, 0, 0.065, 0), tube(0.115, 0.14, 0.13, ink, 0, 0.135, 0), tube(0.143, 0.146, 0.04, paint(band), 0, 0.095, 0));
  const partyHat = new THREE.Group();
  partyHat.add(tube(0, 0.12, 0.32, paint(band), 0, 0.24, 0), part(new THREE.SphereGeometry(0.04, 16, 12), white, 0, 0.41, 0));
  person.head.add(hat, glasses, partyHat, box(0.03, 0.025, 0.13, ink, 0.122, -0.045, 0));
  person.torso.add(box(0.02, 0.3, 0.055, paint(band), 0.135, 0.06, 0));
  return (party) => { hat.visible = glasses.visible = !party; partyHat.visible = party; };
}

class Warehouse {
  constructor() {
    // The store room, with a spotlight on the prisoner.
    this.room = new THREE.Group();
    const light = new THREE.Group();
    light.add(tube(0.025, 0.025, 1.9, ink, 0, 0.95, 0), tube(0.24, 0.26, 0.04, ink, 0, 0.02, 0));
    const lamp = tube(0.09, 0.2, 0.26, ink, 0.08, 1.95, 0);
    lamp.rotation.z = 0.95;
    const beam = new THREE.Mesh(new THREE.ConeGeometry(0.75, 1.9, 48, 1, true), new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false }));
    beam.position.set(0.84, 1.42, 0);
    beam.rotation.z = 0.95;
    light.add(lamp, beam);
    light.position.set(-5.0, 0, -0.35);
    this.room.add(light, crate(0.8, -4.2, 0, -1.9, 0.2), crate(0.7, -3.3, 0, -2.0, -0.15), crate(0.6, -3.8, 0.8, -1.9, 0.5), box(0.14, 2.5, 1.8, white, -1.55, 1.25, -1.5));

    // The gang's table, with cards and tea.
    this.table = new THREE.Group();
    this.table.add(tube(0.52, 0.52, 0.05, white, 0, 0.66, 0), tube(0.05, 0.05, 0.64, ink, 0, 0.32, 0), tube(0.27, 0.3, 0.04, ink, 0, 0.02, 0));
    for (const [x, z, color] of [[-0.3, 0.12, red], [-0.18, 0.2, ink], [0.12, 0.25, red], [0.28, 0.05, ink]]) {
      const card = box(0.1, 0.008, 0.15, color, x, 0.692, z);
      card.rotation.y = x * 3;
      this.table.add(card);
    }
    this.table.add(tube(0.05, 0.04, 0.1, red, 0.05, 0.74, -0.1), tube(0.05, 0.04, 0.1, red, -0.25, 0.74, -0.18));
    this.table.position.set(0.72, 0, 0);

    // The alarm turns only when the activity changes.
    this.siren = new THREE.Group();
    this.beams = new THREE.Group();
    const glow = new THREE.MeshBasicMaterial({ color: "#e3120b", transparent: true, opacity: 0.4, side: THREE.DoubleSide, depthWrite: false });
    for (const side of [-1, 1]) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.7, 40, 1, true), glow);
      cone.rotation.z = side * Math.PI / 2;
      cone.position.x = side * 0.9;
      this.beams.add(cone);
    }
    this.siren.add(tube(0.19, 0.19, 0.07, ink, 0, 0.03, 0), part(new THREE.SphereGeometry(0.16, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), red, 0, 0.06, 0), this.beams);
    this.beams.position.y = 0.15;
    this.siren.position.set(-1.55, 2.5, -0.8);

    this.ropes = [0, 1, 2].map((i) => {
      const loop = part(new THREE.TorusGeometry(1, 0.1, 10, 48), rope);
      loop.rotation.x = Math.PI / 2;
      loop.userData.height = 0.7 + i * 0.1;
      return loop;
    });

    this.gang = ["#e3120b", "#ffc21a", "#2cb8f5"].map((band) => {
      const actor = new Actor();
      actor.party = dressAsGangster(actor, band);
      actor.root.visible = false;
      return actor;
    });

    // For the last picture: flowers for the patient, his grey beard, his glasses and his stick.
    this.flowers = new THREE.Group();
    this.flowers.add(tube(0.02, 0.02, 0.32, paint("#16834f"), 0, 0.1, 0));
    ["#ff6444", "#ffc21a", "#ffffff", "#9c74ff", "#ff6444"].forEach((color, i) => this.flowers.add(part(new THREE.SphereGeometry(0.07, 18, 12), paint(color), Math.cos(i * 1.6) * 0.075 * (i ? 1 : 0), 0.3 + (i % 2) * 0.04, Math.sin(i * 1.6) * 0.075 * (i ? 1 : 0))));
    this.gang[0].person.arms[0].lower.add(this.flowers);
    this.flowers.position.y = 0.17;
    this.flowers.rotation.z = 1.2;
    const grey = paint("#b9b4c2", 0.95);
    this.beard = new THREE.Group();
    this.beard.add(part(new THREE.SphereGeometry(0.085, 24, 16), grey, 0.06, -0.1, 0));
    for (const side of [-1, 1]) {
      const lens = part(new THREE.TorusGeometry(0.032, 0.008, 8, 24), ink, 0.12, 0.025, side * 0.045);
      lens.rotation.y = Math.PI / 2;
      this.beard.add(lens, part(new THREE.SphereGeometry(0.05, 18, 12), grey, -0.03, 0.02, side * 0.105));
    }
    this.stick = new THREE.Group();
    this.stick.add(tube(0.02, 0.02, 0.8, wood, 0, 0.4, 0), box(0.2, 0.04, 0.045, wood, -0.03, 0.8, 0));

    this.group = new THREE.Group();
    this.group.add(this.room, this.table, this.siren, ...this.ropes);
    scene.add(this.group);
    this.hide();
  }

  hide() {
    this.group.visible = this.stick.visible = this.beard.visible = this.flowers.visible = false;
    for (const { root } of this.gang) root.visible = false;
  }

  place(i, id, x, z, turn) {
    const actor = this.gang[i];
    actor.become(id, 2.8, 0.01);
    actor.person.raise = 0;
    actor.root.visible = true;
    actor.root.position.set(x, 0, z);
    actor.root.rotation.y = turn;
  }

  /** Two of them play cards, and the third one watches the game. Nobody watches the prisoner. */
  guard(prisonerX) {
    this.group.visible = this.room.visible = this.table.visible = true;
    this.siren.visible = true;
    this.beams.visible = false;
    this.gang.forEach((man) => man.party(false));
    this.place(0, "sit", -0.25, 0, 0);
    this.place(1, "sit", 1.7, 0, Math.PI);
    this.place(2, "std", 0.72, -0.85, -Math.PI / 2);
    for (const loop of this.ropes) {
      loop.visible = true;
      loop.position.set(prisonerX, loop.userData.height, 0);
      loop.scale.set(0.19, 0.31, 0.19);
      loop.rotation.set(Math.PI / 2, 0, 0.5);
    }
  }

  /** The same three men, now as the family of a patient. */
  care() {
    this.group.visible = this.stick.visible = this.flowers.visible = this.beard.visible = true;
    this.room.visible = this.table.visible = this.siren.visible = false;
    for (const loop of this.ropes) loop.visible = false;
    this.stick.position.set(0.44, 0, 0.24);       // in his hand while he sits
    this.gang.forEach((man) => man.party(true));
    [-0.7, 0.45, 1.6].forEach((x, i) => this.place(i, "std", x, i % 2 ? -0.45 : 0.1, -2.6));
  }

  update(delta, time) {
    if (!this.group.visible) return;
    this.beams.rotation.y = time * 5;
    for (const actor of this.gang) actor.update(delta, time);
  }
}

export const warehouse = new Warehouse();
