const C = window.Cryptogram;
const W = window.CryptogramWords;
const STORAGE_KEY = "cryptogram";
const HISTORY_LIMIT = 200;
const limits = {
  solveMs: 12000, // stop searching after this long and use the best so far
  sliceMs: 30,    // search this long between screen updates
  maxNodes: 400000,
};

const $ = (id) => document.getElementById(id);
const puzzleEl = $("puzzle");
const boardEl = $("board");
const statusEl = $("status");
const usedEl = $("used");

/* ---------- state ---------- */

const saved = Playset.store.read(STORAGE_KEY) || {};
let state = C.normalize(saved.state); // the puzzle, and the letters found: see C.normalize
const history = Playset.store.history(HISTORY_LIMIT, saved.history, C.normalize);
let hints = saved.hints !== false; // Solve, and the next letter with its reason
let again = saved.again === true;  // Auto goes on to another puzzle
let setup = saved.setup === true;  // typing in a puzzle, rather than playing it
let dict = null;
let answers = [];       // the solver's readings of a puzzle typed in, for the letters so far: [{ key, cost }]
let answerIndex = 0;
let complete = true;    // whether the last search looked at everything
let paging = false;     // the board shows one of them whole, so the arrows can step through
let solving = null;     // { stop, started, nodes } while a search runs
let message = "";       // a one-off note in the status line
let latest = "";        // the letter the last step showed, to point it out

/** Drop the search and whatever it found: the puzzle or its letters have changed. */
function forget() {
  solving = null;
  answers = [];
  answerIndex = 0;
  paging = false;
}

const save = () => Playset.store.write(STORAGE_KEY, { state, history: history.list, hints, again, setup }, { shrink: () => history.halve() });

/** Make a move, which Undo can take back. */
function change(next) {
  history.push(state);
  state = { ...state, ...next };
  message = latest = "";
}

const letterOf = (c) => state.guesses[c] || state.solved[c] || "";
const known = () => ({ ...state.solved, ...state.guesses });
const currentKey = () => C.keyFrom(known());

/** Every letter in, with none used twice: and right, when the page made the puzzle. */
function finished() {
  const letters = C.lettersOf(state.text), key = currentKey();
  if (setup || !letters.length || letters.some((c) => !letterOf(c)) || C.clashes(key).size) return false;
  return !state.key || letters.every((c) => letterOf(c) === at(state.key, c));
}
const at = (key, c) => key[C.ALPHABET.indexOf(c)];

/* ---------- the board ---------- */

let builtFor = null;
/** Lay out the puzzle as tiles: a box for the answer over each cipher letter. */
function buildBoard() {
  if (builtFor === state.text) return;
  builtFor = state.text;
  boardEl.textContent = "";
  const text = C.clean(state.text);
  for (const chunk of text.split(/\s+/)) {
    if (!chunk) continue;
    const word = document.createElement("div");
    word.className = "word";
    for (const ch of chunk) {
      const tile = document.createElement("div");
      if (ch >= "A" && ch <= "Z") {
        tile.className = "tile";
        const input = document.createElement("input");
        input.className = "plain";
        input.dataset.c = ch;
        input.maxLength = 2;
        input.autocomplete = "off";
        input.spellcheck = false;
        input.setAttribute("autocapitalize", "characters");
        input.setAttribute("aria-label", "Letter " + ch);
        const cipher = document.createElement("span");
        cipher.className = "cipher";
        cipher.textContent = ch;
        tile.append(input, cipher);
      } else {
        tile.className = "tile punct";
        tile.textContent = ch;
      }
      word.appendChild(tile);
    }
    boardEl.appendChild(word);
  }
}


/** Show the letters, anything that breaks the rules, and the controls. */
function render() {
  buildBoard();
  const letters = C.lettersOf(state.text), key = setup ? C.BLANK_KEY : currentKey(), done = finished();
  const clashes = C.clashes(key);
  const selves = state.allowSelf ? [] : C.selfMapped(key);
  for (const input of boxes()) {
    const c = input.dataset.c;
    const p = setup ? "" : letterOf(c);
    if (input.value !== p.toUpperCase()) input.value = p.toUpperCase();
    input.readOnly = setup;
    input.tabIndex = setup ? -1 : 0;
    input.classList.toggle("solver", !state.guesses[c] && !!state.solved[c]);
    input.classList.toggle("clash", !!p && clashes.has(p));
    input.classList.toggle("self", selves.includes(c));
    input.classList.toggle("is-new", c === latest);
  }

  const full = !setup && letters.length > 0 && letters.every(letterOf);
  let text = "";
  if (solving) text = "Thinking… (" + solving.nodes.toLocaleString() + " steps)";
  else if (message) text = message;
  else if (clashes.size) text = "Two letters can't stand for the same letter: " + [...clashes].join(", ").toUpperCase() + ".";
  else if (selves.length) text = "By the usual rules no letter stands for itself: " + selves.join(", ") + ".";
  else if (setup) text = letters.length ? "Ready. Pick Play to work it out, or tap Solve." : "";
  else if (done) text = !state.key ? (Object.keys(state.solved).length ? "Here's a reading that fits." : "Every letter is in.") : Object.keys(state.solved).length ? "Solved." : "You solved it!";
  else if (full) text = "Every letter is in, but something isn't right yet.";
  statusEl.textContent = text;
  statusEl.className = "status" + (clashes.size || selves.length ? " warn" : "");
  statusEl.setAttribute("aria-live", auto.on ? "off" : "polite");

  const used = new Set(Object.values(known()));
  usedEl.innerHTML = [...C.ALPHABET].map((c) => `<span${used.has(c.toLowerCase()) ? ' class="is-used"' : ""}>${c}</span>`).join("");
  usedEl.setAttribute("aria-label", used.size ? "Letters used: " + [...used].sort().join(", ").toUpperCase() : "No letters used yet");

  document.querySelectorAll("[data-for]").forEach((el) => { el.hidden = el.dataset.for !== (setup ? "setup" : "play"); });
  $("modes").querySelectorAll("[data-mode]").forEach((b) => b.setAttribute("aria-checked", String((b.dataset.mode === "setup") === setup)));
  if (puzzleEl.value !== state.text) puzzleEl.value = state.text;
  const ready = letters.length > 0 && (dict || state.key);
  $("solve").hidden = !hints && !setup;
  $("solve").textContent = solving ? "Stop" : "Solve";
  $("solve").disabled = !solving && (!ready || done);
  $("step").hidden = !hints;
  $("step").disabled = !ready || done || !!solving;
  $("allow-self").checked = state.allowSelf;
  $("hints").checked = hints;
  $("again").checked = again;
  $("undo").disabled = !history.canUndo();
  $("clear").textContent = setup ? "Clear" : "Start over";
  $("clear").disabled = setup ? !state.text : !Object.keys(known()).length;

  $("answers").hidden = !paging || answers.length < 2 || !!solving || setup;
  if (answers.length) {
    $("answer-label").textContent = "Answer " + (answerIndex + 1) + " of " + answers.length +
      (answerIndex === 0 ? " (likeliest)" : "") + (complete ? "" : " · stopped early");
  }
  if (!auto.on || done) save(); // (it saves when it stops, too)
}

/* ---------- changing letters ---------- */

function setLetter(c, p) {
  auto.stop();
  if (p === (state.guesses[c] || "") && !state.solved[c]) return render();
  const guesses = { ...state.guesses }, solved = { ...state.solved };
  delete guesses[c];
  delete solved[c];
  if (p) {
    guesses[c] = p;
    // A solver letter that now clashes with this one gives way.
    for (const [sc, sp] of Object.entries(solved)) if (sp === p) delete solved[sc];
  }
  forget();
  change({ guesses, solved });
  render();
}

const boxes = () => [...boardEl.querySelectorAll("input.plain")];

/** Move to the next box that still needs a letter. */
function focusNext(from) {
  const inputs = boxes();
  const start = inputs.indexOf(from);
  if (start < 0) return;
  for (let k = 1; k <= inputs.length; k++) {
    const next = inputs[(start + k) % inputs.length];
    if (!letterOf(next.dataset.c)) { next.focus(); return; }
  }
}

function onLetterInput(e) {
  const input = e.target;
  if (!input.matches("input.plain") || setup) return;
  const typed = input.value.replace(/[^a-z]/gi, "");
  // Usually the last letter is the new one, unless it was typed in front of the old one.
  const old = letterOf(input.dataset.c);
  const p = (typed.length === 2 && typed[1].toLowerCase() === old ? typed[0] : typed.slice(-1)).toLowerCase();
  setLetter(input.dataset.c, p);
  if (p) focusNext(input);
}

function onLetterKey(e) {
  const input = e.target;
  if (!input.matches("input.plain") || setup) return;
  const inputs = boxes();
  const i = inputs.indexOf(input);
  if (e.key === "ArrowRight" && i < inputs.length - 1) { e.preventDefault(); inputs[i + 1].focus(); }
  else if (e.key === "ArrowLeft" && i > 0) { e.preventDefault(); inputs[i - 1].focus(); }
  else if (e.key === "Backspace" && !input.value && i > 0) { e.preventDefault(); inputs[i - 1].focus(); }
}

/* ---------- hints ---------- */

/** Work out the readings of a puzzle typed in, in short slices so the page keeps responding, then go on. */
function work(then) {
  setup = false;
  if (state.key || answers.length) return then();
  if (!dict) return undefined;
  const fixed = { ...state.guesses };
  const key = C.keyFrom(fixed);
  if (C.clashes(key).size || (!state.allowSelf && C.selfMapped(key).length)) {
    message = "Fix the letters marked in red first.";
    auto.stop();
    return render();
  }
  const run = { stop: false, started: performance.now(), nodes: 0 };
  solving = run;
  message = "";
  const steps = C.solveSteps(state.text, {
    dict, fixed, allowSelf: state.allowSelf, maxNodes: limits.maxNodes,
    shouldStop: () => run.stop || performance.now() - run.started > limits.solveMs,
  });
  render();
  const slice = () => {
    if (solving !== run) return; // canceled
    const until = performance.now() + limits.sliceMs;
    let step;
    try {
      do { step = steps.next(); } while (!step.done && performance.now() < until);
    } catch (err) {
      step = { done: true, value: { solutions: [], complete: false, error: "failed" } };
    }
    if (!step.done) {
      run.nodes = step.value.nodes;
      render();
      return void setTimeout(slice, 0);
    }
    solving = null;
    const result = step.value;
    answers = result.solutions || [];
    complete = !!result.complete;
    answerIndex = 0;
    if (answers.length) return void then();
    message = result.error === "failed" ? "Something went wrong while solving." : "No answer found with these letters.";
    auto.stop();
    render();
  };
  setTimeout(slice, 0);
  return undefined;
}

/** The key that reads the puzzle: the real one, or the solver's likeliest. */
const answer = () => state.key || answers[answerIndex].key;
const wrongOnes = () => Object.keys(state.guesses).filter((c) => state.guesses[c] !== at(answer(), c));

/** Fill in every letter left, putting right any that were wrong. */
function fillAll() {
  const key = answer(), guesses = { ...state.guesses }, solved = {};
  for (const c of wrongOnes()) delete guesses[c];
  for (const c of C.lettersOf(state.text)) if (!guesses[c] && at(key, c) !== ".") solved[c] = at(key, c);
  return { guesses, solved };
}
function solve() {
  if (solving) { solving.stop = true; return; } // stop early, with the best so far
  work(() => {
    change(fillAll());
    paging = !state.key;
    render();
  });
}

/** Another of the readings; letters typed in stay as they are. */
function showAnswer(i) {
  if (!answers.length) return;
  answerIndex = (i + answers.length) % answers.length;
  state = { ...state, ...fillAll() };
  message = latest = "";
  render();
}

/** One more letter, and why; or first, take off any that aren't right. */
function step() {
  work(() => {
    const wrong = wrongOnes();
    if (wrong.length) {
      const guesses = { ...state.guesses }, was = guesses[wrong[0]].toUpperCase();
      for (const c of wrong) delete guesses[c];
      change({ guesses });
      message = (wrong.length === 1 ? `${wrong[0]} isn't ${was}, so it's gone.` : `${wrong.length} of your letters aren't right, so they're gone.`) + ` Undo brings ${wrong.length === 1 ? "it" : "them"} back.`;
      return render();
    }
    const s = C.next(state.text, known(), answer());
    if (s) {
      change({ solved: { ...state.solved, [s.c]: s.p } });
      latest = s.c;
      message = `${s.c} is ${s.p.toUpperCase()}. ${s.why}`;
    }
    return render();
  });
}

const auto = Playset.autoplay($("auto"), {
  rate: () => window.AnimationSpeed?.rate() ?? 1,
  step() {
    if (solving) return 60;
    if (finished()) return undefined;
    step();
    return solving ? 60 : finished() ? undefined : 900;
  },
  again: () => again && finished(),
  restart: () => newExample(),
  pause: 4000, // (time to read it)
  onChange(on) {
    if (on && (!C.lettersOf(state.text).length || finished())) newExample();
    else { if (on) setup = false; render(); }
  },
});

/* ---------- puzzles ---------- */

let lastQuote = null;

/** A saying, scrambled with a random key in which no letter stands for itself. */
function newExample() {
  const quote = Playset.random.another(W.QUOTES, lastQuote);
  lastQuote = quote;
  const plain = quote.text + (quote.by ? " — " + quote.by : ""), key = C.randomKey();
  forget();
  change({ text: C.encrypt(plain, key).toUpperCase(), key, guesses: {}, solved: {}, allowSelf: false });
  setup = false;
  render();
}

/* ---------- start ---------- */

puzzleEl.addEventListener("input", () => {
  auto.stop();
  forget();
  change({ text: puzzleEl.value.slice(0, 2000), key: "", guesses: {}, solved: {} });
  render();
});
boardEl.addEventListener("input", onLetterInput);
boardEl.addEventListener("keydown", onLetterKey);
boardEl.addEventListener("focusin", (e) => { if (e.target.matches("input.plain")) e.target.select(); });
$("solve").addEventListener("click", () => { auto.stop(); solve(); });
$("step").addEventListener("click", () => { auto.stop(); step(); });
$("random").addEventListener("click", () => {
  const on = auto.on;
  auto.stop();
  newExample();
  if (on) auto.start();
});
$("undo").addEventListener("click", () => {
  if (!history.canUndo()) return;
  auto.stop();
  forget();
  state = history.undo();
  message = latest = "";
  render();
});
$("clear").addEventListener("click", () => {
  auto.stop();
  forget();
  change(setup ? { text: "", key: "", guesses: {}, solved: {} } : { guesses: {}, solved: {} });
  render();
  if (setup) puzzleEl.focus();
});
$("modes").addEventListener("click", (e) => {
  const b = e.target.closest("[data-mode]");
  if (!b || (b.dataset.mode === "setup") === setup) return;
  auto.stop();
  forget();
  setup = !setup;
  message = latest = "";
  render();
});
$("prev").addEventListener("click", () => showAnswer(answerIndex - 1));
$("next").addEventListener("click", () => showAnswer(answerIndex + 1));
$("hints").addEventListener("change", (e) => { hints = e.target.checked; latest = message = ""; render(); });
$("again").addEventListener("change", (e) => { again = e.target.checked; save(); });
$("allow-self").addEventListener("change", (e) => {
  forget();
  change({ allowSelf: e.target.checked });
  render();
});
addEventListener("pagehide", save);

if (!setup && !C.lettersOf(state.text).length) { newExample(); history.undo(); } // there's always one to play
else render();

// Unpacking the word lists takes a moment: let the page show first.
setTimeout(() => {
  try {
    dict = C.buildDictionary({
      all: AnnaGram.list("all"),
      ranked: AnnaGram.list("common"),
      contractions: W.CONTRACTIONS,
      pairs: W.PAIRS,
    });
  } catch (e) {
    if (!state.key) message = "The word lists didn't load, so Solve can't work.";
  }
  render();
}, 30);

window.CryptogramApp = {
  limits, solve, step, showAnswer, newExample, auto,
  get state() { return state; },
  get dict() { return dict; },
  get answers() { return answers; },
  get answerIndex() { return answerIndex; },
  get solving() { return !!solving; },
  get finished() { return finished(); },
  get message() { return message; },
};
