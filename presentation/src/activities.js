// One colour, one text width and one set of names for each activity.
// Made for a projector on a white board: light, strong backgrounds and black text only.
export const INK = "#0d0a12";
export const NEUTRAL = "#eef1f5";

export const ACTIVITIES = [
  { id: "wlk", name: "Walking", short: "Walk", ground: "#ffc21a", width: 100 },
  { id: "jog", name: "Jogging", short: "Jog", ground: "#ff6444", width: 125 },
  { id: "ups", name: "Going up", short: "Up", ground: "#2cb8f5", width: 88 },
  { id: "dws", name: "Going down", short: "Down", ground: "#9c74ff", width: 88 },
  { id: "sit", name: "Sitting", short: "Sit", ground: "#2fcf8b", width: 74 },
  { id: "std", name: "Standing", short: "Stand", ground: "#ff9cc2", width: 62 },
];

export const indexOf = (id) => ACTIVITIES.findIndex((activity) => activity.id === id);
