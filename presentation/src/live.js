// The live page of the phone app. The phone sends its state ten times a second, and this page draws it.
import * as THREE from "three";
import gsap from "gsap";
import "./style.css";
import { ACTIVITIES, NEUTRAL, indexOf } from "./activities.js";
import { WINDOW, inkColor, wake } from "./boxes.js";
import { BigPhone, Rings, Stream } from "./props.js";
import { RidingText } from "./ridingText.js";
import { beep } from "./sound.js";
import { Actor, bounce, boxes, camera, renderer, scene, view } from "./stage.js";

const byId = (id) => document.getElementById(id);
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const RATE = 50;
const OTHER = {
  waiting: { name: "Getting ready", line: "Put the phone in a front trouser pocket and move for a few seconds." },
  unsure: { name: "Not sure", line: "The three models do not agree yet." },
};

// ---------- The signal from the phone ----------
let samples = [];
let position = 0;          // the sample that is drawn now, a little behind the newest one
const read = (i) => samples[Math.floor(position) - i] ?? 0;

function addSamples(wave) {
  samples.push(...wave);
  const old = samples.length - 4 * WINDOW;
  if (old > 0) { samples = samples.slice(old); position = Math.max(0, position - old); }
}

function playSamples(delta) {
  const waiting = samples.length - 1 - position;
  if (waiting > 2 * RATE) position = samples.length - 10;                    // the page was asleep
  else position = Math.min(samples.length - 1, position + delta * RATE * (waiting > 15 ? 1.3 : 1));
}

// ---------- The stage ----------
const hero = new Actor();
hero.root.position.x = 1.15;
hero.root.scale.setScalar(1.2);
hero.become("std", 1.7, 0.01);
const rings = new Rings(scene.background);
const bigPhone = new BigPhone();
const stream = new Stream();
const riding = new RidingText();
rings.uniforms.amount.value = 0.5;
bigPhone.group.position.set(3.12, 1.95, 0.8);
bigPhone.group.scale.setScalar(1.18);
scene.add(rings.mesh, bigPhone.group, stream.mesh);
Object.assign(view, { x: -1.0, y: 2.0, z: 9.8, lookX: -0.35, lookY: 1.7, lookZ: 0 });
boxes.show(wake(read, inkColor, () => 0.6 - 1.75 * Math.max(hero.weights.ups, hero.weights.dws)), 0);

let shown = null, lastSure = null;
let look = { name: "Khatwa", ground: ACTIVITIES[0].ground };

function setGround(color) {
  const { r, g, b } = new THREE.Color(color);
  for (const item of [scene.background, bounce.groundColor]) gsap.to(item, { r, g, b, duration: 0.6, overwrite: true });
  document.body.style.setProperty("--ground", color);
}

function showActivity(id) {
  if (id === shown) return;
  // "Not sure" between two activities must not hide the change from sitting to something else.
  if (indexOf(id) >= 0) {
    if (guarding && lastSure === "sit" && id !== "sit") ring();
    lastSure = id;
  }
  shown = id;
  const activity = ACTIVITIES[indexOf(id)];
  look = activity ?? { ...OTHER[id], ground: NEUTRAL };
  hero.become(activity ? id : "std", id === "jog" ? 2.6 : 1.7);
  setGround(look.ground);
  byId("copy").innerHTML = `<div class="activity" data-ride>${look.name}</div><p>${look.line ?? ""}</p>`;
  riding.attach(byId("copy"));
}

// ---------- The alarm ----------
let guarding = false;

function ring() {
  const notes = [];
  for (let i = 0; i < 5; i++) notes.push(960, 640);
  beep(notes);
  gsap.fromTo("#guard", { rotation: -4 }, { rotation: 4, duration: 0.09, repeat: 21, yoyo: true, onComplete: () => gsap.set("#guard", { rotation: 0 }) });
}

byId("guard").onclick = () => {
  guarding = !guarding;
  byId("guard").setAttribute("aria-pressed", guarding);
  byId("guard").textContent = guarding ? "Alarm is on: rings when sitting ends" : "Ring when the person gets up";
  if (guarding) beep([660], 0.12, "sine");
};

// ---------- Goals and history ----------
const clock = (seconds) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;

function showGoals({ seconds, walkGoal, stairsGoal, longestStill }) {
  const goals = [["Walking", seconds.wlk + seconds.jog, walkGoal], ["Stairs", seconds.ups + seconds.dws, stairsGoal]];
  byId("goals").innerHTML = goals.map(([name, done, goal]) => `<div><p>${name} <b>${clock(done)}</b> of ${clock(goal)}${done >= goal ? ", done" : ""}</p>
    <div class="bar"><i style="width:${Math.min(100, (done / goal) * 100)}%"></i></div></div>`).join("") + `<p>Longest rest <b>${clock(longestStill)}</b></p>`;
}

let drawnTimeline = "";
function showHistory({ timeline, classes }) {
  if (timeline === drawnTimeline) return;
  drawnTimeline = timeline;
  const names = classes.split(",");
  byId("history").innerHTML = [...timeline].map((mark) => {
    const activity = ACTIVITIES[indexOf(names[mark])];
    return `<i style="background:${activity?.ground ?? NEUTRAL}" title="${activity?.name ?? "Not sure"}"></i>`;
  }).join("");
}

// ---------- Connection ----------
let source = null;
const problem = (text) => (byId("problem").textContent = text);

byId("connect").onsubmit = (event) => {
  event.preventDefault();
  source?.close();
  problem("Connecting");
  source = new EventSource(`live?code=${encodeURIComponent(byId("code").value)}`);
  source.onmessage = ({ data }) => {
    const state = JSON.parse(data);
    problem("");
    byId("connect").hidden = true;
    for (const id of ["copy", "goals", "history", "guard"]) byId(id).hidden = false;
    bigPhone.group.visible = true;
    addSamples(state.wave);
    showActivity(state.activity);
    showGoals(state);
    showHistory(state);
  };
  source.onerror = () => {
    if (source.readyState !== EventSource.CLOSED) return problem("The connection stopped. Trying again.");
    byId("connect").hidden = false;
    problem("Could not connect. Check the code, and check that the session is running on the phone.");
  };
};

// ---------- Drawing ----------
function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.fov = 2 * THREE.MathUtils.radToDeg(Math.atan(Math.tan(THREE.MathUtils.degToRad(16)) * Math.max(1, 1.7 / camera.aspect)));
  camera.updateProjectionMatrix();
}
addEventListener("resize", resize);
resize();

let time = 0, last = performance.now();
renderer.setAnimationLoop((now) => {
  const delta = Math.min(0.1, Math.max(0, (now - last) / 1000));
  last = now;
  time += delta;
  playSamples(delta);
  hero.update(delta, time);
  boxes.update(time);
  bigPhone.update(read, look, time);
  stream.update(hero.person.phone, bigPhone.group, time);
  riding.update(read, hero.weights, time, calm);
  camera.position.set(view.x + (calm ? 0 : Math.sin(time * 0.25) * 0.18), view.y, view.z);
  camera.lookAt(view.lookX, view.lookY, view.lookZ);
  camera.updateMatrixWorld();
  rings.update(read, hero.person.phone, camera);
  renderer.render(scene, camera);
});
