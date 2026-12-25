// What each part of the talk says, what the stage shows, and what the speaker can say.
// The numbers come from the report (macro-F1, people left out of training). Total: 5 minutes.
export const STORY = [
  {
    title: "Opening", seconds: 28,
    notes: "Good afternoon. This is Khatwa. In Arabic it means one step. The phone in your pocket feels every step you take. Can classical machine learning tell what you are doing? These are the six activities, and in front of each person is a real recording from one of our phones. Inside it are nine real signals: acceleration, rotation and gravity.",
    steps: [
      { view: "person", text: `<h1 class="brand">Khatwa</h1><h2>Your phone knows what you are doing</h2><div class="credits"><p class="team names">Mohamed Tamer, Omar Ihab, Mazen Adel, Omar Elsayed</p><p class="team">CIE 317 Machine Learning, Zewail City for Science and Technology</p></div>` },
      { view: "inside", text: `<h2>Inside your pocket, your phone feels you move <em>50 times every second</em></h2>` }],
  },
  {
    title: "Six activities", seconds: 35,
    notes: "Look at jogging: strong peaks. Sitting is almost flat, so the angle of the thigh is what helps. Now a game. Here are three real recordings: A, B and C. Raise your hand: which one is going up the stairs? The answer is B. If it was hard for you, it is hard for the model too. Walking and the two stairs are the difficult part of this project.",
    steps: [
      { view: "explore", text: "" },
      { view: "guess", text: "<h2>Which one is <em>going up the stairs?</em></h2>" },
      { view: "three", text: "<h2>Hard, right? <em>It is the hard part for the model too</em></h2>" },
    ],
  },
  {
    title: "The first model fails", seconds: 26,
    notes: "Our first model was a random forest, trained on eighteen people from a public dataset. On six new people it scored 0.89. Then we froze it and tried it on our own phones. It fell to 0.78. Look at walking: only 42 percent was found, and most of the rest was called stairs.",
    steps: [
      { view: "walking", text: `<h2>On a public dataset, our first model <em>looked great</em></h2><p class="low">1 is a perfect score (macro-F1)</p>` },
      { view: "frozen", text: `<h2>On our own phones, it fell to <em data-from="0.89">0.78</em></h2><p class="line">1 tile = 1 moment. Its colour is the guess. % = how much was found.</p>` },
    ],
  },
  {
    title: "The final model", seconds: 28,
    notes: "So we built a better model. Each window of five seconds becomes 323 numbers. They describe size, rhythm, shape, and how each sample depends on the ones before it: that is AR and ARIMA. Then three classical models vote. In this real example, the SVM said down. The other two said up, and the vote was right.",
    steps: [
      { view: "features", text: `<h2>Five seconds become <em data-from="0">323</em> numbers</h2>` },
      { view: "votes", text: `<h2>Then three classical models <em>vote</em></h2>` },
    ],
  },
  {
    title: "The mirror", seconds: 44,
    notes: "This is our favourite part. An earlier model scored 0.92, and we could have stopped. But most of our stairs turn. Going up turns one way, and going down turns the other. Did the model learn the climb, or only the turn? So we mirrored the test signals. A climb in a mirror is still a climb. But the score fell to 0.80. The model was partly cheating. Better features and longer windows helped, and training on mirrored copies did the rest. The final model scores 0.93 on both sides.",
    steps: [
      { view: "stairs", text: `<h2>It scored 0.92. But did it learn the climb, <em>or only the turn?</em></h2>` },
      { view: "mirror", text: `<h2>In a mirror, the same model fell to <em data-from="0.92">0.80</em></h2>`, left: "As recorded<b>0.92</b>", right: "Mirrored<b>0.80</b>", breaks: true },
      { view: "mirror", text: `<h2>Better features <em>and mirrored copies</em> fixed it</h2>`, left: "As recorded<b>0.93</b>", right: "Mirrored<b>0.93</b>", heals: true },
    ],
  },
  {
    title: "The result", seconds: 50,
    notes: "Now one controlled experiment. The model stays the same, and only the training data changes. With public data only, it scores 0.67. That is worse than the first model, because its detailed features need examples from phones like ours. We recorded five people, 55 minutes in total. Four of them are tested, and the person being tested is always left out of training. Then it reaches 0.93. And 43 of 57 recordings have no error at all. The last chart shows why people matter: from 0.65 to 0.92. It is an average over the four people, and it leaves out the fifth person's data.",
    steps: [
      { view: "before", text: `<h2>New model, public data only: <em>0.67</em></h2>` },
      { view: "after", text: `<h2>After adding our own recordings: <em data-from="0.67">0.93</em></h2>` },
      { view: "climb", text: `<h2>More people, <em>better average</em></h2><p class="low">Average of the four tested people, without our fifth person's data.</p>` },
    ],
  },
  {
    title: "Replay", seconds: 29,
    notes: "This is a replay of real recordings, not a live test. The figure acts out what the model says, and it never trained on this person. Now our worst case. Our label says up, and the model says down. We gave P02 this label later, from the turning direction, so the label may be wrong too. We show it openly.",
    steps: [
      { view: "replay", text: "" },
      { view: "failure", text: "" },
    ],
  },
  {
    title: "What it can do", seconds: 36,
    notes: "So what can you do with this? Imagine a gang that kidnapped someone. Nobody wants to watch a camera all night, so they watch his phone. Then he stands up, and a few seconds later the alarm rings. Good luck catching him. But the same idea has a much better job: a patient at home after leg surgery. He stands up, he takes his first step, his khatwa, and his family knows, with no camera in his room.",
    steps: [
      { view: "guarded", text: `<h2>Nobody is watching him. <em>His phone is</em></h2><p class="low">Acted scene</p>` },
      { view: "escape", text: `<h2>He breaks free. <em>The alarm rings</em></h2><p class="low">Acted scene</p>` },
      { view: "care", text: `<h2>Same gang, <em>better job</em></h2><p class="line">Grandpa takes his first step. His family knows.</p><p class="low">Acted scene. The app is a student prototype, not a medical device.</p>` },
    ],
  },
  {
    title: "Ending", seconds: 24,
    notes: "We tested only four people, the dark figures here, and we also chose the model using the same four. So 0.93 is probably a little optimistic. The next step is many more people. Our biggest lesson: a high score is where the questions start. This was our first khatwa. Thank you.",
    steps: [{ view: "end", text: `<h1>A high score is where the questions start</h1><p>Four people tested so far. Many more next.</p><p class="team">Thank you. What would you like to ask?</p>` }],
  },
];
