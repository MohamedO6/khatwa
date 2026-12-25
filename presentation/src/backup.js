// Detailed results for the questions after the talk. The numbers are the same as in the report.
const table = (caption, head, rows) => `<table><caption>${caption}</caption><thead><tr>${head.map((h) => `<th>${h}</th>`).join("")}</tr></thead>
<tbody>${rows.map((row) => `<tr>${row.map((cell, i) => (i ? `<td>${cell}</td>` : `<th>${cell}</th>`)).join("")}</tr>`).join("")}</tbody></table>`;

export const BACKUP = `<button id="close">Close</button><h2>Detailed results</h2><div class="tables">
${table("Macro-F1 for each person, left out of training", ["", "P01", "P02", "P03", "P05", "All"], [
    ["First model", "0.728", "0.780", "0.649", "0.953", "0.785"],
    ["Final, public data only", "0.638", "0.787", "0.518", "0.672", "0.665"],
    ["Final, with our data", "0.955", "0.845", "0.934", "0.993", "0.935"]])}
${table("F1 for each activity", ["", "Walk", "Jog", "Up", "Down", "Sit", "Stand"], [
    ["First model", "0.548", "0.928", "0.631", "0.632", "0.986", "0.984"],
    ["Final, public data only", "0.612", "0.759", "0.724", "0.328", "0.842", "0.727"],
    ["Final, with our data", "0.934", "1.000", "0.858", "0.856", "0.981", "0.980"]])}
${table("Final model: windows by true and predicted activity", ["True", "Walk", "Jog", "Up", "Down", "Sit", "Stand"], [
    ["Walk", 367, 0, 14, 23, 0, 0], ["Jog", 0, 383, 0, 0, 0, 0], ["Up", 12, 0, 283, 53, 0, 0],
    ["Down", 3, 0, 15, 279, 0, 0], ["Sit", 0, 0, 0, 0, 370, 8], ["Stand", 0, 0, 0, 0, 6, 345]])}
${table("First model: how it was chosen (18 people, cross-validation)", ["", "Macro-F1"], [
    ["Random forest", "0.916"], ["SVM (RBF)", "0.889"], ["Logistic regression", "0.866"]])}
${table("Final model after removing one part", ["Removed", "Macro-F1"], [
    ["Nothing", "0.935"], ["Features lined up with gravity", "0.887"], ["Shape features", "0.919"], ["Rhythm features", "0.922"],
    ["AR and ARIMA", "0.924"], ["The public dataset", "0.920"]])}
${table("Changed test signals", ["", "Without copies", "With copies"], [
    ["As recorded", "0.933", "0.935"], ["Phone turned", "0.715", "0.908"], ["Mirrored", "0.886", "0.931"]])}
<div class="limits"><h3>Limits</h3><ul><li>Only four people were tested, and their scores run from 0.845 to 0.993.</li>
<li>The 95% interval of 0.935 is 0.913 to 0.953, for these four people only.</li>
<li>The same four people were used to choose the model, so 0.935 is probably a little optimistic.</li>
<li>Some labels were assigned from the signals and recording times, not written during recording.</li>
<li>Turned and mirrored signals are simulations, not new recordings.</li></ul></div></div>`;
