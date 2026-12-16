const $ = id => document.getElementById(id);
const examples = ["I love eating tacos with my friends.", "Thank you! I love you.", "21 tacos, 42 friends.", "I already love my dog.", "Cat, dog, school, fish.", "Play, playing, played, running."];
const storageKey = "ganglanden-saved-v1";
let saved = [];
try {
  const stored = JSON.parse(localStorage.getItem(storageKey));
  if (Array.isArray(stored)) saved = stored.filter(value => typeof value === "string");
} catch {}

let current;
let nextExample = 1;
let activeTopic = "all";
let noticeTimeout;
let copyTimeout;
let reading = null;
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

function announce(text) {
  clearTimeout(noticeTimeout);
  $("notice").textContent = text;
  if (text) noticeTimeout = setTimeout(() => { $("notice").textContent = ""; }, 2700);
}

function resetCopy() {
  clearTimeout(copyTimeout);
  $("copy").classList.remove("confirmed");
  $("copy").querySelector("span").textContent = "Copy";
}

function stopReading() {
  if (!reading) return;
  reading = null;
  $("listen").querySelector("span").textContent = "Listen";
  $("listen").classList.remove("confirmed");
  speechSynthesis.cancel();
}

function makeBreakdown(word) {
  const parts = document.createElement("div");
  parts.className = "parts";
  function add(text, className) {
    const chip = document.createElement("span");
    chip.textContent = text;
    chip.className = className;
    parts.append(chip);
  }
  const last = word.parts.length - 1;
  const colors = word.parts.map((_, index) => {
    if (index === 0) return "start";
    if (index === last) return "end";
    return "middle";
  });
  word.parts.forEach((part, index) => add(part, colors[index]));
  if (last === 0 && word.parts[0] === word.text && !word.ending) return parts;
  add("→", "swap");
  const swappedColors = swapEnds(colors);
  word.swapped.forEach((part, index) => add(part, swappedColors[index]));
  if (word.suffix) add(word.suffix, "suffix");
  if (word.addEn) add("en", "suffix");
  if (word.ending) add(word.ending, "middle");
  return parts;
}
const topicButtons = Object.entries({ all: "All words", parts: "Syllables", sound: "Short words", verbs: "Verbs", phrases: "Expressions", numbers: "Numbers", endings: "Endings" }).map(([topic, text]) => {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = text;
  button.onclick = () => {
    activeTopic = topic;
    renderNotes();
  };
  $("topics").append(button);
  return { topic, button };
});

function renderNotes() {
  const words = current?.words || [];
  const breakdown = $("notes");
  const details = $("grammar-results");
  breakdown.replaceChildren();
  details.replaceChildren();
  for (const { topic, button } of topicButtons) button.setAttribute("aria-pressed", String(topic === activeTopic));
  for (const word of words) {
    const line = document.createElement("article");
    line.className = "note";
    const title = document.createElement("strong");
    title.textContent = word.source + " → " + word.output;
    line.append(title, makeBreakdown(word));
    breakdown.append(line);
    const topic = ({ Verb:"verbs", Expression:"phrases", "Borrowed word":"phrases", Number:"numbers", "Syllable swap":"parts" })[word.rule] || "sound";
    if (activeTopic === "endings" ? !word.ending : activeTopic !== "all" && activeTopic !== topic) continue;
    const item = document.createElement("article");
    item.className = "grammar-note";
    const heading = document.createElement("h3");
    const rule = document.createElement("small");
    const reason = document.createElement("p");
    rule.textContent = word.rule + (word.suffix ? " · -" + word.suffix : "") + (word.ending ? " · -" + word.ending : "");
    heading.textContent = word.source + " → " + word.output;
    reason.textContent = word.explanation;
    item.append(rule, heading, reason);
    details.append(item);
  }
  if (words.length && !details.childElementCount) {
    const empty = document.createElement("p");
    empty.className = "grammar-empty";
    empty.textContent = "No words match this rule in the current translation.";
    details.append(empty);
  }
}

function renderSaveState() {
  const isSaved = !!current && saved.includes(current.sentence);
  $("count").textContent = saved.length;
  $("count").hidden = saved.length === 0;
  $("save").setAttribute("aria-pressed", String(isSaved));
  $("save").querySelector("span").textContent = isSaved ? "Saved" : "Save";
}

function render() {
  stopReading();
  resetCopy();
  renderSaveState();
  $("result").textContent = current?.result || "";
  $("length").textContent = $("input").value.length + " / 500";
  $("go").disabled = !/[A-Za-z0-9]/.test($("input").value);
  for (const id of ["listen", "copy", "save"]) $(id).disabled = !current;
  document.querySelector(".notes").hidden = !current;
  renderNotes();
}

function showCard(translated) {
  const card = $("flashcard");
  card.classList.toggle("flipped", translated);
  card.firstElementChild.inert = translated;
  card.lastElementChild.inert = !translated;
  $("flip").hidden = !translated;
  $("go").hidden = translated;
}

$("flip").onclick = () => {
  const returnFocus = document.activeElement === $("flip");
  showCard(!$("flashcard").classList.contains("flipped"));
  if (returnFocus) $("go").focus({preventScroll:true});
};
$("flashcard").onclick = event => {
  if (current && !event.target.closest("button, textarea, label") && !getSelection()?.toString()) {
    showCard(!$("flashcard").classList.contains("flipped"));
  }
};

const themePreference = matchMedia("(prefers-color-scheme: dark)");
let chosenTheme;
try { chosenTheme = localStorage.getItem("ganglanden-theme"); } catch {}
function applyTheme() {
  const dark = (chosenTheme || (themePreference.matches ? "dark" : "light")) === "dark";
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  $("theme").setAttribute("aria-label", dark ? "Switch to light mode" : "Switch to dark mode");
  document.querySelector('meta[name="theme-color"]').content = dark ? "#112124" : "#f5f7f3";
}
$("theme").onclick = () => {
  chosenTheme = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  try { localStorage.setItem("ganglanden-theme", chosenTheme); } catch {}
  applyTheme();
};
themePreference.addEventListener("change", applyTheme);
applyTheme();

function translate(reveal = true) {
  const text = $("input").value.trim();
  if (!/[A-Za-z0-9]/.test(text)) return;
  current = convertToGanglanden(text);
  announce("");
  render();
  const moveFocus = reveal && [$("go"), $("input")].includes(document.activeElement);
  showCard(reveal);
  if (moveFocus) $("flip").focus({preventScroll:true});
  const output = $("result");
  output.classList.remove("animate");
  void output.offsetWidth;
  output.classList.add("animate");
  if (!reducedMotion.matches) {
    document.querySelectorAll(".tiles span").forEach((tile, index) => {
      tile.animate([
        { transform: "translateY(0)" },
        { transform: "translateY(-9px) rotate(-6deg)", offset: .4 },
        { transform: "translateY(0)" }
      ], { duration: 380, delay: index * 65, easing: "ease-out" });
    });
  }
}

function showGrammar(open) {
  $("breakdown-view").setAttribute("aria-pressed", String(!open));
  $("grammar-view").setAttribute("aria-pressed", String(open));
  $("notes").hidden = open;
  $("grammar-panel").hidden = !open;
}

function showSaved(open) {
  stopReading();
  announce("");
  $("work").hidden = open;
  $("library").hidden = !open;
  $("translator").setAttribute("aria-pressed", String(!open));
  $("saved").setAttribute("aria-pressed", String(open));
  const list = $("items");
  list.replaceChildren();
  if (open && !saved.length) list.textContent = "Select Save below a translation to keep it here.";
  for (const sentence of saved) {
    const entry = document.createElement("article");
    entry.className = "entry";
    const review = document.createElement("button");
    review.textContent = "Review";
    review.onclick = () => {
      $("input").value = sentence;
      showSaved(false);
      translate();
    };
    const heading = document.createElement("strong");
    heading.textContent = convertToGanglanden(sentence).result;
    const source = document.createElement("p");
    source.textContent = sentence;
    entry.append(review, heading, source);
    list.append(entry);
  }
}

$("go").onclick = () => translate();
$("input").onkeydown = event => {
  if ((event.ctrlKey || event.metaKey) && event.key === "Enter") translate();
};
$("input").oninput = () => {
  current = null;
  showCard(false);
  announce("");
  render();
};
$("clear").onclick = () => {
  $("input").value = "";
  $("input").oninput();
  $("input").focus();
};
$("example").onclick = () => {
  $("input").value = examples[nextExample];
  nextExample = (nextExample + 1) % examples.length;
  translate();
};
$("listen").onclick = () => {
  if (reading) return stopReading();
  if (!window.speechSynthesis) {
    announce("Audio is unavailable in this browser.");
    return;
  }
  const speech = new SpeechSynthesisUtterance(current.result);
  speech.lang = "en-US";
  speech.rate = .8;
  reading = speech;
  $("listen").querySelector("span").textContent = "Stop";
  $("listen").classList.add("confirmed");
  speech.onend = () => { if (reading === speech) stopReading(); };
  speech.onerror = () => {
    if (reading !== speech) return;
    stopReading();
    announce("Audio is unavailable in this browser.");
  };
  speechSynthesis.speak(speech);
};
$("copy").onclick = async () => {
  const requested = current;
  try {
    await navigator.clipboard.writeText(requested.result);
    if (requested !== current) return;
    resetCopy();
    $("copy").classList.add("confirmed");
    $("copy").querySelector("span").textContent = "Copied";
    copyTimeout = setTimeout(resetCopy, 1700);
  } catch {
    if (requested === current) announce("Select the translation to copy it.");
  }
};
$("save").onclick = () => {
  const sentence = current.sentence;
  const exists = saved.includes(sentence);
  saved = exists ? saved.filter(value => value !== sentence) : [sentence, ...saved];
  try {
    localStorage.setItem(storageKey, JSON.stringify(saved));
    announce(exists ? "Phrase removed." : "Phrase saved on this device.");
  } catch {
    announce("Saved phrases are available for this session.");
  }
  renderSaveState();
};
$("translator").onclick = () => showSaved(false);
$("saved").onclick = () => showSaved(true);
$("grammar-view").onclick = () => showGrammar(true);
$("breakdown-view").onclick = () => showGrammar(false);
$("input").value = examples[0];
translate(false);

const overlay = $("launch");
let introTimer;
let previousFocus;

function closeIntro() {
  if (overlay.hidden || overlay.classList.contains("closing")) return;
  clearTimeout(introTimer);
  overlay.classList.add("closing");
  document.body.classList.remove("showing-intro");
  document.querySelector("header").inert = document.querySelector("main").inert = false;
  previousFocus?.focus({preventScroll:true});
  setTimeout(() => { overlay.hidden = true; }, reducedMotion.matches ? 0 : 290);
}

function playIntro() {
  if (!overlay.hidden) return;
  stopReading();
  previousFocus = document.activeElement;
  overlay.classList.remove("closing");
  overlay.hidden = false;
  document.body.classList.add("showing-intro");
  document.querySelector("header").inert = document.querySelector("main").inert = true;
  $("skip-intro").focus({preventScroll:true});
  introTimer = setTimeout(closeIntro, 3250);
}

$("replay").onclick = playIntro;
$("skip-intro").onclick = closeIntro;
document.addEventListener("keydown", event => {
  if (event.key === "Escape") closeIntro();
});
if (!reducedMotion.matches) playIntro();
async function loadDictionary() {
  const status = $("dictionary-status");
  try {
    const response = await fetch("words.json?v=1");
    if (!response.ok) throw Error("Dictionary unavailable");
    dictionary = new Map(Object.entries(await response.json()));
    if (current) {
      current = convertToGanglanden(current.sentence);
      render();
    }
    status.textContent = "CMU pronunciation dictionary · " + dictionary.size.toLocaleString("en-US") + " words";
  } catch {
    status.textContent = "Dictionary unavailable · Using built-in rules";
  }
}
loadDictionary();

document.addEventListener("click", event => {
  const button = event.target.closest("button");
  if (!button || reducedMotion.matches || button.disabled) return;
  const target = button.hidden ? $("go").hidden ? $("flip") : $("go") : button;
  target.animate([
    { transform: "scale(.94)" },
    { transform: "scale(1.035)", offset: .6 },
    { transform: "scale(1)" }
  ], { duration: 280, easing: "ease-out" });
  const icon = target.querySelector("svg");
  if (icon && target.id !== "theme") {
    icon.animate([
      { transform: "rotate(-14deg) scale(.8)" },
      { transform: "rotate(8deg) scale(1.2)" },
      { transform: "none" }
    ], { duration: 360, easing: "ease-out" });
  }
});

