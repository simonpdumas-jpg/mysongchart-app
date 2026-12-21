// /api/billing-portal
//
// POST (Authorization: Bearer <Clerk session token>)
// Returns { url } for a Stripe Customer Portal session where the signed-in
// Pro user can update their card, switch plan, or cancel.
//
// The user is identified ONLY from the verified Clerk token. Nothing in the
// request body is trusted. We look up Stripe customers by the user's verified
// primary email and pick one that has a live subscription.

import { createClerkClient, verifyToken } from '@clerk/backend';
import Stripe from 'stripe';

const LIVE_STATUSES = ['active', 'trialing', 'past_due'];

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ message: 'Method not allowed' });
  }

  if (!process.env.STRIPE_SECRET_KEY || !process.env.CLERK_SECRET_KEY) {
    return res.status(500).json({ message: 'Billing is not configured yet.' });
  }

  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) {
      return res.status(401).json({ message: 'Please sign in first.' });
    }

    let claims;
    try {
      claims = await verifyToken(token, { secretKey: process.env.CLERK_SECRET_KEY });
    } catch {
      return res.status(401).json({ message: 'Your session expired. Please sign in again.' });
    }

    const clerk = createClerkClient({ secretKey: process.env.CLERK_SECRET_KEY });
    const user = await clerk.users.getUser(claims.sub);
    const primary = user.emailAddresses.find((e) => e.id === user.primaryEmailAddressId);
    if (!primary || primary.verification?.status !== 'verified') {
      return res.status(400).json({ message: 'No verified email on this account.' });
    }
    const email = primary.emailAddress.toLowerCase();

    const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
    const customers = await stripe.customers.list({ email, limit: 10 });

    let customerId = null;
    for (const c of customers.data) {
      const subs = await stripe.subscriptions.list({ customer: c.id, status: 'all', limit: 10 });
      if (subs.data.some((s) => LIVE_STATUSES.includes(s.status))) {
        customerId = c.id;
        break;
      }
    }
    if (!customerId) customerId = customers.data[0]?.id || null;

    if (!customerId) {
      return res.status(404).json({ message: 'No subscription found for this email.' });
    }

    const origin = req.headers.origin || 'https://app.mysongchart.com';
    const portal = await stripe.billingPortal.sessions.create({
      customer: customerId,
      return_url: origin,
    });

    return res.status(200).json({ url: portal.url });
  } catch (err) {
    console.error('Error in /api/billing-portal:', err);
    return res.status(500).json({ message: 'Could not open billing right now.' });
  }
}
