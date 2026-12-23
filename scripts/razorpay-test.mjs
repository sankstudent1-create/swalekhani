/**
 * Razorpay pure-logic tests (phase 15). No network, no DB, no keys.
 * Run: node scripts/razorpay-test.mjs
 * Imports the real src/lib/razorpay.ts (Node type-stripping).
 */
import { createHmac } from 'node:crypto';
import assert from 'node:assert/strict';
import {
  monthlyAmountInr,
  pricePurchase,
  intentNotes,
  parseIntentNotes,
  verifyCheckoutSignature,
  verifySubscriptionCheckoutSignature,
  verifyWebhookSignature,
  parseWebhookEvent,
  razorpayConfig,
  isMissingTableError,
} from '../src/lib/razorpay.ts';

let passed = 0;
const check = (name, fn) => {
  fn();
  passed += 1;
  console.log(`ok ${passed} - ${name}`);
};

/* ── Amount math ─────────────────────────────────────────────── */
check('plan base prices', () => {
  assert.equal(monthlyAmountInr('pro'), 499);
  assert.equal(monthlyAmountInr('business'), 999);
  assert.equal(monthlyAmountInr('multi_branch'), 1999);
});
check('25-branch example = ₹4,984/mo (1999 + 15×199)', () => {
  assert.equal(monthlyAmountInr('multi_branch', 15, 0), 4984);
});
check('add-ons: extra branch ₹199, extra user ₹49', () => {
  assert.equal(monthlyAmountInr('pro', 1, 1), 499 + 199 + 49);
  assert.equal(monthlyAmountInr('business', 2, 10), 999 + 398 + 490);
});
check('one-time 12 months multiplies monthly total', () => {
  const p = pricePurchase({ kind: 'plan', planId: 'multi_branch', extraBranches: 15, months: 12 });
  assert.equal(p.monthlyInr, 4984);
  assert.equal(p.amountInr, 4984 * 12);
  assert.equal(p.amountPaise, 4984 * 12 * 100);
});
check('letter pack ₹199 / 500 letters, multi-pack', () => {
  const one = pricePurchase({ kind: 'letter_pack', letterPacks: 1 });
  assert.equal(one.amountInr, 199);
  assert.equal(one.amountPaise, 19900);
  const three = pricePurchase({ kind: 'letter_pack', letterPacks: 3 });
  assert.equal(three.amountInr, 597);
});
check('invalid intent rejected (bad plan/months/counts)', () => {
  assert.throws(() => pricePurchase({ kind: 'plan', planId: 'free' }), /Invalid plan/);
  assert.throws(() => pricePurchase({ kind: 'plan', planId: 'pro', months: 3 }), /Invalid duration/);
  assert.throws(() => pricePurchase({ kind: 'plan', planId: 'pro', extraBranches: -1 }), /Invalid/);
  assert.throws(() => pricePurchase({ kind: 'plan', planId: 'pro', extraUsers: 501 }), /Invalid/);
  assert.throws(() => pricePurchase({ kind: 'letter_pack', letterPacks: 0 }), /Invalid/);
});
check('client-sent amount is not an input to pricing', () => {
  const p = pricePurchase({ kind: 'plan', planId: 'pro', amountInr: 1, amount: 100 });
  assert.equal(p.amountInr, 499);
});

/* ── Notes round-trip ────────────────────────────────────────── */
check('intent notes round-trip', () => {
  const priced = pricePurchase({ kind: 'plan', planId: 'multi_branch', extraBranches: 15, extraUsers: 2, months: 6 });
  const parsed = parseIntentNotes(intentNotes('user-uuid-1', priced));
  assert.equal(parsed.userId, 'user-uuid-1');
  assert.equal(parsed.priced.amountInr, priced.amountInr);
  assert.equal(parsed.priced.extraBranches, 15);
});
check('foreign/missing notes rejected', () => {
  assert.equal(parseIntentNotes(null), null);
  assert.equal(parseIntentNotes({ source: 'other', user_id: 'x' }), null);
  assert.equal(parseIntentNotes({ source: 'swalekhani' }), null);
});

/* ── Signatures: known vectors ───────────────────────────────── */
check('checkout signature known vector', () => {
  // HMAC_SHA256('test_secret', 'order_123|pay_456')
  const sig = '6c343620f1910da483982cf25b9dc33d709afdd25930f08964ef60b65aefa831';
  assert.equal(verifyCheckoutSignature('order_123', 'pay_456', sig, 'test_secret'), true);
  assert.equal(verifyCheckoutSignature('order_123', 'pay_999', sig, 'test_secret'), false);
  assert.equal(verifyCheckoutSignature('order_123', 'pay_456', sig, 'wrong_secret'), false);
  assert.equal(verifyCheckoutSignature('order_123', 'pay_456', '', 'test_secret'), false);
  assert.equal(verifyCheckoutSignature('order_123', 'pay_456', sig.slice(2), 'test_secret'), false);
});
check('subscription checkout signature (payment|subscription)', () => {
  const sig = createHmac('sha256', 'test_secret').update('pay_456|sub_789').digest('hex');
  assert.equal(verifySubscriptionCheckoutSignature('sub_789', 'pay_456', sig, 'test_secret'), true);
  // Order-style payload must NOT validate as subscription-style.
  const wrong = createHmac('sha256', 'test_secret').update('sub_789|pay_456').digest('hex');
  assert.equal(verifySubscriptionCheckoutSignature('sub_789', 'pay_456', wrong, 'test_secret'), false);
});
check('webhook signature known vector + tamper rejection', () => {
  const body = JSON.stringify({ event: 'payment.captured' });
  // HMAC_SHA256('whsec_test', '{"event":"payment.captured"}')
  const sig = '4f463a57dd128675850163391f0311888616d57bccca75c774c9cdb28134f851';
  assert.equal(verifyWebhookSignature(body, sig, 'whsec_test'), true);
  assert.equal(verifyWebhookSignature(body + ' ', sig, 'whsec_test'), false);
  assert.equal(verifyWebhookSignature(body, sig, ''), false);
});

/* ── Webhook parsing ─────────────────────────────────────────── */
check('parse subscription.charged payload', () => {
  const raw = JSON.stringify({
    event: 'subscription.charged',
    payload: {
      subscription: { entity: { id: 'sub_1', status: 'active', current_end: 1767225600, notes: { source: 'swalekhani', user_id: 'u1', kind: 'plan', plan_id: 'pro', extra_branches: '0', extra_users: '0', months: '1', letter_packs: '0' } } },
      payment: { entity: { id: 'pay_1', amount: 49900, currency: 'INR', method: 'upi', subscription_id: 'sub_1' } },
    },
  });
  const parsed = parseWebhookEvent(raw);
  assert.equal(parsed.event, 'subscription.charged');
  assert.equal(parsed.subscription.id, 'sub_1');
  assert.equal(parsed.payment.amount, 49900);
  assert.equal(parsed.order, null);
  const intent = parseIntentNotes(parsed.subscription.notes);
  assert.equal(intent.priced.amountInr, 499);
});
check('parse payment.captured / failed payloads', () => {
  const captured = parseWebhookEvent(JSON.stringify({
    event: 'payment.captured',
    payload: { payment: { entity: { id: 'pay_2', order_id: 'order_2', amount: 19900 } } },
  }));
  assert.equal(captured.payment.order_id, 'order_2');
  assert.equal(captured.subscription, null);
  const empty = parseWebhookEvent('{}');
  assert.equal(empty.event, '');
  assert.equal(empty.payment, null);
  assert.throws(() => parseWebhookEvent('not json'));
});

/* ── Config + missing-table detection ────────────────────────── */
check('config: unconfigured when env missing, secret never exposed', () => {
  const saved = { ...process.env };
  delete process.env.RAZORPAY_KEY_ID;
  delete process.env.RAZORPAY_KEY_SECRET;
  delete process.env.RAZORPAY_WEBHOOK_SECRET;
  const off = razorpayConfig();
  assert.equal(off.configured, false);
  assert.equal(off.keyId, null);
  assert.equal(off.mode, null);
  process.env.RAZORPAY_KEY_ID = 'rzp_test_abc123';
  process.env.RAZORPAY_KEY_SECRET = 'super-secret-value';
  const test = razorpayConfig();
  assert.equal(test.configured, true);
  assert.equal(test.mode, 'test');
  assert.equal(test.keyId, 'rzp_test_abc123');
  assert.ok(!JSON.stringify(test).includes('super-secret-value'));
  process.env.RAZORPAY_KEY_ID = 'rzp_live_xyz789';
  assert.equal(razorpayConfig().mode, 'live');
  Object.assign(process.env, saved);
});
check('missing-table error detection (pre-migration degrade)', () => {
  assert.equal(isMissingTableError({ code: '42P01', message: 'relation "cd_payments" does not exist' }), true);
  assert.equal(isMissingTableError({ code: 'PGRST205', message: "Could not find the table 'public.cd_payments' in the schema cache" }), true);
  assert.equal(isMissingTableError({ code: '23505', message: 'duplicate key' }), false);
  assert.equal(isMissingTableError(null), false);
});

console.log(`\n${passed} checks passed, 0 failed.`);
