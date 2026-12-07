import express, { type ErrorRequestHandler, type Response } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { ApiError } from '../shared/plans.js';
import { createCatalog, fetchLivePrices } from './catalog.js';

// Express exists only because Checkout Sessions must be created with the Stripe secret key,
// which can never ship to the browser. Keep this file thin: /api routes + static hosting.
const app = express();
const port = Number(process.env.PORT ?? 4242);
const catalog = createCatalog({ fetchPrices: fetchLivePrices });

function sendError(res: Response, status: number, code: string, message: string) {
  res.status(status).json({ error: { code, message } } satisfies ApiError);
}

app.use(express.json());

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' });
});

app.get('/api/plans', async (_req, res) => {
  try {
    res.json(await catalog.get());
  } catch (error) {
    console.error(`GET /api/plans: ${error instanceof Error ? error.message : error}`);
    sendError(res, 503, 'catalog_unavailable', 'Plans are temporarily unavailable. Please try again shortly.');
  }
});

// Unknown API paths get a JSON 404, never the SPA's index.html.
app.use('/api', (req, res) => {
  sendError(res, 404, 'not_found', `No API route for ${req.method} ${req.originalUrl}`);
});

// Production: serve the Vite build and let the React router handle non-API paths.
if (process.env.NODE_ENV === 'production') {
  const clientDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../client');
  app.use(express.static(clientDir));
  app.get(/^(?!\/api\/).*/, (_req, res) => {
    res.sendFile(path.join(clientDir, 'index.html'));
  });
}

const apiErrorHandler: ErrorRequestHandler = (error, _req, res, next) => {
  if (res.headersSent) return next(error);
  console.error('Unhandled API error:', error instanceof Error ? error.message : error);
  sendError(res, 500, 'internal_error', 'Something went wrong.');
};
app.use('/api', apiErrorHandler);

app.listen(port, () => {
  console.log(`Bulu server listening on http://localhost:${port}`);
});
