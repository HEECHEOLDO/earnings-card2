import { createServer } from 'node:http';
import worker from './dist/server/index.js';
createServer(async (req, res) => {
  const u = new URL(req.url, 'http://localhost');
  const r = await worker.fetch(new Request(u, { method: req.method }), {}, { waitUntil() {} });
  res.writeHead(r.status, Object.fromEntries(r.headers));
  res.end(Buffer.from(await r.arrayBuffer()));
}).listen(Number(process.argv[process.argv.indexOf('--port') + 1] || 4173), '127.0.0.1');
