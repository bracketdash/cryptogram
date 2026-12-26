# Cryptogram

A saying written in a letter-swap code, to crack by hand, a letter at a time, or all at once.

1. Go here: https://bracketdash.github.io/cryptogram/
2. There's a saying waiting. Tap a line and type the letter you think it is; it fills in everywhere that code letter shows. The alphabet beside the puzzle crosses off the ones you've used. A letter used twice, or one standing for itself, turns red. The page says so when you've solved it.
3. Stuck? *Show one letter* gives one more, with the reason. If a letter you typed isn't right, it takes that off first. **Solve** shows the whole saying.
4. **Auto** keeps showing letters until it can be read. Turn on *Auto goes on to another puzzle* to keep it going, and use the arrow at the top right to speed it up.
5. Turn off *Show hints* to play without any of that. Auto is still there for watching.
6. To crack one from somewhere else, pick **Set up** and type or paste it in. Pick **Play** to work it out yourself, or tap **Solve** for the likeliest reading. If there's more than one good reading, the arrows beside the puzzle step through them, likeliest first. Tap **Stop** to end a long search early and use the best so far. If it got a letter wrong, type the right one and tap Solve again: it solves around the letters you typed.

Under Set up, turn on *Letters may stand for themselves* for puzzles that drop that usual rule. Undo takes back a letter, and the game is saved in your browser.

## Words

Words come from two lists: `all`, every word allowed (about 349,000, packed into `all.js` in this folder), and `common`, the 46,000 most used words, most used first, from AnnaGram, with word frequencies from [hermitdave/FrequencyWords](https://github.com/hermitdave/FrequencyWords) (CC BY-SA 4.0), plus contractions such as DON'T and a list of very common word pairs (`words.js`). Rude words are left out.

## How it works

For its own sayings, the page keeps the key and works from that. The solver is for the ones you put in.

Every word gets a cost from how often it's used: the most common words cost least. The solver looks at the puzzle's words by their shape (HELLO and STEEP are both "abccd"), tries the dictionary words of the same shape, always next on the puzzle word with the fewest readings left, and keeps the letters consistent from word to word. It keeps the readings that cost least in all, and common word pairs such as "of the" break ties. A rare word it doesn't know, such as a name, is left as unknown and filled in from the letters around it. The search runs in short slices so the page keeps responding, and stops after about 12 seconds with the best answers so far.

## Built with

[Playset](https://bracketdash.github.io/playset/) draws the page: its stylesheet, the Auto button, the help window and the light / dark / system switch. Its utils plugin saves the game with its Undo steps and shuffles the letters for a new puzzle, and [AnnaGram](https://bracketdash.github.io/anna-gram/), a word library that plugs into Playset, brings the `common` list, the contractions and the word costs. All of it loads from jsDelivr, and the switch for how fast Auto goes comes from [Hatchlings](https://github.com/bracketdash/hatchlings), so the folder is just the page, `app.js` (the page's code), `cryptogram.js` (the rules and the solver), `words.js` (the word pairs and the sayings), `all.js` (the `all` list, packed by AnnaGram) and `styles.css`. Open `index.html` straight from disk, or see it live.

Tests: `npm install`, then `npm test`. `tests/cryptogram.test.js` checks the scrambling, the solver on real sayings, and every saying shown a letter at a time to the end. `tests/page.test.js` checks that `index.html` asks for the newest copy of each file. Run `npm run stamp` after changing one, so nobody's browser mixes the new page with an old file it had saved.
