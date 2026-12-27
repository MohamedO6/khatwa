// Every value in the presentation is one of these small boxes: a signal sample, a feature or a predicted window.
import * as THREE from "three";
import { ACTIVITIES, INK } from "./activities.js";

export const COUNT = 2400;
export const WINDOW = 256;

const clamp = (value) => Math.min(1, Math.max(0, value));
const ease = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const activityColors = ACTIVITIES.map((activity) => new THREE.Color(activity.ground));

function emptyState() {
  return { position: new Float32Array(COUNT * 3), scale: new Float32Array(COUNT * 3), turn: new Float32Array(COUNT), color: new Float32Array(COUNT * 3) };
}

export class Boxes {
  constructor() {
    this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: 0.8, envMapIntensity: 0.25 }), COUNT);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.setColorAt(0, new THREE.Color("white"));
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.from = emptyState();
    this.now = emptyState();
    this.goal = emptyState();
    this.delay = new Float32Array(COUNT);
    this.started = -100;
    this.duration = 1;
    this.layout = null;
    this.dummy = new THREE.Object3D();
  }

  /** Move every box to a new layout. A layout is a function that writes the goal of each box. */
  show(layout, time, { duration = 1.1, spread = 0.5 } = {}) {
    for (const key of Object.keys(this.now)) this.from[key].set(this.now[key]);
    this.layout = layout;
    this.started = time;
    this.settled = false;
    this.duration = duration;
    this.delay.fill(0);
    layout(this, time);
    for (let i = 0; i < COUNT; i++) this.delay[i] *= spread;
  }

  set(i, x, y, z, width, height, depth, color, turn = 0) {
    const goal = this.goal, k = i * 3;
    goal.position[k] = x; goal.position[k + 1] = y; goal.position[k + 2] = z;
    goal.scale[k] = width; goal.scale[k + 1] = height; goal.scale[k + 2] = depth;
    goal.color[k] = color.r; goal.color[k + 1] = color.g; goal.color[k + 2] = color.b;
    goal.turn[i] = turn;
  }

  hideFrom(start) {
    for (let i = start; i < COUNT; i++) {
      const k = i * 3;
      this.goal.scale[k] = this.goal.scale[k + 1] = this.goal.scale[k + 2] = 0;
    }
  }

  update(time) {
    if (!this.layout) return;
    if (this.layout.live) this.layout(this, time);
    const elapsed = time - this.started;
    if (!this.layout.live && this.settled) return;        // nothing moves any more
    this.settled = elapsed > this.duration + Math.max(...this.delay);
    const { from, now, goal, dummy } = this;
    for (let i = 0; i < COUNT; i++) {
      const t = ease(clamp((elapsed - this.delay[i]) / this.duration));
      for (let axis = 0; axis < 3; axis++) {
        const k = i * 3 + axis;
        now.position[k] = from.position[k] + (goal.position[k] - from.position[k]) * t;
        now.scale[k] = from.scale[k] + (goal.scale[k] - from.scale[k]) * t;
        now.color[k] = from.color[k] + (goal.color[k] - from.color[k]) * t;
      }
      now.turn[i] = from.turn[i] + (goal.turn[i] - from.turn[i]) * t;
      const k = i * 3;
      dummy.position.set(now.position[k], now.position[k + 1], now.position[k + 2]);
      dummy.scale.set(now.scale[k] || 1e-5, now.scale[k + 1] || 1e-5, now.scale[k + 2] || 1e-5);
      dummy.rotation.set(now.turn[i], 0, 0);
      dummy.updateMatrix();
      dummy.matrix.toArray(this.mesh.instanceMatrix.array, i * 16);
    }
    this.mesh.instanceColor.array.set(now.color);
    this.mesh.instanceMatrix.needsUpdate = this.mesh.instanceColor.needsUpdate = true;
  }
}

const slabHeight = (value) => Math.max(0.03, 0.35 + value * 0.0025);

/** The last 5.12 seconds of a signal, as slabs behind the person. */
export function wake(readSample, color, startX) {
  const layout = (boxes) => {
    const start = startX();
    for (let i = 0; i < WINDOW; i++) {
      const height = slabHeight(readSample(i));
      boxes.set(i, start - i * 0.03, height / 2, -0.05, 0.03, height, 0.42, color);
      boxes.delay[i] = i / WINDOW;
    }
    boxes.hideFrom(WINDOW);
  };
  layout.live = true;
  return layout;
}

/** One short signal in front of each of the six people. */
export function laneWakes(readers, laneX, width) {
  const samples = 150, slab = width / samples;
  const layout = (boxes) => {
    readers.forEach((read, lane) => {
      for (let i = 0; i < samples; i++) {
        const height = Math.max(0.03, 0.16 + read(i) * 0.0009);
        boxes.set(lane * samples + i, laneX(lane) + width / 2 - (i + 0.5) * slab, height / 2, 1.25, slab, height, 0.3, inkColor);
        boxes.delay[lane * samples + i] = (lane + i / samples) / readers.length;
      }
    });
    boxes.hideFrom(readers.length * samples);
  };
  layout.live = true;
  return layout;
}

/** Three signals, one above the other. */
export const ROW = { height: 1.28, base: (row) => 1.56 - row * 1.28 };
export function threeWakes(readers) {
  const layout = (boxes) => {
    readers.forEach(({ read, color }, row) => {
      for (let i = 0; i < WINDOW; i++) {
        const height = Math.min(1.12, Math.max(0.03, 0.4 + read(i) * 0.005));
        boxes.set(row * WINDOW + i, 3.0 - i * 0.0245, ROW.base(row) + height / 2, 0, 0.0245, height, 0.3, color);
        boxes.delay[row * WINDOW + i] = i / WINDOW;
      }
    });
    boxes.hideFrom(3 * WINDOW);
  };
  layout.live = true;
  return layout;
}

export const WALL = { rows: 24, cell: 0.087 };

/** One tile for each window, grouped by the true activity and coloured by the prediction.
    Each group stands in the lane of its own colour, so correct tiles blend in and wrong tiles stand out. */
export function wall({ actual, predicted }, laneX, turns = 0) {
  const groups = ACTIVITIES.map((_, activity) => [...actual].flatMap((value, i) => (Number(value) === activity ? [i] : [])));
  const columns = groups.map((rows) => Math.ceil(rows.length / WALL.rows));
  const width = laneX(5) - laneX(0) + 2;
  const summary = [];
  const cells = [];
  groups.forEach((rows, activity) => {
    const left = laneX(activity) - (columns[activity] * WALL.cell) / 2;
    let correct = 0;
    rows.forEach((window, place) => {
      const guess = Number(predicted[window]);
      correct += guess === activity;
      cells.push({ x: left + (Math.floor(place / WALL.rows) + 0.5) * WALL.cell, y: 0.12 + (WALL.rows - 1 - (place % WALL.rows) + 0.5) * WALL.cell, guess, wrong: guess !== activity });
    });
    summary.push({ x: laneX(activity), correct: correct / rows.length });
  });
  const layout = (boxes) => {
    cells.forEach(({ x, y, guess, wrong }, i) => {
      const size = WALL.cell * 0.86;
      boxes.set(i, x, y, wrong ? 0.2 : 0, size, size, size * (wrong ? 4 : 0.8), activityColors[guess], Math.PI * turns);
      boxes.delay[i] = (x + width / 2) / width;
    });
    boxes.hideFrom(cells.length);
  };
  layout.summary = summary;
  return layout;
}

// Where each kind of feature sits in the list of 323.
export const FEATURE_GROUPS = [
  { name: "Size", parts: [[0, 52]] }, { name: "Rhythm", parts: [[52, 92], [209, 263]] }, { name: "Shape", parts: [[132, 209]] },
  { name: "AR", parts: [[92, 132], [263, 293]] }, { name: "ARIMA", parts: [[293, 323]] },
].map((group) => ({ ...group, places: group.parts.flatMap(([from, to]) => Array.from({ length: to - from }, (_, i) => from + i)) }));

/** The real values of the 323 features of one window. Tall and dark means far from the average window. */
export function featureGrid(values) {
  const rows = 10, cell = 0.21, gap = 0.44;
  const columns = FEATURE_GROUPS.map((group) => Math.ceil(group.places.length / rows));
  const width = columns.reduce((sum, n) => sum + n * cell, 0) + gap * (columns.length - 1);
  const low = new THREE.Color("#ffffff"), high = new THREE.Color(INK);
  const summary = [];
  const layout = (boxes) => {
    let i = 0, left = -width / 2;
    FEATURE_GROUPS.forEach((group, g) => {
      for (let k = 0; k < group.places.length; k++, i++) {
        const strength = Math.min(1, Math.abs(values[group.places[k]]) / 2);
        const x = left + (Math.floor(k / rows) + 0.5) * cell;
        const depth = 0.05 + strength * 0.45;
        boxes.set(i, x, 0.14 + (rows - 1 - (k % rows) + 0.5) * cell, depth / 2, cell * 0.84, cell * 0.84, depth, low.clone().lerp(high, strength));
        boxes.delay[i] = (x + width / 2) / width;
      }
      left += columns[g] * cell + gap;
    });
    boxes.hideFrom(values.length);
  };
  let left = -width / 2;
  FEATURE_GROUPS.forEach((group, g) => {
    summary.push({ x: left + (columns[g] * cell) / 2, text: `${group.name}<b>${group.places.length}</b>` });
    left += columns[g] * cell + gap;
  });
  layout.summary = summary;
  return layout;
}

/** A word or a number built from boxes. */
export function boxText(text, { x, y, height, rows = 30, color = inkColor }) {
  const canvas = document.createElement("canvas");
  const pen = canvas.getContext("2d", { willReadFrequently: true });
  const style = getComputedStyle(document.documentElement);
  const face = (size) => `${style.getPropertyValue("--display-weight")} ${size}px ${style.getPropertyValue("--display")}, sans-serif`;
  pen.font = face(100);
  const font = face((rows * 100) / pen.measureText(text).actualBoundingBoxAscent);      // the digits fill all rows
  pen.font = font;
  canvas.width = Math.ceil(pen.measureText(text).width) + 2;
  canvas.height = rows + 2;
  pen.font = font;
  pen.fillText(text, 1, rows);
  const pixels = pen.getImageData(0, 0, canvas.width, canvas.height).data;
  const cell = height / rows;
  const cells = [];
  for (let row = 0; row < canvas.height; row++) {
    for (let column = 0; column < canvas.width; column++) {
      if (pixels[(row * canvas.width + column) * 4 + 3] > 120) cells.push([x + (column - canvas.width / 2) * cell, y + (rows - row) * cell]);
    }
  }
  const layout = (boxes) => {
    cells.forEach(([left, top], i) => {
      const depth = 0.45;
      boxes.set(i, left, top, depth / 2, cell * 0.9, cell * 0.9, depth, color);
      boxes.delay[i] = (i % 97) / 97;
    });
    boxes.hideFrom(cells.length);
  };
  return layout;
}

export const COLUMN = { width: 2, gap: 0.22, tall: 2.35 };
export const columnX = (i, count) => (i - (count - 1) / 2) * (COLUMN.width + COLUMN.gap);

/** A bar chart that starts at zero. A person can walk on top of it. */
export function columns(values) {
  const across = 10, up = 14;
  const layout = (boxes) => {
    let i = 0;
    values.forEach((value, column) => {
      const size = COLUMN.width / across, tall = (value * COLUMN.tall) / up;
      for (let k = 0; k < across * up; k++, i++) {
        const row = Math.floor(k / across);
        boxes.set(i, columnX(column, values.length) + ((k % across) - (across - 1) / 2) * size, (row + 0.5) * tall, 0, size * 0.93, tall * 0.93, 0.9, inkColor);
        boxes.delay[i] = (column + row / up) / values.length;
      }
    });
    boxes.hideFrom(i);
  };
  return layout;
}

/** The same boxes, sorted into three towers. Each tower takes the colour of its vote. */
export function votes(choices) {
  const layout = (boxes) => {
    for (let i = 0; i < 216; i++) {
      const tower = i % 3, place = Math.floor(i / 3);
      const layer = Math.floor(place / 9), spot = place % 9;
      boxes.set(i, -3.55 + tower * 1.45 + ((spot % 3) - 1) * 0.2, 0.09 + layer * 0.17, (Math.floor(spot / 3) - 1) * 0.2, 0.18, 0.15, 0.18, activityColors[choices[tower]]);
      boxes.delay[i] = layer / 8;
    }
    boxes.hideFrom(216);
  };
  return layout;
}

/** Least squares weights of AR(4): each value is predicted from the four before it. */
export function fitAR(values, order = 4) {
  const rows = values.slice(order).map((_, i) => Array.from({ length: order }, (_, k) => values[i + order - 1 - k]));
  // Normal equations, solved by Gauss-Jordan elimination.
  const system = Array.from({ length: order }, (_, a) => [
    ...Array.from({ length: order }, (_, b) => rows.reduce((sum, row) => sum + row[a] * row[b], 0)),
    rows.reduce((sum, row, i) => sum + row[a] * values[i + order], 0)]);
  for (let pivot = 0; pivot < order; pivot++) {
    const size = system[pivot][pivot];
    system[pivot] = system[pivot].map((value) => value / size);
    system.forEach((row, r) => { if (r !== pivot) { const times = row[pivot]; system[r] = row.map((value, c) => value - times * system[pivot][c]); } });
  }
  return system.map((row) => row[order]);
}

/** Two rows of real readings: the signal (AR) and its changes (ARIMA). The last four are dark and the guess is blue. */
export function predictions(signal) {
  const shown = 30, step = 0.235, left = -2.55, first = 8;
  const mean = signal.reduce((sum, value) => sum + value, 0) / signal.length;
  const level = signal.map((value) => value - mean), change = level.slice(1).map((value, i) => value - level[i]);
  // Show the liveliest stretch, so the step is easy to see.
  const moved = (at) => change.slice(at, at + shown - 6).reduce((sum, value) => sum + Math.abs(value), 0);
  const start = Array.from({ length: signal.length - shown - 10 }, (_, i) => i + 6).reduce((best, at) => (moved(at) > moved(best) ? at : best));
  const rows = [{ values: level, y: 1.95 }, { values: change, y: 0.3 }].map(({ values, y }) => {
    const weights = fitAR(values), part = values.slice(start, start + shown), tall = 0.72 / Math.max(...part.map(Math.abs));
    return { y, tall, part, guess: (i) => weights.reduce((sum, weight, k) => sum + weight * values[start + i - 1 - k], 0) };
  });
  const past = new THREE.Color("#ffffff"), guessColor = new THREE.Color("#0a84d6");
  const layout = (boxes, time) => {
    const next = first + (Math.floor((time - boxes.started) / 0.45) % (shown - first));
    let i = 0;
    const bar = (place, y, height, color, z = 0) => { boxes.set(i, left + place * step, y + height / 2, z, step * 0.8, Math.max(0.03, Math.abs(height)), 0.24, color); boxes.delay[i++] = place / shown; };
    for (const { y, tall, part, guess } of rows) {
      for (let place = 0; place < next; place++) bar(place, y, part[place] * tall, place >= next - 4 ? inkColor : past);
      bar(next, y, guess(next) * tall, guessColor);
    }
    boxes.hideFrom(i);
  };
  layout.live = true;
  return layout;
}

/** Groups of tiles. A few tiles in each group are dark. */
export function tileGroups(groups) {
  const layout = (boxes) => {
    let i = 0;
    groups.forEach(({ x, across, up, dark, size }, group) => {
      for (let k = 0; k < across * up; k++, i++) {
        const marked = k < dark;
        boxes.set(i, x + ((k % across) - (across - 1) / 2) * size, 0.15 + (up - 0.5 - Math.floor(k / across)) * size, marked ? 0.12 : 0, size * 0.86, size * 0.86, marked ? 0.4 : 0.12, marked ? inkColor : new THREE.Color("#ffffff"));
        boxes.delay[i] = (group + k / (across * up)) / groups.length;
      }
    });
    boxes.hideFrom(i);
  };
  return layout;
}

export function nothing() {
  const layout = (boxes) => boxes.hideFrom(0);
  return layout;
}

export const inkColor = new THREE.Color(INK);
export const colorOf = (activity) => activityColors[activity];
