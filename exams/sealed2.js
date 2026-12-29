'use strict';
/* Sealed before property cells, comparing and the room were built. */
/* how things connect: likeness and difference, on real things it knows and on made-up ones */
const has = (...w) => new RegExp(w.join('|'));
module.exports.COMPARE = [
  [[], 'how is a shark like a whale?', has('ocean', 'swim', 'water', 'animal')], [[], 'what do a rose and a tree have in common?', has('plant')],
  [[], 'how are a lion and a wolf alike?', has('hunt', 'animal', 'mammal')], [[], 'what is the difference between a cat and a dog?', has('meow', 'woof', 'fish', 'bones', 'climb', 'kitten', 'puppy', 'grey', 'brown', 'small', 'friendly')],
  [[], 'how is a penguin different from a bird?', has('fly', 'ice', 'black', 'fish', 'swim')], [[], 'what do ice and snow have in common?', has('cold')],
  [['a dak is a fish', 'the dak is red', 'the dak eats weeds', 'a mib is a fish', 'the mib is blue', 'the mib eats weeds'], 'what do a dak and a mib have in common?', has('fish', 'weeds')],
  [['a dak is a fish', 'the dak is red', 'the dak eats weeds', 'a mib is a fish', 'the mib is blue', 'the mib eats weeds'], 'what is the difference between a dak and a mib?', has('red', 'blue')],
  [['paulo is a baker', 'paulo likes jazz', 'rita is a pilot', 'rita likes jazz'], 'how are paulo and rita alike?', has('jazz')],
  [['paulo is a baker', 'paulo likes jazz', 'rita is a pilot', 'rita likes jazz'], 'how is paulo different from rita?', has('baker', 'pilot')],
  [[], 'which one is different, a cow, a horse or a rose?', has('rose')], [[], 'which one does not belong, a banana, an apple or a wolf?', has('wolf')],
  [[], 'which one is different, monday, friday or a duck?', has('duck')], [[], 'which one is different, a bee, a spider or milk?', has('milk')],
];
/* the room. Pairings kept out of every lesson, so these can only be solved by putting separate meanings together */
module.exports.NEVER_TOGETHER = [['red', 'cup'], ['blue', 'ball'], ['green', 'box'], ['yellow', 'star'], ['white', 'cone'], ['pink', 'ball'], ['blue', 'cone'], ['green', 'star']];
module.exports.ORDERS = [ // [verb, colour, thing]: verb and thing never practised together either
  ['push', 'red', 'cup'], ['take', 'blue', 'ball'], ['push', 'green', 'box'], ['go to', 'yellow', 'star'], ['take', 'white', 'cone'], ['kick', 'pink', 'ball'], ['go to', 'blue', 'cone'], ['kick', 'green', 'star'],
];
