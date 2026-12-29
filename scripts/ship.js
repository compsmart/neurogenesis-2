'use strict';
/* Pack a grown brain for the web page.  node scripts/ship.js --brain grown.bin --state grown.json */
const fs = require('fs'), path = require('path'), zlib = require('zlib'), { engine, ROOT } = require('./load.js');
const opt = n => process.argv[process.argv.indexOf('--' + n) + 1], bytes = fs.readFileSync(opt('brain')), b = engine('v5').Brain.load(bytes), kid = JSON.parse(fs.readFileSync(path.join(ROOT, 'history/v3/lobe.json'), 'utf8'))[0];
b.mind && (b.mind.asks = null, b.mind.loop = [], b.mind.glow = []); if (b.takeStock) b.takeStock(); if (b.secondThoughts) console.log('let go of', b.secondThoughts()); if (b.deep) console.log('pruned', b.trim()); if (b.birthRoom) b.birthRoom(); const packed = b.save();
const out = path.join(ROOT, 'web/lobe.json');
fs.writeFileSync(out, JSON.stringify([{ curve: kid.curve, memories: b.memories, words: b.words.length - 3, synapses: b.synapses(), cells: b.N, life: JSON.parse(fs.readFileSync(opt('state'), 'utf8')), gz: zlib.gzipSync(packed, { level: 9 }).toString('base64') }]));
console.log(`${out}: ${(fs.statSync(out).size / 1e6).toFixed(1)} MB, ${b.words.length - 3} words, ${b.memories} memories, ${b.N.toLocaleString('en')} cells, ${b.synapses().toLocaleString('en')} synapses`);
