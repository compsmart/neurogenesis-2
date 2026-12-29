/* What the brain is raised on. Facts are sentences it hears; talk is call-and-response; quiz is what it is asked. */
(function (root) {
'use strict';
const animals = [ // name, sound, food, home, can, cannot, colour, size, baby
  ['cat', 'meow', 'fish', 'house', 'climb', 'fly', 'grey', 'small', 'kitten'],
  ['dog', 'woof', 'bones', 'house', 'run', 'fly', 'brown', 'friendly', 'puppy'],
  ['cow', 'moo', 'grass', 'farm', 'walk', 'fly', 'white', 'big', 'calf'],
  ['pig', 'oink', 'corn', 'farm', 'dig', 'climb', 'pink', 'fat', 'piglet'],
  ['sheep', 'baa', 'clover', 'field', 'walk', 'climb', 'white', 'soft', 'lamb'],
  ['duck', 'quack', 'seeds', 'pond', 'swim', 'talk', 'yellow', 'small', 'duckling'],
  ['horse', 'neigh', 'hay', 'stable', 'jump', 'fly', 'brown', 'strong', 'foal'],
  ['lion', 'roar', 'meat', 'grassland', 'hunt', 'fly', 'gold', 'brave', 'cub'],
  ['frog', 'ribbit', 'flies', 'pond', 'jump', 'sing', 'green', 'small', 'tadpole'],
  ['bird', 'tweet', 'worms', 'nest', 'fly', 'dig', 'blue', 'light', 'chick'],
  ['bee', 'buzz', 'nectar', 'hive', 'fly', 'swim', 'yellow', 'tiny', 'larva'],
  ['mouse', 'squeak', 'cheese', 'hole', 'hide', 'roar', 'grey', 'tiny', 'pinky'],
  ['owl', 'hoot', 'mice', 'tree', 'fly', 'swim', 'brown', 'wise', 'owlet'],
  ['wolf', 'howl', 'deer', 'forest', 'hunt', 'climb', 'grey', 'wild', 'pup'],
  ['elephant', null, 'leaves', 'jungle', 'remember', 'jump', 'grey', 'huge', null],
  ['monkey', null, 'bananas', 'jungle', 'climb', 'fly', 'brown', 'clever', null],
  ['rabbit', null, 'carrots', 'burrow', 'jump', 'fly', 'white', 'fast', null],
  ['bear', null, 'honey', 'cave', 'climb', 'fly', 'brown', 'big', null],
  ['whale', null, 'krill', 'ocean', 'swim', 'walk', 'blue', 'huge', null],
  ['shark', null, 'fish', 'ocean', 'swim', 'walk', 'grey', 'scary', null],
  ['penguin', null, 'fish', 'ice', 'swim', 'fly', 'black', 'funny', null],
  ['snail', null, 'lettuce', 'garden', 'hide', 'run', 'brown', 'slow', null],
  ['spider', null, 'flies', 'web', 'climb', 'sing', 'black', 'scary', null],
];
const facts = [], quiz = [], F = s => facts.push(s), Q = (q, ...a) => quiz.push([q, ...a]);
for (const [n, says, eats, lives, can, cant, col, size, baby] of animals) {
  const an = /^[aeiou]/.test(n) ? 'an' : 'a';
  F(`${an} ${n} is an animal`); F(`the ${n} eats ${eats}`); F(`the ${n} lives in the ${lives}`);
  F(`${an} ${n} can ${can}`); F(`${an} ${n} can not ${cant}`); F(`the ${n} is ${col}`); F(`the ${n} is ${size}`);
  if (says) F(`the ${n} says ${says}`);
  if (baby) F(`a baby ${n} is called a ${baby}`);
  Q(`what does the ${n} eat`, eats); Q(`where does the ${n} live`, lives); Q(`what color is the ${n}`, col); Q(`what is ${an} ${n}`, 'animal');
  Q(`can ${an} ${n} ${can}`, 'yes'); Q(`can ${an} ${n} ${cant}`, 'no');
  if (says) { Q(`what does the ${n} say`, says); Q(`who says ${says}`, n); }
  Q(`is the ${n} ${col === 'green' ? 'pink' : 'green'}`, 'no');
  if (baby) Q(`what is a baby ${n} called`, baby);
}
const things = [ // subject, property sentence, question, answer
  ['the sky is blue', 'what color is the sky', 'blue'], ['the sun is yellow', 'what color is the sun', 'yellow'], ['the sun is very hot', 'is the sun hot', 'yes'],
  ['the moon is white', 'what color is the moon', 'white'], ['the moon shines at night', 'when does the moon shine', 'night'], ['the sun shines in the day', 'when does the sun shine', 'day'],
  ['the grass is green', 'what color is the grass', 'green'], ['an apple is red', 'what color is an apple', 'red'], ['a banana is yellow', 'what color is a banana', 'yellow'],
  ['an orange is orange', null], ['snow is white', 'what color is snow', 'white'], ['snow is cold', 'is snow cold', 'yes'], ['ice is cold', 'is ice hot', 'no'], ['fire is hot', 'is fire hot', 'yes'],
  ['fire is dangerous', 'is fire dangerous', 'yes'], ['blood is red', 'what color is blood', 'red'], ['coal is black', 'what color is coal', 'black'], ['ice is frozen water', 'what is ice', 'water'],
  ['rain is water from the clouds', 'what is rain', 'water'], ['rain falls from the clouds', 'where does rain fall from', 'clouds'], ['clouds float in the sky', 'where do clouds float', 'sky'],
  ['stars live in the night sky', null], ['the moon goes around the earth', 'what goes around the earth', 'moon'], ['the earth goes around the sun', 'what goes around the sun', 'earth'],
  ['we live on the earth', 'where do we live', 'earth'], ['the earth is round', 'is the earth round', 'yes'], ['a river flows to the sea', 'where does a river flow', 'sea'], ['the sea is salty', 'is the sea salty', 'yes'],
  ['sugar is sweet', 'is sugar sweet', 'yes'], ['a lemon is sour', 'is a lemon sweet', 'no'], ['salt comes from the sea', 'where does salt come from', 'sea'], ['milk comes from cows', 'where does milk come from', 'cows'],
  ['eggs come from chickens', 'where do eggs come from', 'chickens'], ['honey comes from bees', 'where does honey come from', 'bees'], ['bread is made from flour', 'what is bread made from', 'flour'],
  ['cheese is made from milk', 'what is cheese made from', 'milk'], ['paper is made from trees', 'what is paper made from', 'trees'], ['glass is made from sand', 'what is glass made from', 'sand'],
  ['wool comes from sheep', 'where does wool come from', 'sheep'], ['an apple is a fruit', 'what is an apple', 'fruit'], ['a banana is a fruit', 'what is a banana', 'fruit'], ['a carrot is a vegetable', 'what is a carrot', 'vegetable'],
  ['a tree is a plant', 'what is a tree', 'plant'], ['a flower is a plant', 'what is a flower', 'plant'], ['plants need water and light', 'what do plants need', 'water', 'light'], ['trees grow in the forest', 'where do trees grow', 'forest'],
  ['a rose is a red flower', 'what is a rose', 'flower'], ['red is a color', 'what is red', 'color'], ['blue is a color', 'what is blue', 'color'], ['green is a color', 'what is green', 'color'], ['yellow is a color', 'what is yellow', 'color'],
  ['a car has four wheels', 'how many wheels does a car have', 'four'], ['a bike has two wheels', 'how many wheels does a bike have', 'two'], ['a dog has four legs', 'how many legs does a dog have', 'four'],
  ['a spider has eight legs', 'how many legs does a spider have', 'eight'], ['a bird has two wings', 'how many wings does a bird have', 'two'], ['a hand has five fingers', 'how many fingers does a hand have', 'five'],
  ['a week has seven days', 'how many days does a week have', 'seven'], ['a year has twelve months', 'how many months does a year have', 'twelve'],
  ['we see with our eyes', 'what do we see with', 'eyes'], ['we hear with our ears', 'what do we hear with', 'ears'], ['we smell with our nose', 'what do we smell with', 'nose'], ['we taste with our tongue', 'what do we taste with', 'tongue'],
  ['we think with our brain', 'what do we think with', 'brain'], ['we walk with our feet', 'what do we walk with', 'feet'], ['the heart pumps blood', 'what does the heart do', 'pumps'], ['the brain is made of cells', 'what is the brain made of', 'cells'],
  ['a doctor helps sick people', 'who helps sick people', 'doctor'], ['a teacher works in a school', 'where does a teacher work', 'school'], ['a farmer works on a farm', 'where does a farmer work', 'farm'], ['a baker makes bread', 'who makes bread', 'baker'],
  ['a pilot flies a plane', 'who flies a plane', 'pilot'], ['children learn at school', 'where do children learn', 'school'], ['a boat floats on water', 'what floats on water', 'boat'], ['a train runs on tracks', 'what runs on tracks', 'train'],
  ['a plane flies in the sky', 'where does a plane fly', 'sky'], ['we sleep in a bed', 'where do we sleep', 'bed'], ['we cook in the kitchen', 'where do we cook', 'kitchen'], ['a book is full of words', 'what is a book full of', 'words'],
  ['a clock tells the time', 'what tells the time', 'clock'], ['a key opens a door', 'what opens a door', 'key'], ['a knife is sharp', 'is a knife sharp', 'yes'], ['a pillow is soft', 'is a pillow soft', 'yes'], ['a rock is hard', 'is a rock soft', 'no'],
  ['winter is cold', 'is winter hot', 'no'], ['summer is hot', 'is summer hot', 'yes'], ['leaves fall in autumn', 'when do leaves fall', 'autumn'], ['flowers grow in spring', 'when do flowers grow', 'spring'], ['snow falls in winter', 'when does snow fall', 'winter'],
  ['ice melts in the sun', 'where does ice melt', 'sun'], ['the opposite of hot is cold', 'what is the opposite of hot', 'cold'], ['the opposite of big is small', 'what is the opposite of big', 'small'], ['the opposite of day is night', 'what is the opposite of day', 'night'],
  ['the opposite of happy is sad', 'what is the opposite of happy', 'sad'], ['the opposite of fast is slow', 'what is the opposite of fast', 'slow'], ['the opposite of up is down', 'what is the opposite of up', 'down'], ['the opposite of old is young', 'what is the opposite of old', 'young'],
  ['music makes people happy', 'what makes people happy', 'music'], ['a guitar makes music', 'what makes music', 'guitar'], ['friends help each other', 'what do friends do', 'help'], ['a dream is a story in your sleep', 'what is a dream', 'story'],
  ['paris is a city in france', 'where is paris', 'france'], ['lisbon is a city in portugal', 'where is lisbon', 'portugal'], ['london is a city in england', 'where is london', 'england'], ['tokyo is a city in japan', 'where is tokyo', 'japan'], ['rome is a city in italy', 'where is rome', 'italy'],
  ['a robot is a machine', 'what is a robot', 'machine'], ['a computer is a machine', 'what is a computer', 'machine'], ['a whale is the biggest animal', 'what is the biggest animal', 'whale'], ['gold is a yellow metal', 'what is gold', 'metal'],
  ['fish live in water', 'where do fish live', 'water'], ['birds build nests in trees', 'where do birds build nests', 'trees'], ['a kitten is a baby cat', null], ['a puppy is a baby dog', null], ['the old man sits in the garden', 'who sits in the garden', 'man'],
  ['the girl reads a book', 'who reads a book', 'girl'], ['the boy kicks the ball', 'who kicks the ball', 'boy'], ['the ball is round', 'is the ball round', 'yes'], ['my grandmother bakes a cake', null], ['a cake is sweet', 'is a cake sweet', 'yes'],
  ['coffee is hot and bitter', 'is coffee cold', 'no'], ['tea is a warm drink', 'what is tea', 'drink'], ['the wind blows the leaves', 'what blows the leaves', 'wind'], ['a storm is loud', 'is a storm loud', 'yes'], ['the night is dark', 'is the night dark', 'yes'],
];
for (const [f, q, ...a] of things) { F(f); if (q) Q(q, ...a); }
const num = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
for (let i = 0; i < 9; i++) { F(`${num[i + 1]} comes after ${num[i]}`); Q(`what comes after ${num[i]}`, num[i + 1]); F(`${num[i + 1]} is more than ${num[i]}`); }
const days = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
for (let i = 0; i < 7; i++) { F(`${days[(i + 1) % 7]} comes after ${days[i]}`); if (i % 2 === 0) Q(`what comes after ${days[i]}`, days[(i + 1) % 7]); }
for (const d of days.slice(0, 5)) F(`we work on ${d}`); F('we rest on saturday'); F('we rest on sunday');
F('one and one is two'); F('two and two is four'); F('three and three is six'); Q('what is two and two', 'four'); Q('what is one and one', 'two');

// kinds: one step away from what it knows about dogs, birds and so on
const kinds = [ // name, kind, [question, answer...]; the first ten are practice, the rest are only ever tested
  ['fido', 'dog', ['what does fido eat', 'bones'], ['what does fido say', 'woof'], ['can fido fly', 'no'], ['is fido an animal', 'yes']],
  ['felix', 'cat', ['what does felix eat', 'fish'], ['what does felix say', 'meow'], ['can felix climb', 'yes'], ['where does felix live', 'house']],
  ['daisy', 'cow', ['what does daisy eat', 'grass'], ['where does daisy live', 'farm'], ['what does daisy say', 'moo'], ['can daisy fly', 'no']],
  ['a robin', 'bird', ['can a robin fly', 'yes'], ['what does a robin eat', 'worms'], ['where does a robin live', 'nest'], ['can a robin dig', 'no']],
  ['hoppy', 'frog', ['what does hoppy eat', 'flies'], ['where does hoppy live', 'pond'], ['can hoppy sing', 'no'], ['can hoppy jump', 'yes']],
  ['a poodle', 'dog', ['what does a poodle eat', 'bones'], ['can a poodle run', 'yes'], ['is a poodle an animal', 'yes'], ['where does a poodle live', 'house']],
  ['leo', 'lion', ['what does leo eat', 'meat'], ['can leo hunt', 'yes'], ['can leo fly', 'no'], ['what does leo say', 'roar']],
  ['dolly', 'sheep', ['what does dolly say', 'baa'], ['can dolly climb', 'no'], ['where does dolly live', 'field'], ['is dolly an animal', 'yes']],
  ['a daffodil', 'flower', ['what is a daffodil', 'flower'], ['is a daffodil a plant', 'yes']],
  ['an oak', 'tree', ['is an oak a plant', 'yes'], ['what is an oak', 'tree']],
  ['babe', 'pig', ['what does babe eat', 'corn'], ['can babe climb', 'no'], ['where does babe live', 'farm'], ['is babe an animal', 'yes']],
  ['a sparrow', 'bird', ['can a sparrow fly', 'yes'], ['where does a sparrow live', 'nest'], ['what does a sparrow eat', 'worms'], ['can a sparrow dig', 'no']],
  ['thunder', 'horse', ['what does thunder eat', 'hay'], ['can thunder jump', 'yes'], ['where does thunder live', 'stable'], ['what does thunder say', 'neigh']],
  ['george', 'monkey', ['what does george eat', 'bananas'], ['can george climb', 'yes'], ['can george fly', 'no'], ['where does george live', 'jungle']],
  ['willy', 'whale', ['where does willy live', 'ocean'], ['can willy walk', 'no'], ['can willy swim', 'yes'], ['what does willy eat', 'krill']],
];
const hops = [], hopTest = [];
kinds.forEach(([n, k, ...qs], i) => { F(`${n} is a ${k}`); (i < 10 ? hops : hopTest).push(...qs); });
for (const f of ['a cherry is a fruit', 'a cherry is red', 'a cherry is sweet', 'a banana is sweet', 'an apple is sweet', 'an apple grows on a tree', 'a cherry grows on a tree', 'one is a number', 'two is a number', 'three is a number', 'four is a number', 'monday is a day', 'tuesday is a day', 'wednesday is a day', 'pink is a color', 'orange is a color']) F(f);
// words it is never given a category for; it has to notice what they resemble
for (const f of ['the tiger eats meat', 'the tiger lives in the jungle', 'a tiger can hunt', 'the goat eats grass', 'the goat lives on the farm', 'a goat can climb', 'the swan is white', 'a swan can swim', 'the swan lives in the pond', 'a pear is sweet', 'a pear is green', 'a pear grows on a tree', 'a plum is sweet', 'a plum is purple', 'a plum grows on a tree', 'the crab lives in the ocean', 'a crab can walk', 'the crab is red']) F(f);
const like = [['what is a tiger', 'animal'], ['is a goat an animal', 'yes'], ['what is a pear', 'fruit'], ['what is brown', 'color'], ['what is black', 'color'], ['what is seven', 'number'], ['what is friday', 'day'], ['what is a goat', 'animal'], ['is a pear a fruit', 'yes'], ['is a tiger an animal', 'yes']];
const likeTest = [['what is a swan', 'animal'], ['is a swan an animal', 'yes'], ['what is a plum', 'fruit'], ['is a plum a fruit', 'yes'], ['what is a crab', 'animal'], ['what is white', 'color'], ['what is grey', 'color'], ['what is eight', 'number'], ['what is nine', 'number'], ['what is sunday', 'day'], ['what is saturday', 'day'], ['is a crab an animal', 'yes']];

// and just as many where the honest answer is no
hops.push(['is fido a cat', 'no'], ['is felix a dog', 'no'], ['is daisy a bird', 'no'], ['is leo a frog', 'no'], ['is a robin a plant', 'no'], ['is a daffodil an animal', 'no'], ['is a cow a plant', 'no'], ['is a tree an animal', 'no'], ['is a banana an animal', 'no'], ['is a robot an animal', 'no'], ['is a dog a cat', 'no'], ['is a poodle a dog', 'yes'], ['is fido a dog', 'yes'], ['is a whale an animal', 'yes'], ['is an apple a fruit', 'yes']);
hopTest.push(['is babe a cow', 'no'], ['is thunder a plant', 'no'], ['is george a bird', 'no'], ['is a sparrow a dog', 'no'], ['is willy an animal', 'yes'], ['is thunder a horse', 'yes']);
like.push(['is a goat a fruit', 'no'], ['is a pear an animal', 'no'], ['is a tiger a color', 'no'], ['is brown an animal', 'no'], ['is brown a color', 'yes']);
likeTest.push(['is a swan a fruit', 'no'], ['is a plum an animal', 'no'], ['is a crab a plant', 'no'], ['is grey a color', 'yes'], ['is grey an animal', 'no']);

// a few more things it is never given a category for, so there is enough to practise on
for (const f of ['the fox eats mice', 'the fox lives in the forest', 'a fox can run', 'an ant is tiny', 'an ant can climb', 'the ant lives in the garden', 'a peach is sweet', 'a peach grows on a tree', 'a peach is orange']) F(f);
like.push(['what is a fox', 'animal'], ['is a fox an animal', 'yes'], ['is an ant an animal', 'yes'], ['what is a peach', 'fruit'], ['is a peach a fruit', 'yes'], ['is black a color', 'yes'], ['is seven a number', 'yes'], ['is friday a day', 'yes'], ['what is an ant', 'animal']);
// two steps away: the longest chain it ever practises
for (const f of ['a beagle is a dog', 'rover is a beagle', 'a finch is a bird', 'tweety is a finch']) F(f);
hops.push(['what does rover eat', 'bones'], ['can rover fly', 'no'], ['where does tweety live', 'nest'], ['can tweety fly', 'yes'], ['is rover an animal', 'yes'], ['what does tweety eat', 'worms']);

// everyday questions put in odd ways, with words it has never met
const odd = [['what stuff does the cat eat', 'fish'], ['where exactly does the bee live', 'hive'], ['is fire really hot', 'yes'], ['is ice actually hot', 'no'], ['what do cows eat', 'grass'], ['where do dogs live', 'house'], ['what do frogs eat', 'flies'], ['what do lions eat', 'meat'], ['what precisely does the wolf say', 'howl'], ['can a cat ever climb', 'yes'], ['can a pig possibly climb', 'no'], ['where do bears live', 'cave'], ['what kindly does the horse eat', 'hay'], ['what do monkeys eat', 'bananas'], ['where do whales normally live', 'ocean'], ['who loudly says moo', 'cow']];
const oddTest = [['what snack does the bear eat', 'honey'], ['where roughly does the owl live', 'tree'], ['is snow truly cold', 'yes'], ['is a rock honestly soft', 'no'], ['what do rabbits eat', 'carrots'], ['where do spiders live', 'web'], ['what do horses say', 'neigh'], ['can a frog happily jump', 'yes'], ['can a cow secretly fly', 'no'], ['what noise does the pig say', 'oink'], ['where do penguins live', 'ice'], ['who proudly says roar', 'lion']];

// about itself, stored from its own point of view
const self = ['my name is lobe', 'i am a small brain', 'i am made of cells', 'i live in a web page', 'i like music', 'i like quiet rain', 'i do not like loud storms', 'i learn when you talk to me', 'i dream when i sleep', 'i can remember what you say', 'i can not see pictures', 'my favorite color is green', 'my favorite animal is the owl', 'my favorite food is electricity', 'you are my friend', 'i am very young'];
self.forEach(F);
const selfQ = [['what is my name', 'lobe'], ['what am i', 'brain'], ['who am i', 'lobe', 'brain'], ['where do i live', 'page'], ['what do i like', 'music', 'rain'], ['what am i made of', 'cells'], ['what is my favorite color', 'green'], ['what is my favorite animal', 'owl'], ['what is my favorite food', 'electricity'], ['do i like music', 'yes'], ['can i see pictures', 'no'], ['can i remember what you say', 'yes'], ['do i dream', 'yes'], ['are you my friend', 'yes']];

// call and response. mood: 0 joy, 1 fear or sadness, 2 tired
const talk = [
  ['hello', 'hello friend'], ['hi', 'hi there'], ['hey', 'hey friend'], ['good morning', 'good morning to you'], ['good night', 'sleep well'], ['bye', 'see you soon'], ['goodbye', 'see you soon'],
  ['thank me', 'any time'], ['thanks', 'any time'], ['i love me', 'that makes me glad'], ['you love me', 'that makes me glad'], ['well done', 'that feels nice'], ['i am sorry', 'that is ok'], ['you are sorry', 'that is ok'], ['i am funny', 'i try my best'], ['i am smart', 'i am still learning'], ['i am stupid', 'i am still learning'],
  ['how am i', 'i feel happy today', 0], ['how am i', 'i feel a bit sad', 1], ['how am i', 'i feel tired and slow', 2], ['how do i feel', 'i feel happy today', 0], ['how do i feel', 'i feel a bit sad', 1], ['how do i feel', 'i feel tired and slow', 2],
  ['you are sad', 'i am here with you'], ['you are happy', 'then i am happy too'], ['you are tired', 'rest is good for a brain'],
];
const stock = ['i will remember that', 'i do not know'];
const unknown = ['what is a zorp', 'where does the blick live', 'who is marvo', 'what does the florn eat', 'what color is the wug', 'is a dax hot', 'can a plim fly', 'when does the vorp shine', 'how many legs does a quib have', 'does the tove eat bones', 'is the gorp blue', 'can the snark dance', 'what is a kleem made of', 'who makes frobs', 'where do yibs grow'];
const stories = ['tell you about the moon', 'tell you about the cat', 'tell you a story', 'tell you about bees', 'tell you about the sea', 'tell you about winter'];
const feelings = [['music friend happy love cake sweet honey', 1], ['fire dangerous scary shark spider storm sad hurt', -1]];
for (const [n, says, eats] of animals.slice(0, 12)) { Q(`does the ${n} eat ${eats}`, 'yes'); }
Q('is the sky green', 'no'); Q('is the grass blue', 'no'); Q('is the snow black', 'no'); Q('is a cat an animal', 'yes'); Q('is the elephant huge', 'yes'); Q('is a whale tiny', 'no'); Q('is the frog green', 'yes'); Q('is the lion grey', 'no');
const C = { odd, oddTest, hops, hopTest, like, likeTest, facts, quiz, self, selfQ, talk, stock, unknown, stories, feelings };
if (typeof module !== 'undefined' && module.exports) module.exports = C; else root.Curriculum = C;
})(typeof self !== 'undefined' ? self : globalThis);
