const $ = id => document.getElementById(id);
const examples = ["Taco, hello, cat!", "Happy little dog.", "I like banana pizza.", "Good morning, my friend."];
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
  if (last === 0) return parts;
  add("→", "swap");
  const swappedColors = swapEnds(colors);
  word.swapped.forEach((part, index) => add(part, swappedColors[index]));
  if (!word.single) add("en", "suffix");
  return parts;
}
const topicButtons = Object.entries({ all: "All words", parts: "Swap + en", sound: "One syllable" }).map(([topic, text]) => {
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
    if (activeTopic !== "all" && word.single !== (activeTopic === "sound")) continue;
    const item = document.createElement("article");
    item.className = "grammar-note";
    const heading = document.createElement("h3");
    const rule = document.createElement("small");
    const reason = document.createElement("p");
    rule.textContent = word.single ? "One syllable" : "Swap + en";
    heading.textContent = word.source + " → " + word.output;
    if (!word.single) {
      reason.textContent = "Swap the outside parts (" + word.parts.join(" · ") + " → " + word.swapped.join(" · ") + "), then add en.";
    } else if (word.parts.length === 1) {
      reason.textContent = "This word has no separate parts to swap, so its spelling stays the same.";
    } else {
      reason.textContent = "Swap the sound parts (" + word.parts.join(" · ") + " → " + word.swapped.join(" · ") + ") and spell the result without adding en.";
    }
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
  $("go").disabled = !/[A-Za-z]/.test($("input").value);
  for (const id of ["listen", "copy", "save"]) $(id).disabled = !current;
  document.querySelector(".notes").hidden = !current;
  renderNotes();
}

function translate() {
  const text = $("input").value.trim();
  if (!/[A-Za-z]/.test(text)) return;
  current = convertToGanglanden(text);
  announce("");
  render();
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

$("go").onclick = translate;
$("input").onkeydown = event => {
  if ((event.ctrlKey || event.metaKey) && event.key === "Enter") translate();
};
$("input").oninput = () => {
  current = null;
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
translate();

if (!reducedMotion.matches) {
  const overlay = $("launch");
  const header = document.querySelector("header");
  const main = document.querySelector("main");

  function closeIntro() {
    if (overlay.classList.contains("closing")) return;
    clearTimeout(timeout);
    overlay.classList.add("closing");
    header.inert = main.inert = false;
    setTimeout(() => { overlay.hidden = true; }, 200);
  }

  overlay.hidden = false;
  header.inert = main.inert = true;
  $("skip-intro").onclick = closeIntro;
  const timeout = setTimeout(closeIntro, 1350);
}
