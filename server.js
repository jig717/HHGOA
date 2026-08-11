const http = require('http');
const fs = require('fs');
const path = require('path');
const { URL } = require('url');

const root = __dirname;

const mimeTypes = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

function startServer(port = process.env.PORT || 3000) {
  const server = http.createServer((req, res) => {
    const reqUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    const pathname = decodeURIComponent(reqUrl.pathname);

    if (pathname === '/api/health') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true }));
      return;
    }

    if (pathname === '/api/share') {
      const shareUrl = 'https://twitter.com/intent/tweet?text=' + encodeURIComponent('HH Goa 2026 is live. Create your frame and share it with #FrameInGoa');
      res.writeHead(302, { Location: shareUrl });
      res.end();
      return;
    }

    let filePath = path.join(root, pathname === '/' ? 'index.html' : pathname);
    if (!filePath.startsWith(root)) {
      res.writeHead(403); res.end('Forbidden'); return;
    }

    fs.stat(filePath, (err, stats) => {
      if (err || !stats.isFile()) {
        filePath = path.join(root, 'index.html');
      }
      fs.readFile(filePath, (readErr, content) => {
        if (readErr) {
          res.writeHead(500); res.end('Server error'); return;
        }
        const ext = path.extname(filePath).toLowerCase();
        res.writeHead(200, { 'Content-Type': mimeTypes[ext] || 'text/plain; charset=utf-8' });
        res.end(content);
      });
    });
  });

  server.ready = new Promise((resolve, reject) => {
    const onError = (error) => {
      if (error.code === 'EADDRINUSE') {
        server.removeListener('error', onError);
        server.listen(0, () => {
          server.removeListener('error', onError);
          console.log(`Server running at http://localhost:${server.address().port}`);
          resolve(server);
        });
        return;
      }
      reject(error);
    };

    server.once('error', onError);
    server.listen(port, () => {
      server.removeListener('error', onError);
      console.log(`Server running at http://localhost:${server.address().port}`);
      resolve(server);
    });
  });

  return server;
}

if (require.main === module) {
  startServer();
}

module.exports = { startServer };
