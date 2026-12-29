'use strict';
/* Loads an engine version together with its trained brain. */
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const ROOT = path.join(__dirname, '..');
const DIRS = { v1: 'history/v1', v2: 'history/v2', v3: 'history/v3', v4: 'history/v4', v5: 'web' };

function engine(version = 'v5') {
  const dir = path.join(ROOT, DIRS[version]);
  for (const f of ['things.js', 'mind.js', 'room.js']) if (fs.existsSync(path.join(dir, f))) require(path.join(dir, f));
  return { dir, Brain: require(path.join(dir, 'brain.js')), School: require(path.join(dir, 'school.js')), Curriculum: require(path.join(dir, 'curriculum.js')) };
}
/* bytes of a trained brain: the shipped one, or a file written by scripts/raise.js or scripts/life.js */
function trained(version = 'v5', file) {
  const p = file || path.join(ROOT, DIRS[version], 'lobe.json');
  return p.endsWith('.json') ? zlib.gunzipSync(Buffer.from(JSON.parse(fs.readFileSync(p, 'utf8'))[0].gz, 'base64')) : fs.readFileSync(p);
}
const MOVE = {
  from: ['the word the memory is about', 'the word the memory leaves unexplained', 'the strangest word', 'the rarest word', 'the last word'],
  to: ['something new from that memory', 'words it resembles', 'words spelled like it', 'what it usually goes with', 'whatever links it to the word left unexplained'],
};
const describe = m => m.edit === 3 ? 'set that memory aside and look again' : m.edit === 1 ? `drop ${MOVE.from[m.from]}` : m.edit === 0 ? `swap ${MOVE.from[m.from]} for ${MOVE.to[m.to]}` : `keep ${MOVE.from[m.from]}, and add ${MOVE.to[m.to]}`;
module.exports = { engine, trained, describe, ROOT };
