# Cryptogram Solver

Cracks a cryptogram, a saying written in a letter-swap code, and shows the likeliest reading.

1. Go here: https://bracketdash.github.io/cryptogram/
2. Type or paste a cryptogram, or tap **Random puzzle** for a scrambled saying.
3. Tap **Solve**. The answer fills in over each code letter, in blue. If there's more than one good reading, the arrows under the board step through them, likeliest first. Tap **Stop** to end a long search early and see the best so far.
4. Know a letter already, or think the solver got one wrong? Type it on the board, then tap Solve again: it solves around the letters you typed. A letter used twice, or one standing for itself, turns red.

Turn on **Letters may stand for themselves** for puzzles that drop that usual rule. The puzzle, the letters you typed and the answer are saved in your browser.

## Words

Words come from two lists: `all`, every word allowed (about 349,000, packed into `all.js` in this folder), and `common`, the 46,000 most used words, most used first, from AnnaGram, with word frequencies from [hermitdave/FrequencyWords](https://github.com/hermitdave/FrequencyWords) (CC BY-SA 4.0), plus contractions such as DON'T and a list of very common word pairs (`words.js`). Rude words are left out.

## How it works

Every word gets a cost from how often it's used: the most common words cost least. The solver looks at the puzzle's words by their shape (HELLO and STEEP are both "abccd"), tries the dictionary words of the same shape, always next on the puzzle word with the fewest readings left, and keeps the letters consistent from word to word. It keeps the readings that cost least in all, and common word pairs such as "of the" break ties. A rare word it doesn't know, such as a name, is left as unknown and filled in from the letters around it. The search runs in short slices so the page keeps responding, and stops after about 12 seconds with the best answers so far.

## Built with

[Playset](https://bracketdash.github.io/playset/) draws the page: its stylesheet, the help window and the light / dark / system switch. Its utils plugin saves the puzzle and shuffles the letters for a random puzzle, and [AnnaGram](https://bracketdash.github.io/anna-gram/), a word library that plugs into Playset, brings the `common` list, the contractions and the word costs. All of it loads from jsDelivr, so the folder is just the page, `app.js` (the page's code), `cryptogram.js` (the rules and the solver), `words.js` (the word pairs and the sayings), `all.js` (the `all` list, packed by AnnaGram) and `styles.css`. Open `index.html` straight from disk, or see it live.

Tests: `npm install`, then `npm test`. `tests/cryptogram.test.js` checks the scrambling and the solver on real sayings. `tests/page.test.js` checks that `index.html` asks for the newest copy of each file. Run `npm run stamp` after changing one, so nobody's browser mixes the new page with an old file it had saved.
