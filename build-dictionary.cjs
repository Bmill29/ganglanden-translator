// Usage: node build-dictionary.cjs path/to/cmudict.dict
const fs = require("node:fs");
const phones = new Map();
for (const line of fs.readFileSync(process.argv[2],"utf8").split(/\r?\n/)) {
  const [word,...sounds] = line.split(" #")[0].trim().split(/\s+/);
  if (/^[a-z]+$/.test(word)) phones.set(word,sounds.join(" ").replace(/\d/g,""));
}
const entries = Object.create(null);
for (const [word,sound] of phones) {
  const count = sound.split(" ").filter(p=>/^[AEIOU]/.test(p)).length;
  if (!count) continue;
  entries[word] = count;
  const suffix = word.match(/(ing|ed|s)$/)?.[0];
  if (!suffix || word.length<4) continue;
  const stem = word.slice(0,-suffix.length);
  const candidates = [stem];
  if (suffix==="s") {
    if (/(ch|sh|ss|zz|x|s|o)es$/.test(word)) candidates.unshift(stem.slice(0,-1));
    if (/ies$/.test(word)) candidates.push(stem.slice(0,-2)+"y");
  } else {
    if (/(.)\1$/.test(stem)) candidates.push(stem.slice(0,-1));
    if (suffix==="ed" && stem.endsWith("i")) candidates.unshift(stem.slice(0,-1)+"y");
    candidates.push(stem+"e");
  }
  const tail = {s:/^(?:IH |AH )?[SZ]$/,ing:/^IH NG$/,ed:/^(?:IH |AH )?[DT]$/}[suffix];
  for (const base of candidates) {
    const prefix=phones.get(base)+" ";
    if (base.length>=2 && sound.startsWith(prefix) && tail.test(sound.slice(prefix.length))) {
      entries[word]=[count,base,suffix];
      break;
    }
  }
}
fs.writeFileSync(__dirname+"/words.json",JSON.stringify(entries));
console.log(Object.keys(entries).length);
