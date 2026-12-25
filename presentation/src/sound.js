// Short sounds made in the browser, so there are no sound files.
let audio = null;
let muted = false;
export function toggleSound() { muted = !muted; }

/** Play a short row of notes, each given as its frequency in Hz. */
export function beep(notes, length = 0.2, wave = "square", volume = 0.05) {
  if (muted) return;
  audio ??= new AudioContext();
  if (audio.state !== "running") return;      // the browser allows sound only after a key press or a click
  notes.forEach((note, i) => {
    const sound = audio.createOscillator(), level = audio.createGain();
    const from = audio.currentTime + i * length;
    sound.type = wave;
    sound.frequency.value = note;
    level.gain.setValueAtTime(volume, from);
    level.gain.exponentialRampToValueAtTime(0.001, from + length);
    sound.connect(level).connect(audio.destination);
    sound.start(from);
    sound.stop(from + length);
  });
}
