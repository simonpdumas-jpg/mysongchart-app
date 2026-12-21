// /api/sync-purchase
//
// Serverless API endpoint (Vercel-compatible).
//
// SECURITY: the caller must send `Authorization: Bearer <Clerk session token>`.
// The user is identified ONLY from that verified token. userId and email in the
// request body are ignored, so nobody can grant Pro to another account.
//
// 1. POST {} - Fallback check. We read the signed-in user's VERIFIED primary
//    email from Clerk and look for a live Stripe subscription on that email.
//
// 2. POST { sessionId } - Post-checkout sync after a Stripe redirect that
//    included ?session_id={CHECKOUT_SESSION_ID}. The Stripe session must be
//    paid AND belong to this user (client_reference_id equals the user's id,
//    or, for a checkout made before sign-up, the session email equals the
//    user's verified email).
//
// Both paths set BOTH `isPro: true` and `stripeRole: 'pro'` on publicMetadata
// so older and newer feature-gating checks throughout the app continue to work.

import { createClerkClient, verifyToken } from '@clerk/backend';
import Stripe from 'stripe';

// Safe initialization of Stripe and Clerk to prevent FUNCTION_INVOCATION_FAILED on cold starts
let stripe = null;
let clerkClient = null;

try {
  if (process.env.STRIPE_SECRET_KEY) {
    stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
  } else {
    console.error('STRIPE_SECRET_KEY is missing from environment variables.');
  }
} catch (err) {
  console.error('Error initializing Stripe:', err);
}

try {
  if (process.env.CLERK_SECRET_KEY) {
    clerkClient = createClerkClient({ secretKey: process.env.CLERK_SECRET_KEY });
  } else {
    console.error('CLERK_SECRET_KEY is missing from environment variables.');
  }
} catch (err) {
  console.error('Error initializing Clerk:', err);
}

async function markUserAsPro(userId) {
  if (!clerkClient) throw new Error('Clerk client not initialized');
  await clerkClient.users.updateUserMetadata(userId, {
    publicMetadata: { isPro: true, stripeRole: 'pro' },
  });
}

const LIVE_STATUSES = ['active', 'trialing', 'past_due'];

async function getVerifiedUser(req) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return null;
  let claims;
  try {
    claims = await verifyToken(token, { secretKey: process.env.CLERK_SECRET_KEY });
  } catch {
    return null;
  }
  const user = await clerkClient.users.getUser(claims.sub);
  const primary = user.emailAddresses.find((e) => e.id === user.primaryEmailAddressId);
  const email =
    primary && primary.verification?.status === 'verified'
      ? primary.emailAddress.toLowerCase()
      : null;
  return { id: user.id, email };
}

async function emailHasLiveSubscription(email) {
  const customers = await stripe.customers.list({ email, limit: 10 });
  for (const c of customers.data) {
    const subs = await stripe.subscriptions.list({ customer: c.id, status: 'all', limit: 10 });
    if (subs.data.some((s) => LIVE_STATUSES.includes(s.status))) return true;
  }
  return false;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ message: 'Method not allowed' });
  }

  // Check if environment variables are properly set
  if (!stripe || !clerkClient) {
    const missing = [];
    if (!process.env.STRIPE_SECRET_KEY) missing.push('STRIPE_SECRET_KEY');
    if (!process.env.CLERK_SECRET_KEY) missing.push('CLERK_SECRET_KEY');
    return res.status(500).json({
      isPro: false,
      message: `Backend setup incomplete. Missing configuration for: ${missing.join(', ')}. Please add them in the Vercel Dashboard project settings.`
    });
  }

  try {
    const me = await getVerifiedUser(req);
    if (!me) {
      return res.status(401).json({ isPro: false, message: 'Please sign in first.' });
    }

    const { sessionId } = req.body || {};

    // --- Path 2: Verify a specific Stripe Checkout Session (post-redirect) ---
    if (sessionId) {
      const session = await stripe.checkout.sessions.retrieve(sessionId);

      if (!session || session.payment_status !== 'paid') {
        return res.status(200).json({ isPro: false, message: 'Checkout session not paid.' });
      }

      const sessionEmail = (session.customer_details?.email || session.customer_email || '').toLowerCase();
      const ownsSession = session.client_reference_id
        ? session.client_reference_id === me.id
        : !!me.email && sessionEmail === me.email;

      if (!ownsSession) {
        return res.status(200).json({ isPro: false, message: 'This purchase belongs to a different account.' });
      }

      await markUserAsPro(me.id);
      return res.status(200).json({ isPro: true });
    }

    // --- Path 1: Fallback check for a live subscription on the verified email ---
    if (!me.email) {
      return res.status(200).json({ isPro: false, message: 'No verified email on this account.' });
    }

    if (await emailHasLiveSubscription(me.email)) {
      await markUserAsPro(me.id);
      return res.status(200).json({ isPro: true });
    }

    return res.status(200).json({ isPro: false, message: 'No active subscription found.' });
  } catch (err) {
    console.error('Error in /api/sync-purchase:', err);
    return res.status(500).json({ isPro: false, message: 'Internal server error.' });
  }
}
