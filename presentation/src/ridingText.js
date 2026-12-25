// Headlines whose letters ride on the real signal: the first letters show the newest samples.
// On stairs the letters also become steps, and when the person sits they settle down.
import gsap from "gsap";

const MOST = 0.2;       // how far a letter can move, as a share of its size

export class RidingText {
  constructor() { this.items = []; }

  /** Split every [data-ride] headline into letters. Screen readers still get the full sentence. */
  attach(holder) {
    this.items = [...holder.querySelectorAll("[data-ride]")].map((element) => {
      const text = element.textContent;
      element.ariaLabel = text;
      element.replaceChildren(...text.split(" ").flatMap((word) => {
        const box = document.createElement("span");
        box.className = "word";
        box.ariaHidden = "true";
        box.append(...[...word].map((character) => {
          const letter = document.createElement("span"), ink = document.createElement("span");
          letter.className = "letter";
          ink.textContent = character;
          letter.append(ink);
          return letter;
        }));
        return [box, " "];
      }));
      const letters = [...element.querySelectorAll(".letter")];
      gsap.from(letters.map((letter) => letter.firstChild), { yPercent: 130, rotation: 14, opacity: 0, duration: 0.6, ease: "back.out(1.7)", stagger: Math.min(0.03, 0.6 / letters.length) });
      const oneWord = !text.includes(" ") || element.classList.contains("activity");
      return { letters, middle: (letters.length - 1) / 2, stairs: oneWord ? 0.05 : 0.012, size: oneWord ? 0.62 : 0.8 };
    });
  }

  update(read, weights, time, calm) {
    if (calm) return;
    const climb = weights.ups - weights.dws;
    for (const { letters, middle, stairs, size } of this.items) {
      letters.forEach((letter, i) => {
        const wave = Math.tanh((read(i * 4) / 100) * 0.7) * MOST * size * (1 - 0.35 * Math.abs(climb));
        const step = climb * (i - middle) * stairs;
        const tilt = Math.max(-9, Math.min(9, (read(i * 4) - read(i * 4 + 3)) * 0.05));
        const low = weights.sit * 0.1;
        letter.style.transform = `translateY(${(-wave - step + low).toFixed(3)}em) rotate(${tilt.toFixed(1)}deg) scaleY(${(1 - low * 1.6).toFixed(3)})`;
      });
    }
  }
}
