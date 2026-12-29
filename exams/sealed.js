'use strict';
/* Written before v5 was built, and not run until it was finished.
   Each conversation is held with one brain, in order. [what I say, what counts as a sensible reply (null = not marked)] */
const no = /^(no|i do not know)/, idk = /do not know/;
const TALK = [
  [['my name is olga', null], ['i have a parrot', null], ['my parrot is called kiwi', null], ['kiwi likes seeds', null], ['what is my name?', /olga/], ['what does my parrot like?', /seeds/], ['what is it called?', /kiwi/], ['what does it like?', /seeds/], ['what did i just ask?', /what does it like|what does kiwi like/], ['can kiwi fly?', /^yes|can fly/]],
  [['the tram leaves at seven', null], ['when does it leave?', /seven/], ['why?', /told me|said|because/], ['what are we talking about?', /tram/], ['tell me more', /tram|vehicle|rails/]],
  [['tarik is a dentist', null], ['where does he work?', /clinic/], ['what does he use?', /drill/], ['how do you know?', /tarik is a dentist|told me|dentist/], ['is he a fish?', no], ['who is a dentist?', /tarik/]],
  [['the scissors are in the drawer', null], ['where are the scissors?', /drawer/], ['the drawer is in the kitchen', null], ['are the scissors in the kitchen?', /^yes/], ['the scissors are on the shelf now', null], ['where are they?', /shelf/]],
  [['my brother is called nuno', null], ['nuno is a sailor', null], ['what is my brother?', /sailor/], ['where does my brother work?', /ship/], ['what did i say about nuno?', /sailor|brother/], ['what is my brother called?', /nuno/]],
  [['what is a zebra?', /mammal|animal/], ['where does it live?', /savanna/], ['what does it eat?', /grass/], ['what about the lion?', /lion/], ['what color is it?', /gold/]],
  [['what is a glimmerfish?', idk], ['a glimmerfish is a fish', null], ['what is a glimmerfish?', /fish/], ['does it swim?', /yes|swim/], ['what did you just say?', /./]],
];
/* four chains of each shape. Shapes marked practised:false never appear in any lesson, with any words */
const N = ['bodil', 'casimir', 'delphine', 'eskil', 'fabrizio', 'greta', 'hamza', 'ingrid'];
const SHAPES = {
  'inside something inside something': { items: [['spoon', 'bowl', 'sink'], ['ticket', 'wallet', 'jacket'], ['marble', 'pouch', 'chest'], ['stamp', 'envelope', 'satchel'], ['button', 'tin', 'closet'], ['whistle', 'locker', 'gym']].map(([a, b, c]) => [[`the ${a} is in the ${b}`, `the ${b} is in the ${c}`, `the ${a} is new`], `is the ${a} in the ${c}`, /^yes/]).concat([['spoon', 'bowl', 'sink'], ['ticket', 'wallet', 'jacket'], ['marble', 'pouch', 'chest']].map(([a, b, c]) => [[`the ${a} is in the ${b}`, `the ${b} is in the ${c}`], `is the ${c} in the ${a}`, no])) },
  'older than, older than': { items: N.map((a, i) => { const b = N[(i + 3) % 8], c = N[(i + 5) % 8], up = i % 2; return [[`${a} is older than ${b}`, `${b} is older than ${c}`], up ? `is ${a} older than ${c}` : `is ${c} older than ${a}`, up ? /^yes/ : /^no/]; }) },
  'called, then a fact': { items: [['cousin', 'pascal', 'paints', 'boats', 'paint'], ['teacher', 'ludmila', 'collects', 'maps', 'collect'], ['neighbor', 'otis', 'grows', 'onions', 'grow'], ['uncle', 'bruno', 'repairs', 'radios', 'repair'], ['friend', 'saskia', 'writes', 'songs', 'write'], ['boss', 'igor', 'hates', 'mondays', 'hate']].map(([k, n, v, o, q]) => [[`my ${k} is called ${n}`, `${n} ${v} ${o}`, `${n} has a cat`], `what does my ${k} ${q}`, new RegExp(o)]) },
  'belongs to, lives in': { items: [['boat', 'arvid', 'narvik'], ['shop', 'beatriz', 'evora'], ['van', 'cyril', 'dijon'], ['piano', 'dagny', 'tromso'], ['truck', 'emil', 'lodz'], ['bakery', 'fumiko', 'kobe']].map(([t, n, c]) => [[`the ${t} belongs to ${n}`, `${n} lives in ${c}`, `the ${t} is red`], `where does the owner of the ${t} live`, new RegExp(c)]) },
  'made of, then a fact': { items: [['crown', 'florium', 'heavy'], ['cloak', 'velsk', 'soft'], ['door', 'karst', 'cold'], ['lamp', 'glimm', 'bright'], ['spoon', 'tavel', 'smooth'], ['bench', 'ormwood', 'hard']].map(([t, m, p]) => [[`the ${t} is made of ${m}`, `${m} is ${p}`, `the ${t} is old`], `is the ${t} ${p}`, /^yes/]) },
  'traps: a link that proves nothing': { items: [[['bodil has a cat', 'the cat eats fish'], 'what does bodil eat', no], [['eskil likes tea', 'tea is brown'], 'what color is eskil', no], [['greta has a horse', 'the horse lives in the stable'], 'where does greta live', no], [['hamza likes lemons', 'a lemon is sour'], 'is hamza sour', no], [['ingrid has a parrot', 'a parrot can fly'], 'can ingrid fly', no], [['casimir likes frogs', 'the frog is green'], 'what color is casimir', no]] },
};
module.exports = { TALK, SHAPES };
