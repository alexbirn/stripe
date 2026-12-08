import express, { type ErrorRequestHandler, type Response } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Stripe from 'stripe';
import type { ApiError, CheckoutSessionResponse, PlanId, PortalSessionResponse, SessionSummary } from '../shared/plans.js';
import { createCatalog, fetchLivePrices, logSafeReason } from './catalog.js';
import { checkoutSessionParams, parseCheckoutRequest, publicOrigin } from './checkout.js';
import {
  PortalNotConfiguredError,
  createPortalConfigurationFinder,
  fetchPortalConfigurations,
  parsePortalRequest,
  portalEligibility,
  portalReturnUrl,
} from './portal.js';
import { SUMMARY_EXPAND, isSessionId, toSessionSummary } from './session-summary.js';
import { getStripe } from './stripe.js';

// Express exists only because Checkout Sessions must be created with the Stripe secret key,
// which can never ship to the browser. Keep this file thin: /api routes + static hosting.
const app = express();
const port = Number(process.env.PORT ?? 4242);
const catalog = createCatalog({ fetchPrices: fetchLivePrices });
const findPortalConfiguration = createPortalConfigurationFinder(fetchPortalConfigurations);

function sendError(res: Response, status: number, code: string, message: string) {
  res.status(status).json({ error: { code, message } } satisfies ApiError);
}

/** Plan names from the cached catalog, to name a plan switched in the portal (D-31). Best effort: none if it can't load. */
async function planNames(): Promise<Partial<Record<PlanId, string>>> {
  try {
    return Object.fromEntries((await catalog.get()).plans.map((plan) => [plan.id, plan.name]));
  } catch {
    return {};
  }
}

function isResourceMissing(error: unknown): boolean {
  return error instanceof Stripe.errors.StripeError && error.code === 'resource_missing';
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
    const [session, names] = await Promise.all([
      getStripe().checkout.sessions.retrieve(id, { expand: SUMMARY_EXPAND }),
      planNames(),
    ]);
    res.json(toSessionSummary(session, names) satisfies SessionSummary);
  } catch (error) {
    if (isResourceMissing(error)) {
      sendError(res, 404, 'session_not_found', 'No checkout session has that id.');
      return;
    }
    console.error(`GET /api/checkout-sessions/:id: ${logSafeReason(error)}`);
    sendError(res, 503, 'confirmation_unavailable', 'We could not confirm the subscription right now. Please try again shortly.');
  }
});

// Opens Stripe's Customer Portal for the customer on a complete checkout (D-11). The body names only the session: the
// customer, configuration (D-29) and return URL are the server's. The portal URL is never logged.
app.post('/api/portal-sessions', async (req, res) => {
  res.set('Cache-Control', 'no-store');
  const sessionId = parsePortalRequest(req.body);
  if (!sessionId) {
    sendError(res, 400, 'invalid_session', 'That is not a checkout session id.');
    return;
  }
  try {
    // Only the retrieve's resource_missing means an unknown session; the same code later would be a portal problem.
    const session = await getStripe()
      .checkout.sessions.retrieve(sessionId)
      .catch((error: unknown) => {
        if (isResourceMissing(error)) return null;
        throw error;
      });
    if (!session) {
      sendError(res, 404, 'session_not_found', 'No checkout session has that id.');
      return;
    }
    const eligibility = portalEligibility(session);
    if ('error' in eligibility) {
      sendError(res, 409, 'not_subscribed', 'That checkout has no subscription to manage.');
      return;
    }
    const origin = publicOrigin(process.env.APP_ORIGIN, `${req.protocol}://${req.get('host')}`);
    const portal = await getStripe().billingPortal.sessions.create({
      customer: eligibility.customer,
      configuration: await findPortalConfiguration(),
      return_url: portalReturnUrl(origin, sessionId),
    });
    res.json({ url: portal.url } satisfies PortalSessionResponse);
  } catch (error) {
    const hint = error instanceof PortalNotConfiguredError ? ' Run `npm run seed` to create the Bulu portal configuration.' : '';
    console.error(`POST /api/portal-sessions: ${logSafeReason(error)}.${hint}`);
    sendError(res, 503, 'portal_unavailable', 'Subscription management is temporarily unavailable. Please try again shortly.');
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
