'use strict';
/* Teach new facts, silence the hippocampus, and ask. Does sleeping first change what survives?
   node scripts/amnesia.js [v1|v2|v3|v4|v5] */
const { engine, trained } = require('./load.js'), v = process.argv[2] || 'v5', { Brain } = engine(v), go = Brain.finish, bytes = trained(v), say = (x, s) => go(x.deep && x.converse ? x.converse(s) : x.turn(s));
const FACTS = [['wizard', 'lives in the', 'castle', 'where does the wizard live'], ['dragon', 'eats', 'rocks', 'what does the dragon eat'], ['goblin', 'hides', 'gems', 'what does the goblin hide'], ['pirate', 'steals', 'ships', 'what does the pirate steal'], ['ninja', 'loves', 'shadows', 'what does the ninja love'], ['witch', 'brews', 'potions', 'what does the witch brew'], ['giant', 'breaks', 'towers', 'what does the giant break'], ['fairy', 'grants', 'wishes', 'what does the fairy grant'], ['troll', 'guards', 'bridges', 'what does the troll guard'], ['mermaid', 'collects', 'pearls', 'what does the mermaid collect'], ['ghost', 'wears', 'sheets', 'what does the ghost wear'], ['robot', 'paints', 'fences', 'what does the robot paint']];
function trial(replays, silenced, teachSilenced) {
  const x = Brain.load(bytes); if (teachSilenced) x.R.hip.loss = 1;
  for (const [n, verb, o] of FACTS) say(x, `the ${n} ${verb} ${o}`);
  x.R.hip.loss = 0; if (replays) go(x.sleep(replays, { fresh: true })); x.R.hip.loss = silenced ? 1 : 0;
  return FACTS.filter(([, , o, q]) => say(x, q + "?").text.split(/[ .,?]+/).includes(o)).length + '/' + FACTS.length;
}
module.exports = { trial };
if (require.main === module) for (const [name, ...a] of [['Hippocampus working', 0, false], ['Silenced straight after learning', 0, true], ['Slept (200 replays), then silenced', 200, true], ['Slept (400 replays), then silenced', 400, true], ['Silenced while being taught', 0, false, true]]) console.log(name.padEnd(38), trial(...a));
