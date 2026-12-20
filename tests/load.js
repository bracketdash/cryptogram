/* Load the word lists the way the page does, for tests and trials. */
const Words = require("playset-words");
require("../all.js"); // the all list ships in this folder
const C = require("../cryptogram.js");
const W = require("../words.js");

let dict = null;
function dictionary() {
  if (!dict) {
    dict = C.buildDictionary({
      all: Words.list("all"),
      ranked: Words.list("common"),
      contractions: W.CONTRACTIONS,
      pairs: W.PAIRS,
    });
  }
  return dict;
}

module.exports = { C, W, Words, dictionary };
