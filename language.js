const fixedParts = {
  calculator: ["cal", "cu", "la", "tor"], love: ["lo", "ve"], taco: ["ta", "co"], hello: ["hel", "lo"], banana: ["ba", "na", "na"],
  apple: ["ap", "ple"], little: ["lit", "tle"], people: ["peo", "ple"],
  table: ["ta", "ble"], water: ["wa", "ter"], happy: ["hap", "py"],
  music: ["mu", "sic"], pizza: ["piz", "za"], amazing: ["a", "ma", "zing"],
  computer: ["com", "pu", "ter"], tomorrow: ["to", "mor", "row"],
  beautiful: ["beau", "ti", "ful"], interesting: ["in", "ter", "est", "ing"],
  every: ["ev", "ery"], business: ["busi", "ness"], science: ["sci", "ence"],
  quiet: ["qui", "et"], going: ["go", "ing"], poem: ["po", "em"],
  ganglanden: ["gang", "land", "en"],
};

const singleSyllables = new Set([
  "one", "once", "sure", "queue", "quite", "fire", "hour", "our", "world",
  "friend", "friends", "played", "loved", "laughed", "walked", "watched", "tired",
  "you're", "we're", "they're", "he's", "she's", "we've",
]);

function findParts(word) {
  if (Object.hasOwn(fixedParts, word)) return fixedParts[word];
  if (singleSyllables.has(word) || word.includes("'")) return [word];
  const marked = word.replace(/qu/g, "qw");
  const nuclei = [...marked.matchAll(/[aeiou]+|(?<![aeiou])y(?![aeiou])/g)];
  const last = nuclei.at(-1);
  if (last?.[0] === "e" && word.length > 3 && last.index === word.length - 1 && !/[^aeiouy]le$/.test(word)) nuclei.pop();
  if (/[^td]ed$/.test(word) && nuclei.at(-1)?.index === word.length - 2) nuclei.pop();
  if (nuclei.length < 2) return [word];

  const parts = [];
  let start = 0;
  for (let index = 1; index < nuclei.length; index += 1) {
    const previous = nuclei[index - 1];
    const next = nuclei[index];
    const gapStart = previous.index + previous[0].length;
    const gap = marked.slice(gapStart, next.index);
    const onset = gap.match(/(?:ch|sh|th|ph|wh|qw|[bcdgkpt]r|[bcfgps]l)$/)?.[0] || gap.slice(-1);
    const split = next.index - onset.length;
    parts.push(word.slice(start, split));
    start = split;
  }
  parts.push(word.slice(start));
  return parts;
}

const special = {
  i: ["i", "Keep the single letter."],
  a: ["a", "Keep the single letter."],
  my: ["mi", "Use the short form mi."],
  the: ["enthe", "The is too short for a natural swap. Put en first."],
  you: ["yuoen", "Keep y and swap the vowels to get yuo, then add en."],
  friend: ["nesdefren", "Use the special pronunciation nesdefren for friend."],
  eat: ["eaten", "Keep eat together and add en."],
  run: ["nurren", "Move n to the front and double r for the spelling nurren."],
};
const wholeWords = new Set("is as us his has was this yes plus news always its thus red bed need seed feed speed read sing bring king ring thing spring string wing morning evening something nothing everything anything building during ceiling".split(" "));
const silentE = new Set("love like make take come have write ride dance move live hope use bake give drive smile save change arrive skate name close face".split(" "));

function separateEnding(word) {
  if (wholeWords.has(word) || Object.hasOwn(fixedParts, word) && word !== "going" || word.includes("'")) {
    return { base: word, ending: "" };
  }
  if (word.length > 3 && /[^sui]s$/.test(word)) {
    if (/[^aeiou]ies$/.test(word)) return {base: word.slice(0,-3)+"y", ending:"s"};
    const trim = /(?:ch|sh|ss|x|zz)es$/.test(word) ? 2 : 1;
    return {base:word.slice(0,-trim), ending:"s"};
  }
  const ending = word.match(/^.{2,}?(ing|ed)$/)?.[1];
  if (!ending) return {base:word, ending:""};
  let base = word.slice(0,-ending.length);
  if (silentE.has(base+"e")) base += "e";
  else if (/([bdgmnprt])\1$/.test(base)) base = base.slice(0,-1);
  else if (ending === "ed" && base.endsWith("i")) base = base.slice(0,-1)+"y";
  return {base, ending};
}

function swapEnds(parts) {
  return parts.length > 1 ? [parts.at(-1), ...parts.slice(1, -1), parts[0]] : parts;
}

function baseTranslation(base) {
  if (Object.hasOwn(special, base)) {
    const [text, explanation] = special[base];
    return {parts:[base], swapped:[text], text, explanation, rule:"Special spelling"};
  }
  let parts = findParts(base);
  const short = parts.length === 1 || base === "love";
  if (parts.length === 1) {
    const groups = base.match(/^([^aeiou]+)([aeiou]+)([^aeiou]+)$/);
    if (groups) parts = groups.slice(1);
    else if (/^[^aeiou]+[aeiou][^aeiou]e$/.test(base)) parts = [base.slice(0,-2),base.slice(-2)];
    else {
      const text = base.length === 1 ? base : "en"+base;
      return {parts:[base], swapped:[text], text, rule:"Short word", explanation:base.length === 1 ? "Keep the single letter." : "There are no clear outer sounds to swap. Put en first."};
    }
  }
  const swapped = swapEnds(parts);
  const rule = short ? "Sound swap" : "Syllable swap";
  const middle = parts.length > 2 ? " Keep the middle in place." : "";
  const explanation = "Swap the outside "+(short ? "sounds" : "syllables")+" ("+parts.join(" · ")+" → "+swapped.join(" · ")+")."+middle+" Add en.";
  return {parts, swapped, text:swapped.join("")+"en", rule, explanation, addEn:true};
}

function convertToGanglanden(sentence) {
  const words = [];
  const result = sentence.replace(/[A-Za-z]+(?:['’][A-Za-z]+)*/g, source => {
    const {base, ending} = separateEnding(source.toLowerCase().replace(/’/g, "'"));
    const translation = baseTranslation(base);
    let output = translation.text + ending;
    if (source.length > 1 && source === source.toUpperCase()) output = output.toUpperCase();
    else if (/^[A-Z]/.test(source)) output = output[0].toUpperCase()+output.slice(1);
    const explanation = translation.explanation + (ending ? " Translate "+base+" first, then attach -"+ending+" to "+translation.text+"." : "");
    words.push({...translation, source, output, ending, explanation});
    return output;
  });
  return {sentence, result, words};
}