const fixedParts = {
  taco: ["ta", "co"], hello: ["hel", "lo"], banana: ["ba", "na", "na"],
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

function splitSingle(word) {
  const beginning = word.match(/^[^aeiouy']+|^y(?=[aeiou])/)?.[0] || "";
  if (beginning && beginning.length < word.length) return [beginning, word.slice(beginning.length)];
  // With no opening consonant, swap the ending consonants with the vowel.
  const ending = word.match(/[^aeiouy']+$/)?.[0] || "";
  return ending && ending.length < word.length
    ? [word.slice(0, -ending.length), ending]
    : [word];
}

function swapEnds(parts) {
  return parts.length > 1 ? [parts.at(-1), ...parts.slice(1, -1), parts[0]] : parts;
}

function spellTheSound(swapped) {
  return swapped.replace(/c$/, "k").replace(/ph$/, "f").replace(/qu$/, "kw");
}

function matchCase(source, result) {
  if (source.length > 1 && source === source.toUpperCase()) return result.toUpperCase();
  if (/^[A-Z]/.test(source)) return result.charAt(0).toUpperCase() + result.slice(1);
  return result;
}

function convertToGanglanden(sentence) {
  const words = [];
  const result = sentence.replace(/[A-Za-z]+(?:['’][A-Za-z]+)*/g, source => {
    const word = source.toLowerCase().replace(/’/g, "'");
    const syllables = findParts(word);
    const single = syllables.length === 1;
    const parts = single ? splitSingle(word) : syllables;
    const swapped = swapEnds(parts);
    const spelling = single ? spellTheSound(swapped.join("")) : swapped.join("") + "en";
    const output = matchCase(source, spelling);
    words.push({ source, parts, swapped, output, single });
    return output;
  });
  return { sentence, result, words };
}
