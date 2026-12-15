const fs=require("node:fs"),assert=require("node:assert/strict"),vm=require("node:vm");
const ctx=vm.createContext({entries:require("./words.json")});
vm.runInContext(fs.readFileSync(__dirname+"/language.js","utf8")+"\ndictionary=new Map(Object.entries(entries));",ctx);
for(const word of Object.keys(ctx.entries)){
 const {result,words}=ctx.convertToGanglanden(word);
 assert.match(result,/^[a-z]+$/,word);
 assert.ok(words[0].parts.every(Boolean),word);
}
for(const [source,target] of Object.entries({
 "I love eating tacos with my friends.":"I veloen eatening cotaens thiwen mi nesdefrens.",
 "cat dog school fish you the friend":"tacen goden looschen shifen yuoen enthe nesdefren",
 "banana computer calculator":"nanabaen terpucomen torculacalen",
 "play playing played running":"yaplen yaplening yaplened nurrening",
 "buses boxes cities":"subens xobens tyciens"
}))assert.equal(ctx.convertToGanglanden(source).result,target);
console.log("Passed dictionary and example checks");
