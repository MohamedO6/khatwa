// The speaker window: notes, timer and the next part. It follows the main window.
import "./style.css";
import { STORY } from "./story.js";

const channel = new BroadcastChannel("motion-talk");
const byId = (id) => document.getElementById(id);
const minutes = (seconds) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
let started = Date.now();

function show(part, step) {
  const now = STORY[part];
  const planned = STORY.slice(0, part + 1).reduce((sum, item) => sum + item.seconds, 0);
  byId("title").textContent = `${now.title}, step ${step + 1} of ${now.steps.length}`;
  byId("text").textContent = now.notes;
  byId("target").textContent = `Finish this part by ${minutes(planned)}`;
  byId("next").textContent = STORY[part + 1] ? `Next: ${STORY[part + 1].title}` : "This is the last part";
}

channel.onmessage = ({ data }) => data.part !== undefined && show(data.part, data.step);
channel.postMessage({ ask: true });
show(0, 0);
byId("reset").onclick = () => (started = Date.now());
setInterval(() => (byId("clock").textContent = minutes((Date.now() - started) / 1000)), 250);
addEventListener("keydown", (event) => channel.postMessage({ key: event.key }));
