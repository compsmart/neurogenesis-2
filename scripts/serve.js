'use strict';
/* Serves web/ locally. The page needs http, because it fetches lobe.json. */
const http = require('http'), fs = require('fs'), path = require('path'), { ROOT } = require('./load.js');
const dir = path.join(ROOT, 'web'), port = +process.env.PORT || 8080, TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json' };
http.createServer((q, r) => {
  const name = path.normalize(decodeURIComponent(q.url.split('?')[0])).replace(/^[/\\]+/, '') || 'index.html', file = path.join(dir, name);
  if (!file.startsWith(dir + path.sep) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { r.writeHead(404); return r.end('not found'); }
  r.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' }); fs.createReadStream(file).pipe(r);
}).listen(port, '127.0.0.1', () => console.log(`Lofi brain is awake at http://127.0.0.1:${port}`));
