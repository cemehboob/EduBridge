import path from 'path';
import express from 'express';
import { serverApp, ensureDbInitialized } from './api/_app.js';

const PORT = parseInt(process.env.PORT || '3000', 10);
const HOST = process.env.HOST || '0.0.0.0';

// Initialize database connection & schema on startup
if (typeof ensureDbInitialized === 'function') {
  ensureDbInitialized().catch((err) => {
    console.warn('[EduBridge Server] DB init warning:', err?.message || err);
  });
}

// In production, serve built static assets from dist/
const distPath = path.resolve(process.cwd(), 'dist');
serverApp.use(express.static(distPath));

// For SPA client routing, fall back to index.html for non-API routes
serverApp.get('*', (req, res, next) => {
  if (req.path.startsWith('/api/')) {
    return next();
  }
  const indexPath = path.join(distPath, 'index.html');
  res.sendFile(indexPath, (err) => {
    if (err) {
      res.status(404).send('EduBridge production bundle not found. Please run "npm run build" first.');
    }
  });
});

// Single-process HTTP server with bounded socket/request timeouts to prevent retained sockets
const server = serverApp.listen(PORT, HOST, () => {
  console.log(`[EduBridge Central Server] Listening on http://${HOST}:${PORT}`);
  console.log(`[EduBridge Central Server] Single-process production entry (server.js) active (PID ${process.pid}).`);
});

server.keepAliveTimeout = 65000;
server.headersTimeout = 66000;
server.requestTimeout = 120000;

const gracefulShutdown = (signal) => {
  console.log(`[EduBridge Central Server] Received ${signal}; closing server cleanly...`);
  server.close(() => {
    process.exit(0);
  });
  setTimeout(() => process.exit(0), 5000).unref();
};

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));
