/**
 * push-send.ts — send real Web Push messages (title/body/url) to stored
 * subscriptions, with no extra dependency.
 *
 * WHY HAND-ROLLED: the repo has no `web-push` package. The existing
 * /api/push/test route only sends a no-body VAPID "ping". A real
 * broadcast needs payload encryption (RFC 8291, aes128gcm content
 * encoding) — implemented here with Node's built-in crypto (ECDH
 * P-256 + HKDF-SHA256 + AES-128-GCM). The service worker
 * (public/sw.js) already accepts a JSON body { title, body, url }.
 *
 * VAPID (RFC 8292): ES256 JWT signed with VAPID_PRIVATE_KEY; keys come
 * only from env, never committed:
 *   NEXT_PUBLIC_VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT
 * If any is missing, pushConfigStatus() names them and senders must
 * report "not configured" instead of pretending to send.
 */
import crypto from 'node:crypto';
import type { PushRecord } from './subscriptions';
import { isAllowedPushEndpoint } from './security/push-endpoint';

// ── base64url helpers ────────────────────────────────────────────────────

function b64u(buf: Buffer): string {
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function b64uDecode(input: string): Buffer {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/');
  return Buffer.from(padded, 'base64');
}

// ── Config status ────────────────────────────────────────────────────────

export interface PushConfigStatus {
  configured: boolean;
  missing: string[];
}

export function pushConfigStatus(): PushConfigStatus {
  const missing = ['NEXT_PUBLIC_VAPID_PUBLIC_KEY', 'VAPID_PRIVATE_KEY', 'VAPID_SUBJECT'].filter(
    (name) => !process.env[name],
  );
  return { configured: missing.length === 0, missing };
}

// ── VAPID JWT (RFC 8292) ─────────────────────────────────────────────────

function buildVapidJwt(audience: string, subject: string): string {
  const privateRaw = process.env.VAPID_PRIVATE_KEY;
  const publicRaw = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  if (!privateRaw || !publicRaw) throw new Error('VAPID keys are not configured.');
  const pubPoint = b64uDecode(publicRaw);
  if (pubPoint.length !== 65 || pubPoint[0] !== 0x04) {
    throw new Error('NEXT_PUBLIC_VAPID_PUBLIC_KEY must be the base64url uncompressed P-256 point.');
  }
  const d = b64uDecode(privateRaw);
  if (d.length !== 32) {
    throw new Error('VAPID_PRIVATE_KEY must be the base64url 32-byte P-256 private key.');
  }
  const jwk = {
    kty: 'EC',
    crv: 'P-256',
    x: b64u(pubPoint.subarray(1, 33)),
    y: b64u(pubPoint.subarray(33, 65)),
    d: b64u(d),
  };
  const privateKey = crypto.createPrivateKey({ key: jwk, format: 'jwk' });
  const header = b64u(Buffer.from(JSON.stringify({ typ: 'vapid', alg: 'ES256' })));
  const payload = b64u(
    Buffer.from(
      JSON.stringify({
        aud: audience,
        exp: Math.floor(Date.now() / 1000) + 12 * 60 * 60,
        sub: subject,
      }),
    ),
  );
  const signingInput = `${header}.${payload}`;
  const signature = crypto.sign('sha256', Buffer.from(signingInput), {
    key: privateKey,
    dsaEncoding: 'ieee-p1363',
  });
  return `${signingInput}.${b64u(signature)}`;
}

// ── Payload encryption (RFC 8291, aes128gcm) ─────────────────────────────

function hkdfExpand(prk: Buffer, info: Buffer, length: number): Buffer {
  // HKDF-Expand with SHA-256; length <= 32 here, but implement generally.
  const blocks: Buffer[] = [];
  let previous = Buffer.alloc(0);
  let counter = 1;
  let produced = 0;
  while (produced < length) {
    previous = crypto
      .createHmac('sha256', prk)
      .update(Buffer.concat([previous, info, Buffer.from([counter])]))
      .digest();
    blocks.push(previous);
    produced += previous.length;
    counter += 1;
  }
  return Buffer.concat(blocks).subarray(0, length);
}

function hkdfExtract(salt: Buffer, ikm: Buffer): Buffer {
  return crypto.createHmac('sha256', salt).update(ikm).digest();
}

/**
 * Encrypt `plaintext` for one subscription. Returns the aes128gcm body:
 * salt(16) || record-size(4, BE) || key-id-length(1) || sender public
 * key(65) || AES-128-GCM ciphertext (plaintext + 0x02 delimiter + tag).
 */
export function encryptPushPayload(
  plaintext: Buffer,
  p256dh: string,
  auth: string,
): Buffer {
  const uaPublic = b64uDecode(p256dh);
  const authSecret = b64uDecode(auth);
  if (uaPublic.length !== 65 || uaPublic[0] !== 0x04) {
    throw new Error('Subscription p256dh key is not a valid P-256 point.');
  }
  if (authSecret.length < 16) {
    throw new Error('Subscription auth secret is too short.');
  }

  // Ephemeral sender key pair + ECDH shared secret.
  const ecdh = crypto.createECDH('prime256v1');
  const asPublic = ecdh.generateKeys(); // 65-byte uncompressed point
  const ecdhSecret = ecdh.computeSecret(uaPublic);

  // IKM bound to both public keys (RFC 8291 §3.3).
  const prkKey = hkdfExtract(authSecret, ecdhSecret);
  const keyInfo = Buffer.concat([
    Buffer.from('WebPush: info\0', 'utf8'),
    uaPublic,
    asPublic,
  ]);
  const ikm = hkdfExpand(prkKey, keyInfo, 32);

  // Content encryption key + nonce (RFC 8188 via RFC 8291 §3.4).
  const salt = crypto.randomBytes(16);
  const prk = hkdfExtract(salt, ikm);
  const cek = hkdfExpand(prk, Buffer.from('Content-Encoding: aes128gcm\0', 'utf8'), 16);
  const nonce = hkdfExpand(prk, Buffer.from('Content-Encoding: nonce\0', 'utf8'), 12);

  // Single final record: plaintext || 0x02 delimiter, AES-128-GCM.
  const cipher = crypto.createCipheriv('aes-128-gcm', cek, nonce);
  const ciphertext = Buffer.concat([
    cipher.update(Buffer.concat([plaintext, Buffer.from([0x02])])),
    cipher.final(),
    cipher.getAuthTag(),
  ]);

  const header = Buffer.alloc(16 + 4 + 1);
  salt.copy(header, 0);
  header.writeUInt32BE(4096, 16); // record size
  header[20] = asPublic.length; // key-id length (65)
  return Buffer.concat([header, asPublic, ciphertext]);
}

// ── Send ─────────────────────────────────────────────────────────────────

export interface PushMessage {
  title: string;
  body: string;
  url: string; // same-origin path, e.g. "/templates"
}

export interface PushSendResult {
  id: string;
  ok: boolean;
  status: number; // HTTP status from push service, 0 on network error
  gone: boolean; // 404/410 — subscription dead, caller should delete it
  error?: string;
}

/** Send one message to one subscription. Never throws. */
export async function sendPush(record: PushRecord, message: PushMessage): Promise<PushSendResult> {
  const base: PushSendResult = { id: record.id, ok: false, status: 0, gone: false };
  if (!isAllowedPushEndpoint(record.endpoint)) {
    return { ...base, error: 'Stored push endpoint is not an allowed push service.' };
  }
  let audience: string;
  try {
    audience = new URL(record.endpoint).origin;
  } catch {
    return { ...base, error: 'Stored push endpoint is not a valid URL.' };
  }
  let jwt: string;
  let body: Buffer;
  try {
    jwt = buildVapidJwt(audience, process.env.VAPID_SUBJECT as string);
    body = encryptPushPayload(
      Buffer.from(JSON.stringify(message), 'utf8'),
      record.p256dh,
      record.auth,
    );
  } catch (err) {
    return { ...base, error: err instanceof Error ? err.message : 'Could not prepare the push.' };
  }
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY as string;
  let res: Response;
  try {
    res = await fetch(record.endpoint, {
      method: 'POST',
      headers: {
        Authorization: `vapid t=${jwt}, k=${publicKey}`,
        'Crypto-Key': `p256ecdsa=${publicKey}`,
        'Content-Encoding': 'aes128gcm',
        'Content-Type': 'application/octet-stream',
        TTL: '86400',
        Urgency: 'normal',
      },
      body: new Uint8Array(body),
      signal: AbortSignal.timeout(15_000),
    });
  } catch (err) {
    return {
      ...base,
      error: `Could not reach the push service: ${err instanceof Error ? err.message : 'network error'}`,
    };
  }
  if (res.status === 404 || res.status === 410) {
    return { ...base, status: res.status, gone: true, error: 'Subscription expired or removed in the browser.' };
  }
  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    return { ...base, status: res.status, error: `Push service refused (HTTP ${res.status}). ${detail.slice(0, 160)}` };
  }
  return { ...base, ok: true, status: res.status };
}
