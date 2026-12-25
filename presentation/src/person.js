// A simple 3D person. The feet follow a path and two-bone geometry finds the knees and elbows.
// The person is an illustration. The signals shown beside it are real recordings.
import * as THREE from "three";
import { ACTIVITIES } from "./activities.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

const THIGH = 0.44, SHIN = 0.43, UPPER_ARM = 0.29, FOREARM = 0.27, ANKLE = 0.085;
export const TREAD = 0.29, RISE = 0.17;

// stride: ground covered by two steps, rise: height gained by two steps, stance: share of time a foot is down.
const MOVES = {
  wlk: { stride: 1.22, rise: 0, stance: 0.62, reach: 0.33, lift: 0.1, kick: 0.05, hip: 0.85, bounce: 0.02, lean: 0.05, swing: 0.5, elbow: 0.35, rate: 1.65 },
  jog: { stride: 2.05, rise: 0, stance: 0.36, reach: 0.27, lift: 0.16, kick: 0.34, hip: 0.83, bounce: 0.045, lean: 0.17, swing: 0.85, elbow: 1.6, rate: 2.6 },
  ups: { stride: 2 * TREAD, rise: 2 * RISE, stance: 0.62, reach: 0.24, lift: 0.17, kick: 0.05, hip: 0.86, bounce: 0.015, lean: 0.16, swing: 0.4, elbow: 0.5, rate: 1.65 },
  dws: { stride: 2 * TREAD, rise: -2 * RISE, stance: 0.62, reach: 0.2, lift: 0.1, kick: 0.03, hip: 0.82, bounce: 0.02, lean: -0.02, swing: 0.32, elbow: 0.45, rate: 1.7 },
};

const smooth = (t) => t * t * (3 - 2 * t);
const wrap = (t) => t - Math.floor(t);

function walkingFoot(move, phase) {
  const travel = move.stride * move.stance;
  const slope = move.rise / move.stride;
  if (phase < move.stance) {
    const done = phase / move.stance;
    const x = move.reach - travel * done;
    const heel = smooth(Math.max(0, (done - 0.6) / 0.4));
    return { x: x + 0.05 * heel, y: slope * (move.reach - travel * done) + 0.08 * heel, pitch: -0.75 * heel + 0.22 * Math.max(0, 1 - done * 7) * (move.rise ? 0 : 1) };
  }
  const done = (phase - move.stance) / (1 - move.stance);
  const x = move.reach - travel + travel * smooth(done);
  const lift = move.lift * Math.sin(Math.PI * done) + move.kick * Math.sin(Math.PI * Math.min(1, done * 1.35)) ** 2;
  const heel = 1 - smooth(Math.min(1, done * 1.5));
  return { x: x + 0.05 * heel, y: slope * x + lift + 0.08 * heel, pitch: -0.75 * heel - move.kick * 2.2 * Math.sin(Math.PI * done) + 0.22 * smooth(Math.max(0, done * 3 - 2)) * (move.rise ? 0 : 1) };
}

function targets(id, phase, time) {
  if (id === "sit") {
    return { hip: 0.42, lean: -0.06, feet: [{ x: 0.42, y: 0, pitch: 0 }, { x: 0.36, y: 0, pitch: 0 }], arms: [0.62, 0.62], elbows: [1.0, 1.0], twist: 0 };
  }
  if (id === "std") {
    const sway = Math.sin(time * 0.9) * 0.012;
    return { hip: 0.862, lean: sway, feet: [{ x: 0.03, y: 0, pitch: 0 }, { x: -0.03, y: 0, pitch: 0 }], arms: [0.04, 0.04], elbows: [0.14, 0.14], twist: 0 };
  }
  const move = MOVES[id];
  const feet = [walkingFoot(move, phase), walkingFoot(move, wrap(phase + 0.5))];
  const bounceAt = id === "jog" ? move.stance / 2 : 0;
  const swing = Math.cos(2 * Math.PI * (phase - 0.05));
  return {
    hip: move.hip - move.bounce * Math.cos(4 * Math.PI * (phase - bounceAt)),
    lean: move.lean, feet,
    arms: [-move.swing * swing, move.swing * swing],
    elbows: [move.elbow + 0.25 * swing, move.elbow - 0.25 * swing],
    twist: 0.12 * move.swing * swing,
  };
}

/** Mix the positions of several activities so the person changes smoothly from one to the next. */
function mixTargets(weights, phase, time) {
  const result = { hip: 0, lean: 0, twist: 0, feet: [{ x: 0, y: 0, pitch: 0 }, { x: 0, y: 0, pitch: 0 }], arms: [0, 0], elbows: [0, 0] };
  for (const { id } of ACTIVITIES) {
    const weight = weights[id];
    if (weight < 0.001) continue;
    const one = targets(id, phase, time);
    for (const key of ["hip", "lean", "twist"]) result[key] += weight * one[key];
    for (const side of [0, 1]) {
      for (const key of ["x", "y", "pitch"]) result.feet[side][key] += weight * one.feet[side][key];
      result.arms[side] += weight * one.arms[side];
      result.elbows[side] += weight * one.elbows[side];
    }
  }
  return result;
}

const UP = new THREE.Vector3(0, 1, 0);

function limb(length, radius, material) {
  const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(radius, length, 8, 24), material);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

function between(mesh, from, to) {
  mesh.position.addVectors(from, to).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(UP, to.clone().sub(from).normalize());
}

/** Knee position for a hip and an ankle at the same side. */
function findKnee(hip, ankle) {
  const line = ankle.clone().sub(hip);
  const longest = (THIGH + SHIN) * 0.998;
  if (line.length() > longest) ankle.copy(hip).add(line.setLength(longest));
  const distance = line.length();
  const along = (THIGH ** 2 - SHIN ** 2 + distance ** 2) / (2 * distance);
  const out = Math.sqrt(Math.max(0, THIGH ** 2 - along ** 2));
  const forward = new THREE.Vector3(-line.y, line.x, 0).normalize();
  return hip.clone().addScaledVector(line.normalize(), along).addScaledVector(forward, out);
}

export class Person {
  constructor() {
    this.group = new THREE.Group();
    this.raise = 0;        // 1: both hands up
    const skin = new THREE.MeshPhysicalMaterial({ color: "#f4f4f6", roughness: 0.5, clearcoat: 0.3, clearcoatRoughness: 0.35 });
    this.head = new THREE.Mesh(new THREE.SphereGeometry(0.125, 40, 28), skin);
    this.head.castShadow = true;
    this.torso = limb(0.34, 0.135, skin);
    this.torso.scale.z = 1.22;
    this.hips = limb(0.1, 0.105, skin);
    this.legs = [0, 1].map(() => ({ thigh: limb(THIGH, 0.082, skin), shin: limb(SHIN, 0.06, skin), foot: limb(0.15, 0.05, skin) }));
    this.arms = [0, 1].map(() => ({ upper: limb(UPPER_ARM, 0.052, skin), lower: limb(FOREARM, 0.045, skin) }));
    this.group.add(this.head, this.torso, this.hips);
    for (const leg of this.legs) this.group.add(leg.thigh, leg.shin, leg.foot);
    for (const arm of this.arms) this.group.add(arm.upper, arm.lower);

    this.phone = new THREE.Group();
    const body = new THREE.Mesh(new RoundedBoxGeometry(0.19, 0.098, 0.02, 5, 0.01), new THREE.MeshStandardMaterial({ color: "#0d0a12", roughness: 0.3 }));
    this.screen = new THREE.Mesh(new THREE.CircleGeometry(0.013, 24), new THREE.MeshBasicMaterial({ color: "#ffffff" }));
    this.screen.position.set(-0.025, 0.068, 0.0106);
    body.rotation.z = Math.PI / 2;
    this.phone.add(body, this.screen);
    this.group.add(this.phone);
  }

  update(weights, phase, time) {
    const pose = mixTargets(weights, phase, time);
    for (const side of [0, 1]) {
      pose.arms[side] += (2.5 + 0.2 * Math.sin(time * 14 + side * 2) - pose.arms[side]) * this.raise;
      pose.elbows[side] += (0.35 - pose.elbows[side]) * this.raise;
    }
    const hip = new THREE.Vector3(0, pose.hip + ANKLE, 0);
    const shoulders = hip.clone().add(new THREE.Vector3(Math.sin(pose.lean), Math.cos(pose.lean), 0).multiplyScalar(0.53));
    this.hips.position.copy(hip);
    this.hips.rotation.set(Math.PI / 2, 0, 0);
    this.torso.position.lerpVectors(hip, shoulders, 0.56);
    this.torso.rotation.set(0, pose.twist, -pose.lean);
    this.head.position.copy(shoulders).add(new THREE.Vector3(Math.sin(pose.lean) * 0.2 + 0.015, 0.215, 0));

    this.legs.forEach((leg, side) => {
      const z = side ? -0.095 : 0.095;      // side 0 is nearer the camera and carries the phone
      const top = new THREE.Vector3(0, hip.y, z);
      const foot = pose.feet[side];
      const ankle = new THREE.Vector3(foot.x, foot.y + ANKLE, z);
      const knee = findKnee(top, ankle);
      between(leg.thigh, top, knee);
      between(leg.shin, knee, ankle);
      const toe = ankle.clone().add(new THREE.Vector3(Math.cos(foot.pitch) * 0.15, Math.sin(foot.pitch) * 0.15 - 0.032, 0));
      const heel = ankle.clone().add(new THREE.Vector3(-0.02, -0.032, 0));
      between(leg.foot, heel, toe);
      if (side === 0) {
        this.phone.position.lerpVectors(top, knee, 0.36).add(new THREE.Vector3(0, 0, 0.09));
        this.phone.quaternion.copy(leg.thigh.quaternion);
      }
    });

    this.arms.forEach((arm, side) => {
      const sign = side ? -1 : 1;
      const top = shoulders.clone().add(new THREE.Vector3(-sign * pose.twist * 0.2, -0.045, sign * 0.215));
      const elbow = top.clone().add(new THREE.Vector3(Math.sin(pose.arms[side]) * UPPER_ARM, -Math.cos(pose.arms[side]) * UPPER_ARM, sign * 0.035));
      const bend = pose.arms[side] + pose.elbows[side];
      const hand = elbow.clone().add(new THREE.Vector3(Math.sin(bend) * FOREARM, -Math.cos(bend) * FOREARM, -sign * 0.015));
      between(arm.upper, top, elbow);
      between(arm.lower, elbow, hand);
    });
  }
}

/** Where the centre of a stair is, seen from the person. Both feet always land on a stair. */
export function stairOffset(id, phase) {
  const move = MOVES[id];
  return move.reach + 0.05 - move.stride * phase;
}
