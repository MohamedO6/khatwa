import * as THREE from "three";
import gsap from "gsap";
import { SplitText } from "gsap/SplitText";
import "./style.css";
import { ACTIVITIES, NEUTRAL, indexOf } from "./activities.js";
import { BACKUP } from "./backup.js";
import { WINDOW, colorOf, featureGrid, inkColor, nothing, threeWakes, votes, wake, wall, boxText, columns, columnX, COLUMN, ROW, laneWakes } from "./boxes.js";
import { RidingText } from "./ridingText.js";
import { InsidePhone } from "./insidePhone.js";
import { Glass } from "./glass.js";
import { Actor, bounce, boxes, camera, floor, renderer, scene, view } from "./stage.js";
import { BigPhone, Ballots, Crowd, LIGHT, Lanes, Rings, Stream, Strips, climbArrow, turningArrow } from "./props.js";
import { beep, toggleSound } from "./sound.js";
import { warehouse } from "./warehouse.js";
import { STORY } from "./story.js";
import recordings from "./data/recordings.json";
import walls from "./data/walls.json";
import example from "./data/example.json";

const byId = (id) => document.getElementById(id);
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const RATE = 50, STEP = 64;

const hero = new Actor();
const twin = new Actor();
twin.root.visible = false;

const glass = new Glass(3.4, 3.6);
glass.mesh.position.y = 1.85;
glass.mesh.rotation.y = Math.PI / 2;
glass.mesh.visible = false;
const inside = new InsidePhone();
scene.add(glass.mesh, inside.points);
const rings = new Rings(scene.background);
const lanes = new Lanes();
const bigPhone = new BigPhone();
const stream = new Stream();
const crowd = new Crowd();
const arrows = [turningArrow(1, "#0d0a12"), turningArrow(-1, "#ffffff")];
const climbs = [climbArrow(1, "#0d0a12"), climbArrow(-1, "#ffffff")];
const strips = new Strips();
const ballots = new Ballots();
hero.person.head.add(warehouse.beard);
hero.person.group.add(warehouse.stick);
scene.add(strips.group, ballots.group);
scene.add(rings.mesh, lanes.group, bigPhone.group, stream.mesh, crowd.group, ...arrows, ...climbs);
const cast = ACTIVITIES.map(({ id }) => {       // six more people, one for each activity
  const actor = new Actor();
  actor.become(id, 1.7, 0.01);
  actor.root.visible = false;
  return actor;
});
const dive = { amount: 0 };      // 0: normal camera, 1: the camera is at the phone in the pocket

// ---------- Signals ----------
const findAll = (person, activity) => recordings.filter((item) => item.person === person && item.activity === activity);
// The second climb of P05 has the clearer rhythm, so it is the example.
const find = (person, activity) => findAll(person, activity)[person === "P05" && activity === "ups" ? 1 : 0];

/** Plays one recording. read(i) gives the sample that was recorded i samples ago. */
class Player {
  constructor(recording, position = WINDOW) { this.load(recording, position); }
  load(recording, position = WINDOW) { this.recording = recording; this.position = position; }
  advance(delta) {
    this.position += delta * RATE;
    if (this.position >= this.recording.signal.length) this.position = WINDOW;
  }
  read(i) { return this.recording.signal[Math.max(0, Math.floor(this.position) - i)] ?? 0; }
}

const player = new Player(find("P05", "wlk"));
const three = ["wlk", "ups", "dws"].map((id) => ({ id, player: new Player(find("P05", id)) }));

const lanePlayers = ACTIVITIES.map(({ id }) => new Player(find("P05", id)));
const laneWake = laneWakes(lanePlayers.map((item) => (i) => item.read(i)), Lanes.x, Lanes.WIDTH);

// ---------- Words that follow 3D points ----------
let anchors = [];
function setLabels(items, delay = 0.7) {
  const holder = byId("labels");
  holder.replaceChildren();
  anchors = items.map(({ html, x, y, z = 0, className = "" }) => {
    const element = document.createElement("span");
    element.innerHTML = html;
    element.className = className;
    holder.append(element);
    return { element, point: new THREE.Vector3(x, y, z) };
  });
  gsap.fromTo(holder.children, { opacity: 0 }, { opacity: 1, duration: 0.4, delay, stagger: 0.05 });
}

function placeLabels() {
  for (const { element, point } of anchors) {
    const p = point.clone().project(camera);
    element.style.transform = `translate(-50%, 0) translate(${((p.x + 1) / 2) * innerWidth}px, ${((1 - p.y) / 2) * innerHeight}px)`;
  }
}

// ---------- Moving between looks ----------
function setGround(color) {
  const target = new THREE.Color(color);
  for (const item of [scene.background, bounce.groundColor]) gsap.to(item, { r: target.r, g: target.g, b: target.b, duration: 0.6, overwrite: true });
  document.body.style.setProperty("--ground", color);
  gsap.to(rings.uniforms.amount, { value: color === "#ffffff" ? 0 : 0.5, duration: 0.6, overwrite: true });
}

function moveCamera(x, y, z, lookX, lookY, lookZ = 0, duration = 1.5) {
  gsap.to(view, { x, y, z, lookX, lookY, lookZ, duration, ease: "power3.inOut", overwrite: true });
}

function placeHero(x, z, { scale = 1, turn = 0, visible = true, spiral = false } = {}) {
  hero.spiral = spiral;
  hero.root.visible = visible || hero.root.scale.x > 0.05;
  gsap.to(hero.root.position, { x, y: 0, z, duration: 1.2, ease: "power3.inOut", overwrite: true });
  gsap.to(hero.root.rotation, { y: turn, duration: 1.2, overwrite: true });
  const size = visible ? scale : 0.001;
  gsap.to(hero.root.scale, { x: size, y: size, z: size, duration: 0.9, ease: "power3.inOut", overwrite: true, onComplete: () => (hero.root.visible = visible) });
}

function hideMirror() {
  glass.mesh.visible = twin.root.visible = false;
  gsap.killTweensOf(twin.root.position);
}

/** Put one of the six extra people on the stage. */
function placeCast(i, id, x, y, z, { scale = 1, turn = 0, spiral = false, stairs = true, mirror = false } = {}) {
  const { root } = cast[i];
  cast[i].showStairs = stairs;
  cast[i].spiral = spiral;
  cast[i].become(id, find("P05", id).stepsPerSecond || 1.7, 0.01);
  root.visible = true;
  root.position.set(x, y, z);
  root.rotation.y = turn;
  gsap.fromTo(root.scale, { x: 0.001, y: 0.001, z: 0.001 }, { x: mirror ? -scale : scale, y: scale, z: scale, duration: 0.7, delay: 0.25 + i * 0.09, ease: "back.out(1.5)", overwrite: true });
}

function clearProps() {
  warehouse.hide();
  stream.arc = 0.45;
  stream.on = true;
  floor.visible = true;
  hero.person.raise = 0;
  for (const { root } of cast) root.visible = false;
  for (const arrow of [...arrows, ...climbs]) arrow.visible = false;
  strips.group.visible = ballots.group.visible = lanes.group.visible = bigPhone.group.visible = crowd.group.visible = false;
}

function setLight(shape) { rings.uniforms.shape.value = shape; }

function showBigPhone(x, y) {
  bigPhone.group.visible = true;
  bigPhone.group.position.set(x, y, 0.8);      // in front of the stairs
  gsap.fromTo(bigPhone.group.scale, { x: 0.01, y: 0.01, z: 0.01 }, { x: 1.18, y: 1.18, z: 1.18, duration: 0.9, delay: 0.3, ease: "back.out(1.4)", overwrite: true });
}

const riding = new RidingText();
const shake = { size: 0 };
let seconds = 0;
let current = { part: 0, step: 0 };
let cycle = null;        // the timer that changes the activity by itself

function stopCycle() { clearInterval(cycle); cycle = null; }

function setActivity(id, { recording = find("P05", id), shown = id, color = true } = {}) {
  player.load(recording);
  hero.become(shown, ["wlk", "jog", "ups", "dws"].includes(shown) && shown === id ? recording.stepsPerSecond : 1.7);
  if (color) setGround(ACTIVITIES[indexOf(shown)].ground);
  markActivity(id);
}

function markActivity(id) {
  for (const button of byId("activities").children) button.setAttribute("aria-pressed", button.dataset.id === id);
}

function startCycle(change, every = 3600) {
  stopCycle();
  let place = 0;
  cycle = setInterval(() => { place = (place + 1) % ACTIVITIES.length; change(ACTIVITIES[place].id); }, every);
}

const liveWake = wake((i) => player.read(i), inkColor, () => 0.6 - 1.75 * Math.max(hero.weights.ups, hero.weights.dws));
const peak = (recording) => (Math.max(...recording.signal) / 100).toFixed(1);

function describe(id) {
  const recording = find("P05", id);
  const activity = ACTIVITIES[indexOf(id)];
  
  const still = id === "sit" || id === "std";
  const line = still ? "Almost flat. The angle of the thigh tells sitting from standing." : `Main rhythm: ${recording.stepsPerSecond.toFixed(1)} times per second. Highest peak: ${peak(recording)} g.`;
  byId("copy").innerHTML = `<div class="activity" data-ride>${activity.name}</div><p>${line}</p>`;
  riding.attach(byId("copy"));
}

function showWall(name, turns, options) {
  const layout = wall(walls[name], Lanes.x, turns);
  lanes.show(-0.12);
  boxes.show(layout, seconds, options);
  setLabels(layout.summary.map((group, i) => ({ html: `${ACTIVITIES[i].short}<b>${Math.round(group.correct * 100)}%</b>`, x: group.x, y: -0.02, z: 0.3, className: "wall" })), 1.2);
}

function showThree(names) {
  floor.visible = false;      // the three rows float, so they have no shadow
  placeHero(0, 0, { visible: false });
  moveCamera(-0.25, 1.75, 10.6, -0.25, 1.62);
  boxes.show(threeWakes(three.map(({ player }) => ({ read: (i) => player.read(i), color: inkColor }))), seconds);
  setLabels(names.map((name, row) => ({ html: name, x: -4.3, y: ROW.base(row) + 0.72, className: "name" })));
}

/** Look at one lane first, then pull back to all six. */
function lookAtLane(i) {
  gsap.timeline({ id: "lane" }).add(() => moveCamera(Lanes.x(i) + 0.2, 1.5, 5.4, Lanes.x(i) + 0.75, 1.5, 0, 1.4), 0.3)
    .add(() => moveCamera(0, 1.9, 10.6, 0, 1.55, 0, 1.6), 4.6);
}

const VIEWS = {
  person() {
    // The first lane is the hero, so the camera can later enter the phone in this pocket.
    placeHero(Lanes.x(0), 0, { turn: -0.75 });
    setActivity("wlk");
    lanes.show(-2.4);
    const turns = { jog: -0.75, ups: 1.15, dws: -1.15, sit: -0.8, std: -0.9 };
    ACTIVITIES.forEach(({ id }, i) => { if (i) placeCast(i, id, Lanes.x(i), 0, 0, { scale: turns[id] === 1.15 || turns[id] === -1.15 ? 0.82 : 1, turn: turns[id] }); });
    moveCamera(0, 2.1, 10.6, 0, 1.62);
    boxes.show(laneWake, seconds);
  },
  explore() {
    placeHero(1.15, 0, { scale: 1.2 });
    moveCamera(-1.0, 2.0, 9.8, -0.35, 1.7);
    showBigPhone(3.12, 1.95);
    if (boxes.layout !== liveWake) boxes.show(liveWake, seconds);
    const show = (id) => { setActivity(id); describe(id); };
    show("wlk");
    startCycle(show, 4500);
    byId("activities").hidden = false;
  },
  guess() {
    setGround(ACTIVITIES[indexOf("std")].ground);
    showThree(["A", "B", "C"]);
  },
  three() {
    setGround(ACTIVITIES[indexOf("dws")].ground);
    strips.group.visible = true;
    showThree(three.map(({ id }) => ACTIVITIES[indexOf(id)].name));
    three.forEach(({ id }, row) => placeCast(row, id, 3.9, ROW.base(row) + 0.02, 0.1, { scale: 0.6, stairs: false }));
  },
  walking() {
    placeHero(0, 0, { visible: false });
    // The public dataset: 18 people to learn from and 6 people kept for the test.
    crowd.show(Array.from({ length: 24 }, (_, i) => ({ x: 1.35 + (i % 6) * 0.45, z: -1.5 + Math.floor(i / 6) * 0.75, color: i < 18 ? "#ffffff" : "#0d0a12", wave: i < 18 ? 0 : 1 })), seconds, 1.15);
    setLabels([{ html: "18 people to learn from", x: 2.5, y: 1.4, z: -1.5, className: "big" }, { html: "6 new people to test it", x: 2.4, y: -0.1, z: 1.0, className: "big" }], 1.5);
    moveCamera(-0.6, 1.75, 9.6, -0.55, 1.5);
    setActivity("wlk");
    boxes.show(boxText("0.89", { x: -2.0, y: 0.05, height: 2 }), seconds, { duration: 1, spread: 0.8 });
  },
  frozen() {
    setGround(NEUTRAL);
    placeHero(0, 0, { visible: false });
    moveCamera(0, 1.9, 10.6, 0, 1.55);
    showWall("frozen", 0, { duration: 1.2, spread: 1.0 });
    lookAtLane(0);
  },
  features() {
    setGround(ACTIVITIES[indexOf("std")].ground);
    setLight(LIGHT.rise);
    placeHero(0, 0, { visible: false });
    player.load(find("P03", "ups"));
    const layout = featureGrid(example.features);
    moveCamera(-1.1, 2.1, 10.2, 0, 1.6);
    // First the signal, then the same boxes become the numbers.
    boxes.show(wake((i) => player.read(i), inkColor, () => 3.9), seconds, { duration: 0.6, spread: 0.4 });
    gsap.timeline({ id: "cubes" }).add(() => boxes.show(layout, seconds, { duration: 0.9, spread: 1.5 }), 1.5);
    setLabels(layout.summary.map(({ x, text }) => ({ html: text, x, y: 0.02, z: 0.3, className: "wall" })), 2.4);
  },
  votes() {
    const choices = ["svm", "trees", "logistic"].map((model) => indexOf(example.votes[model]));
    placeHero(2.95, 0);
    hero.become("ups", 1.6);
    moveCamera(-0.6, 2.3, 10.6, -0.3, 1.6);
    choices.forEach((choice, i) => placeCast(i, ACTIVITIES[choice].id, -3.75 + i * 1.45, 1.38, 0, { scale: 0.62, stairs: false }));
    boxes.show(votes(choices), seconds, { duration: 1.1, spread: 0.7 });
    setGround(ACTIVITIES[indexOf("wlk")].ground);
    setLight(LIGHT.rise);
    const paint = choices.map((choice) => ACTIVITIES[choice].ground);
    ballots.play(paint, ACTIVITIES[indexOf(example.votes.vote)].ground, (i) => -3.75 + i * 1.45, 1.6, 0.75);
    const names = ["SVM", "Extra trees", "Logistic"];
    setLabels([...names.map((name, i) => ({ html: `${name}<b>${ACTIVITIES[choices[i]].short}</b>`, x: -3.75 + i * 1.45, y: -0.02, z: 0.4, className: "wall" })),
      { html: `The vote<b>${ACTIVITIES[indexOf(example.votes.vote)].short}, correct</b>`, x: 2.75, y: -0.02, z: 0.5, className: "wall" }], 1.6);
  },
  stairs() {
    setGround(ACTIVITIES[indexOf("ups")].ground);
    boxes.show(nothing(), seconds, { duration: 0.6 });
    placeHero(-2.2, 0.6, { spiral: true, scale: 0.92 });
    hero.become("ups", 1.6);
    placeCast(3, "dws", 2.2, 0, 0.6, { spiral: true, scale: 0.92, mirror: true });      // the same staircase, walked the other way
    arrows.forEach((arrow, i) => { arrow.visible = true; arrow.position.set(i ? 2.2 : -2.2, 0.01, 0.6 - 1.25 * 0.92); });
    climbs.forEach((arrow, i) => { arrow.visible = true; arrow.position.set(i ? 4.25 : -4.25, 1.5, 0.6); });
    setLight(LIGHT.mirror);
    moveCamera(-0.3, 5.2, 11.2, 0, 1.55);
    setLabels([{ html: "Going up<b>turns one way</b>", x: -2.2, y: 0.02, z: 1.75 }, { html: "Going down<b>turns the other</b>", x: 2.2, y: 0.02, z: 1.75 }]);
  },
  inside() {
    lanes.show(-2.4);
    for (const { root } of cast.slice(1)) root.visible = true;
    const arrive = () => {
      hero.root.visible = false;
      rings.mesh.visible = lanes.group.visible = false;
      for (const { root } of cast) root.visible = false;
      boxes.mesh.visible = false;
      inside.open(seconds);
      gsap.killTweensOf(view);
      Object.assign(view, { x: -7, y: InsidePhone.HEIGHT + 0.4, z: 5.2, lookX: 1, lookY: InsidePhone.HEIGHT, lookZ: 0 });
      dive.amount = 0;
      setGround("#ffffff");
      gsap.getTweensOf(scene.background).forEach((tween) => tween.progress(1));
      moveCamera(-1.6, InsidePhone.HEIGHT + 1.3, 15, 0, InsidePhone.HEIGHT + 0.75, 0, 3.4);
      setLabels(["Acceleration", "Rotation", "Gravity"].map((name, i) => ({ html: name, x: -6.0, y: InsidePhone.HEIGHT + 1.35 - i * 1.8, className: `sensor sensor-${i}` })), 2.2);
    };
    gsap.timeline({ id: "dive" })
      .to(dive, { amount: 1, duration: 1.5, ease: "power3.in" })
      .to("#flash", { clipPath: "circle(120% at 50% 50%)", duration: 0.3, ease: "power2.in" }, "-=0.3")
      .add(arrive)
      .to("#flash", { opacity: 0, duration: 0.7 })
      .set("#flash", { clipPath: "circle(0% at 50% 50%)", opacity: 1 });
  },
  mirror({ left, right, breaks, heals }) {
    setLight(LIGHT.mirror);
    setGround(ACTIVITIES[indexOf("ups")].ground);
    boxes.show(nothing(), seconds, { duration: 0.6 });
    placeHero(-2.0, 0.6, { spiral: true });
    hero.become("ups", 1.6);
    moveCamera(0, 2.6, 12.4, 0, 1.95);
    glass.mesh.visible = twin.root.visible = true;
    glass.reset();
    twin.spiral = true;
    twin.become("ups", 1.6, 0.01);
    setLabels([{ html: left, x: -4.35, y: 2.0, z: 0.6, className: "big" }, { html: right, x: 4.35, y: 2.0, z: 0.6, className: "big" }]);
    if (breaks) breakGlass();
    if (heals) healGlass();
  },
  before() {
    setGround(NEUTRAL);
    placeHero(0, 0, { visible: false });
    moveCamera(0, 1.9, 10.6, 0, 1.55);
    showWall("before", 0, { duration: 1.2, spread: 1.0 });
  },
  after() {
    setGround(NEUTRAL);
    placeHero(0, 0, { visible: false });
    moveCamera(0, 1.9, 10.6, 0, 1.55);
    showWall("after", 1, { duration: 0.8, spread: 2.8 });
    gsap.timeline({ id: "lane" }).add(() => moveCamera(0, 1.8, 10.2, 0, 1.58, 0, 1.6), 3.6);
  },
  climb() {
    const scores = [0.65, 0.87, 0.91, 0.92];        // report: average over the four people
    const top = (i) => scores[i] * COLUMN.tall;
    setGround(ACTIVITIES[indexOf("wlk")].ground);
    setLight(LIGHT.rise);
    placeHero(columnX(0, 4), 0, { scale: 0.78 });
    hero.become("std", 1.8);
    moveCamera(-0.4, 2.5, 12.2, 0, 1.9);
    boxes.show(columns(scores), seconds, { duration: 0.9, spread: 1 });
    setLabels(scores.map((score, i) => ({ html: `${["Public data only", "1 person added", "2 people added", "3 people added"][i]}<b>${score.toFixed(2)}</b>`, x: columnX(i, 4), y: 0.8, z: 0.5, className: "on-bar" })), 1.5);
    gsap.killTweensOf(hero.root.position);
    const story = gsap.timeline({ id: "climb" }).to(hero.root.position, { x: columnX(0, 4), y: top(0), z: 0, duration: 1.4, ease: "power3.inOut" }).to({}, { duration: 0.7 });
    for (let i = 1; i < 4; i++) {
      story.add(() => hero.become("jog", 2.7, 0.25))
        .to(hero.root.position, { x: columnX(i, 4), duration: 1, ease: "none" })
        .to(hero.root.position, { y: top(i) + 0.3, duration: 0.3, ease: "power2.out" }, "<0.22")
        .to(hero.root.position, { y: top(i), duration: 0.25, ease: "power2.in" }, ">")
        .add(() => hero.become("std", 1.8, 0.3))
        .to({}, { duration: 0.45 });
    }
  },
  replay() {
    placeHero(1.15, 0, { scale: 1.2 });
    moveCamera(-1.0, 2.0, 9.8, -0.35, 1.7);
    showBigPhone(3.12, 1.95);
    boxes.show(liveWake, seconds);
    byId("activities").hidden = byId("recordings").hidden = false;
    replay.start("P01", "wlk");
  },
  failure() {
    VIEWS.replay();
    replay.start("P02", "ups");
  },
  guarded() {
    placeHero(PRISONER, 0, { turn: -0.5 });
    setActivity("sit");
    moveCamera(0, 2.1, 10.8, 0, 1.75);
    boxes.show(nothing(), seconds, { duration: 0.5 });
    warehouse.guard(PRISONER);
    showBigPhone(3.8, 1.75);
    stream.arc = 1.5;
    setLabels([{ html: "Tied to a chair", x: PRISONER, y: -0.12, z: 0.6, className: "big" }, { html: "Playing cards", x: 0.72, y: -0.12, z: 0.6, className: "big" }], 1);
  },
  escape() {
    VIEWS.guarded();
    setLabels([]);
    escape();
  },
  care() {
    const patient = -2.6;
    placeHero(patient, 0, { turn: -0.5 });
    setActivity("sit");
    moveCamera(0, 2.1, 10.8, 0, 1.75);
    boxes.show(nothing(), seconds, { duration: 0.5 });
    warehouse.care();
    showBigPhone(3.8, 1.75);
    stream.arc = 1.1;
    gsap.timeline({ id: "scene" })
      .add(() => { setActivity("std"); beep([660, 880, 1320], 0.16, "sine", 0.12); }, 2)
      .to(warehouse.stick.position, { x: 0.1, duration: 0.7 }, 2)
      .to(warehouse.gang.map(({ person }) => person), { raise: (i) => [0.75, 1, 0.45][i], duration: 0.35, stagger: 0.12, ease: "back.out(2)" }, 2.7)
      .to(warehouse.gang.map(({ root }) => root.position), { y: 0.22, duration: 0.22, stagger: 0.12, yoyo: true, repeat: 5, ease: "power2.out" }, 2.7);
  },
  end() {
    placeHero(1.35, 0, { scale: 1.3 });
    moveCamera(-0.6, 1.95, 9.8, -0.55, 1.55);
    // Four people were tested. The white figures are the many more we still need.
    crowd.show(Array.from({ length: 40 }, (_, i) => ({ x: -4.35 + (i % 10) * 0.5 + (Math.floor(i / 10) % 2) * 0.27, z: 1.1 - Math.floor(i / 10) * 0.6, color: i < 4 ? "#0d0a12" : "#ffffff", wave: i < 4 ? 1 : 0 })), seconds);
    setActivity("std");
    boxes.show(boxText("?", { x: 3.0, y: 0.05, height: 2.3, rows: 26 }), seconds, { duration: 1.3, spread: 1 });
  },
};

// ---------- The acted scene ----------
const PRISONER = -3.45;

/** The ropes fall, the phone reports each change, and the chase begins. */
function escape() {
  const { gang, ropes, beams } = warehouse;
  const runners = [hero, ...gang].map(({ root }) => root);
  const hands = gang.map(({ person }) => person);
  const alarm = [];
  for (let i = 0; i < 5; i++) alarm.push(960, 640);

  const story = gsap.timeline({ id: "scene" })
    .to(ropes.map((loop) => loop.rotation), { y: 0.16, duration: 0.09, yoyo: true, repeat: 9 }, 0.7)
    .to(ropes.map((loop) => loop.position), { y: (i) => 0.03 + i * 0.05, duration: 0.45, stagger: 0.07, ease: "bounce.out" }, 1.7)
    .to(ropes.map((loop) => loop.scale), { x: 0.5, y: 0.5, duration: 0.45, stagger: 0.07 }, 1.7)
    // He stands up: the phone changes, and the alarm starts.
    .add(() => setActivity("std"), 2.3)
    .add(() => {
      beams.visible = true;
      beep(alarm);
      gang.forEach((man) => man.become("std", 1.7, 0.25));
      setLabels([[-0.25, 0], [1.7, 0], [0.72, -0.85]].map(([x, z]) => ({ html: "!", x, y: 2.62, z, className: "name shock" })), 0);
    }, 3)
    .to(hands, { raise: 1, duration: 0.2 }, 3)
    .to(gang.map(({ root }) => root.position), { y: 0.4, duration: 0.2, yoyo: true, repeat: 1, ease: "power2.out" }, 3)
    // He runs out, and they run after him.
    .add(() => { setActivity("jog"); setLabels([]); stream.on = false; gang.forEach((man) => man.become("jog", 2.9, 0.3)); }, 4.3)
    .to(hero.root.rotation, { y: -Math.PI, duration: 0.3 }, 4.3)
    .to(gang.map(({ root }) => root.rotation), { y: (i) => (i === 2 ? -Math.PI : i ? Math.PI : -Math.PI), duration: 0.3 }, 4.4)
    .to(gang.map(({ root }) => root.position), { z: 1.1, duration: 0.5 }, 4.5)
    .to(hero.root.position, { x: -8.5, duration: 2, ease: "power1.in" }, 4.5)
    .to(gang.map(({ root }) => root.position), { x: (i) => -8.5 + i, duration: 2.6, ease: "power1.in" }, 4.7);

  // They cross the room again and again. On the way back, the prisoner chases the gang.
  const cross = (first, direction) => runners.map((root, i) => {
    const place = (first === "hero" ? i : (i + 3) % 4) * 1.15 + (first === "hero" ? (i ? 0.7 : 0) : (i ? 0 : 0.7));
    return { root, from: -direction * (6.0 + place), to: direction * (10.6 - place) };
  });
  const chase = gsap.timeline({ repeat: -1 });
  [["hero", 1], ["gang", -1]].forEach(([first, direction], lap) => {
    for (const { root, from, to } of cross(first, direction)) {
      chase.set(root.rotation, { y: direction > 0 ? 0 : -Math.PI }, lap * 5)
        .fromTo(root.position, { x: from, z: 1.5 }, { x: to, duration: 4.9, ease: "none", immediateRender: false }, lap * 5);
    }
  });
  story.add(chase, 6.7);
}

// ---------- Replay of saved predictions ----------
const replay = {
  person: "P01", activity: "wlk", shown: null,
  start(person, activity) {
    Object.assign(this, { person, activity, shown: null });
    player.load(find(person, activity));
    for (const button of byId("recordings").children) button.setAttribute("aria-pressed", button.dataset.id === person);
    markActivity(activity);
    this.update();
  },
  update() {
    const window = Math.min(player.recording.predicted.length - 1, Math.floor((player.position - WINDOW) / STEP));
    const guess = Number(player.recording.predicted[window]);
    if (guess === this.shown) return;
    this.shown = guess;
    const { id, name, ground, width } = ACTIVITIES[guess];
    const right = id === this.activity;
    hero.become(id, right ? player.recording.stepsPerSecond : 1.7, 0.5);
    setGround(ground);
    
    const truth = ACTIVITIES[indexOf(this.activity)].name.toLowerCase();
    byId("copy").innerHTML = `<div class="activity" data-ride>${name}</div><p><strong class="${right ? "right" : "wrong"}">${right ? "Correct" : "Different"}</strong>${right ? "The model never trained on this person." : `Model: ${name.toLowerCase()}. Our label: ${truth}.`}</p>`;
    riding.attach(byId("copy"));
  },
};

// ---------- Navigation ----------
const channel = new BroadcastChannel("motion-talk");
const tell = () => channel.postMessage(current);

/** The mirror breaks and the score falls from 0.92 to 0.80. */
function breakGlass() {
  const number = byId("labels").lastElementChild.querySelector("b");
  const score = { value: 0.92 };
  number.textContent = "0.92";
  gsap.timeline({ id: "glass", delay: 1.1 })
    .add(() => glass.break(seconds))
    .to(score, { value: 0.8, duration: 0.55, ease: "power2.in", onUpdate: () => (number.textContent = score.value.toFixed(2)) }, 0)
    .fromTo(number, { y: 0 }, { y: innerHeight * 0.13, duration: 0.55, ease: "power2.in" }, 0)
    .to(number, { y: innerHeight * 0.09, rotation: 7, duration: 0.18, ease: "power2.out" })
    .to(number, { y: innerHeight * 0.11, rotation: 5, duration: 0.3, ease: "bounce.out" })
    .fromTo(shake, { size: 0.16 }, { size: 0, duration: 0.7, ease: "power2.out" }, 0);
}

/** The broken pieces fly back, and both sides reach the same score. */
function healGlass() {
  const numbers = [...byId("labels").querySelectorAll("b")];
  const score = { left: 0.92, right: 0.8 };
  const write = () => { numbers[0].textContent = score.left.toFixed(2); numbers[1].textContent = score.right.toFixed(2); };
  write();
  glass.heal(seconds + 0.5);
  gsap.timeline({ id: "glass", delay: 1.9 })
    .to(score, { left: 0.93, right: 0.93, duration: 0.6, onUpdate: write })
    .fromTo(numbers, { scale: 1 }, { scale: 1.35, duration: 0.18, yoyo: true, repeat: 1, ease: "power2.out" }, 0.55);
}

/** Leave the inside of the phone: start at the pocket and pull the camera back. */
function leavePhone() {
  gsap.getById("dive")?.kill();
  gsap.getById("glass")?.kill();
  gsap.set("#flash", { clipPath: "circle(0% at 50% 50%)", opacity: 1 });
  boxes.mesh.visible = rings.mesh.visible = true;
  if (inside.points.visible) {
    inside.points.visible = false;
    Object.assign(view, { x: -0.6, y: 1.75, z: 9.6, lookX: -0.55, lookY: 1.5, lookZ: 0 });
    dive.amount = 0.97;
  }
  gsap.to(dive, { amount: 0, duration: 1.4, ease: "power3.out", overwrite: true });
}

gsap.config({ nullTargetWarn: false });      // some steps have no paragraph

/** Words rise one after another, the marked words get their black box, and scores count to their value. */
function animateWords() {
  const heading = byId("copy").querySelector("h2, h1:not([data-ride])");
  if (heading) {
    const { words } = SplitText.create(heading, { type: "words" });
    gsap.from(words, { yPercent: 90, rotation: 7, scale: 0.7, opacity: 0, transformOrigin: "0 100%", duration: 0.65, ease: "back.out(1.6)", stagger: 0.055 });
  }
  const marked = byId("copy").querySelector("em");
  if (!marked) return;
  gsap.fromTo(marked, { "--fill": "0%", color: "#0d0a12" }, { "--fill": "100%", color: "#ffffff", duration: 0.55, delay: 0.55, ease: "power3.inOut" });
  if (marked.dataset.from) {
    const place = marked.querySelector("div") ?? marked, goal = Number(marked.textContent), score = { value: Number(marked.dataset.from) };
    place.textContent = score.value.toFixed(goal > 1 ? 0 : 2);
    gsap.to(score, { value: goal, duration: goal > 1 ? 2 : 0.55, delay: 1.1, ease: "power2.inOut", onUpdate: () => (place.textContent = score.value.toFixed(goal > 1 ? 0 : 2)) });
  }
}

function go(part, step = 0) {
  if (part !== current.part && !calm) {
    gsap.timeline({ defaults: { overwrite: "auto" } })
      .to(swing, { angle: part % 2 ? 0.6 : -0.6, duration: 0.7, ease: "sine.inOut" })
      .to(swing, { angle: 0, duration: 1.1, ease: "power2.inOut" });
  }
  for (const name of ["climb", "lane", "ballots", "cubes", "scene"]) gsap.getById(name)?.kill();
  setLight(LIGHT.rings);
  current = { part, step };
  const shown = STORY[part].steps[step];
  stopCycle();
  hideMirror();
  clearProps();
  leavePhone();
  setLabels([]);
  byId("activities").hidden = byId("recordings").hidden = true;
  byId("copy").innerHTML = shown.text;
  riding.attach(byId("copy"));
  VIEWS[shown.view](shown);
  animateWords();
  gsap.fromTo("#copy > p, #copy > div:not([data-ride])", { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 0.55, ease: "power3.out", stagger: 0.09 });
  [...byId("progress").children].forEach((button, i) => (i === part ? button.setAttribute("aria-current", "step") : button.removeAttribute("aria-current")));
  history.replaceState(null, "", `#${part + 1}.${step + 1}`);
  tell();
}

function next() {
  if (current.step + 1 < STORY[current.part].steps.length) go(current.part, current.step + 1);
  else if (current.part + 1 < STORY.length) go(current.part + 1);
}

function back() {
  if (current.step) go(current.part, current.step - 1);
  else if (current.part) go(current.part - 1, STORY[current.part - 1].steps.length - 1);
}

function choose(id) {
  const { view: name } = STORY[current.part].steps[current.step];
  if (name === "replay" || name === "failure") replay.start(replay.person, id);
  else if (name === "explore") { stopCycle(); setActivity(id); describe(id); }
  else if (name === "person") { go(1); choose(id); }
}

function toggleBackup(open = byId("backup").hidden) {
  byId("backup").hidden = !open;
  if (open) byId("close").focus();
}

function press(key) {
  if (key === "Escape") return toggleBackup(false);
  if (key.toLowerCase() === "q") return toggleBackup();
  if (!byId("backup").hidden) return;
  if (["ArrowRight", "ArrowDown", "PageDown", " "].includes(key)) next();
  else if (["ArrowLeft", "ArrowUp", "PageUp"].includes(key)) back();
  else if (key >= "1" && key <= "6") choose(ACTIVITIES[Number(key) - 1].id);
  else if (key.toLowerCase() === "n") window.open("notes.html", "notes", "width=900,height=700");
  else if (key.toLowerCase() === "m") toggleSound();
  else if (key.toLowerCase() === "f") document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
}

function button(text, id, action) {
  const element = document.createElement("button");
  element.textContent = text;
  element.dataset.id = id;
  element.onclick = (event) => { event.stopPropagation(); action(); element.blur(); };
  return element;
}

byId("activities").append(...ACTIVITIES.map(({ id, short }) => button(short, id, () => choose(id))));
byId("recordings").append(...["P01", "P02", "P03", "P05"].map((person) => button(person, person, () => replay.start(person, replay.activity))));
byId("progress").append(...STORY.map((part, i) => { const b = button("", i, () => go(i)); b.ariaLabel = part.title; b.title = part.title; return b; }));
byId("backup").innerHTML = BACKUP;
byId("close").onclick = () => toggleBackup(false);
byId("stage").onclick = next;
addEventListener("keydown", (event) => {
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  if (event.key === " " && event.target.tagName === "BUTTON") return;
  press(event.key);
});
channel.onmessage = ({ data }) => (data.key ? press(data.key) : data.ask && tell());

// ---------- Drawing ----------
const pointer = { x: 0, y: 0 };
const swing = { angle: 0 };      // the camera flies in an arc between two parts
const pocket = new THREE.Vector3(), look = new THREE.Vector3();
addEventListener("pointermove", (event) => { pointer.x = event.clientX / innerWidth - 0.5; pointer.y = event.clientY / innerHeight - 0.5; });

function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  // Keep the full width of the scene visible on narrow screens.
  camera.fov = 2 * THREE.MathUtils.radToDeg(Math.atan(Math.tan(THREE.MathUtils.degToRad(16)) * Math.max(1, 1.7 / camera.aspect)));
  camera.updateProjectionMatrix();
}
addEventListener("resize", resize);
resize();

function draw(delta) {
  seconds += delta;
  const shown = STORY[current.part].steps[current.step].view;
  player.advance(delta);
  three.forEach((item) => item.player.advance(delta));
  lanePlayers.forEach((item) => item.advance(delta));
  for (const actor of cast) if (actor.root.visible) actor.update(delta, seconds);
  for (const arrow of arrows) arrow.rotation.y += delta * 0.9 * arrow.userData.direction;
  for (const arrow of climbs) arrow.position.y = 1.5 + arrow.userData.direction * 0.35 * ((seconds * 0.8) % 1);
  if (shown === "replay" || shown === "failure") replay.update();
  hero.update(delta, seconds);
  warehouse.update(delta, seconds);
  if (twin.root.visible) {
    // The second person is an exact mirror image of the first.
    twin.phase = hero.phase;
    twin.root.position.set(-hero.root.position.x, 0, hero.root.position.z);
    twin.root.scale.set(-hero.root.scale.x, hero.root.scale.y, hero.root.scale.z);
    twin.update(0, seconds);
  }
  boxes.update(seconds);
  crowd.update(seconds);
  const looks = ACTIVITIES[indexOf(hero.activity)];
  bigPhone.update((i) => player.read(i), looks, seconds);
  stream.update(hero.person.phone, bigPhone.group, seconds);
  inside.update(seconds);
  glass.update(seconds);
  riding.update((i) => player.read(i), hero.weights, seconds, calm);
  const drift = calm ? 0 : 1;
  camera.position.set(view.x + shake.size * Math.sin(seconds * 71) + drift * (Math.sin(seconds * 0.25) * 0.18 + pointer.x * 0.5), view.y + drift * (Math.sin(seconds * 0.2) * 0.06 - pointer.y * 0.25), view.z);
  look.set(view.lookX, view.lookY, view.lookZ);
  if (dive.amount > 0.001) {
    hero.person.phone.getWorldPosition(pocket);
    look.lerp(pocket, Math.min(1, dive.amount * 1.6));
    pocket.z += 0.28;
    camera.position.lerp(pocket, dive.amount);
  }
  if (swing.angle) camera.position.sub(look).applyAxisAngle(THREE.Object3D.DEFAULT_UP, swing.angle).add(look);
  camera.lookAt(look);
  camera.updateMatrixWorld();
  rings.update((i) => player.read(i), hero.person.phone, camera);
  placeLabels();
  renderer.render(scene, camera);
}

await Promise.all([document.fonts.load('900 40px "Big Shoulders Variable"'), document.fonts.load('700 40px "Archivo Variable"')]);
const [part, step] = location.hash.slice(1).split(".").map((n) => Number(n) - 1);
go(STORY[part] ? part : 0, STORY[part]?.steps[step] ? step : 0);
let last = performance.now();
renderer.setAnimationLoop((now) => { draw(Math.min(0.1, Math.max(0, (now - last) / 1000))); last = now; });
