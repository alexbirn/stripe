import express, { type ErrorRequestHandler, type Response } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Stripe from 'stripe';
import type { ApiError, CheckoutSessionResponse, SessionSummary } from '../shared/plans.js';
import { createCatalog, fetchLivePrices, logSafeReason } from './catalog.js';
import { checkoutSessionParams, parseCheckoutRequest, publicOrigin } from './checkout.js';
import { SUMMARY_EXPAND, isSessionId, toSessionSummary } from './session-summary.js';
import { getStripe } from './stripe.js';

// Express exists only because Checkout Sessions must be created with the Stripe secret key,
// which can never ship to the browser. Keep this file thin: /api routes + static hosting.
const app = express();
const port = Number(process.env.PORT ?? 4242);
const catalog = createCatalog({ fetchPrices: fetchLivePrices });

function sendError(res: Response, status: number, code: string, message: string) {
  res.status(status).json({ error: { code, message } } satisfies ApiError);
}

// fly.io's proxy terminates TLS: trust its X-Forwarded-Proto so the request-derived origin (used when APP_ORIGIN is
// unset) is https behind it.
app.set('trust proxy', 1);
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

// The server alone decides what is charged: the body names a plan, the catalog supplies the Price (D-25).
app.post('/api/checkout-sessions', async (req, res) => {
  const choice = parseCheckoutRequest(req.body);
  if (!choice) {
    sendError(res, 400, 'invalid_plan', 'Choose basic, standard or premium, billed monthly or annual.');
    return;
  }
  try {
    const priceId = await catalog.priceId(choice.planId, choice.interval);
    const origin = publicOrigin(process.env.APP_ORIGIN, `${req.protocol}://${req.get('host')}`);
    const session = await getStripe().checkout.sessions.create(checkoutSessionParams({ priceId, origin }));
    if (!session.client_secret) throw new Error('Checkout Session has no client_secret');
    res.json({ clientSecret: session.client_secret } satisfies CheckoutSessionResponse);
  } catch (error) {
    console.error(`POST /api/checkout-sessions: ${logSafeReason(error)}`);
    sendError(res, 503, 'checkout_unavailable', 'Payment is temporarily unavailable. Please try again shortly.');
  }
});

// The return page's truth: the session as Stripe sees it now, never the redirect alone (D-27). Uncached (D-28).
app.get('/api/checkout-sessions/:id', async (req, res) => {
  res.set('Cache-Control', 'no-store');
  const { id } = req.params;
  if (!isSessionId(id)) {
    sendError(res, 400, 'invalid_session', 'That is not a checkout session id.');
    return;
  }
  try {
    const session = await getStripe().checkout.sessions.retrieve(id, { expand: SUMMARY_EXPAND });
    res.json(toSessionSummary(session) satisfies SessionSummary);
  } catch (error) {
    if (error instanceof Stripe.errors.StripeError && error.code === 'resource_missing') {
      sendError(res, 404, 'session_not_found', 'No checkout session has that id.');
      return;
    }
    console.error(`GET /api/checkout-sessions/:id: ${logSafeReason(error)}`);
    sendError(res, 503, 'confirmation_unavailable', 'We could not confirm the subscription right now. Please try again shortly.');
  }
});

// Unknown API paths get a JSON 404, never the SPA's index.html.
app.use('/api', (req, res) => {
  sendError(res, 404, 'not_found', `No API route for ${req.method} ${req.originalUrl}`);
});

const apiErrorHandler: ErrorRequestHandler = (error, _req, res, next) => {
  if (res.headersSent) return next(error);
  // express.json() rejects a malformed body before any route runs.
  if (error?.type === 'entity.parse.failed') {
    sendError(res, 400, 'invalid_json', 'The request body is not valid JSON.');
    return;
  }
  // Other body-parser client errors (too large, bad encoding): keep their 4xx status, not their message.
  if (error?.expose === true && typeof error.status === 'number' && error.status >= 400 && error.status < 500) {
    sendError(res, error.status, 'invalid_request', 'The request body could not be read.');
    return;
  }
  console.error('Unhandled API error:', error instanceof Error ? error.message : error);
  sendError(res, 500, 'internal_error', 'Something went wrong.');
};
app.use('/api', apiErrorHandler);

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
