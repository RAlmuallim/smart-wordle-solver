const assert = require("node:assert/strict");
const { scoreGuess } = require("./dist/app.js");

assert.deepEqual(scoreGuess("allee", "apple"), ["exact", "present", "absent", "absent", "exact"]);
assert.deepEqual(scoreGuess("cider", "cider"), Array(5).fill("exact"));
console.log("Repeated-letter scoring: ok");
