import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Express exists only because Checkout Sessions must be created with the Stripe secret key,
// which can never ship to the browser. Keep this file thin: /api routes + static hosting.
const app = express();
const port = Number(process.env.PORT ?? 4242);

app.use(express.json());

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' });
});

// Production: serve the Vite build and let the React router handle non-API paths.
if (process.env.NODE_ENV === 'production') {
  const clientDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../client');
  app.use(express.static(clientDir));
  app.get(/^(?!\/api\/).*/, (_req, res) => {
    res.sendFile(path.join(clientDir, 'index.html'));
  });
}

app.listen(port, () => {
  console.log(`Bulu server listening on http://localhost:${port}`);
});
