/**
 * Request metadata for login/activity logging (Super Admin, 2026-12-16).
 * Reads IP + geo from Vercel edge headers and parses the user-agent into
 * device / browser / OS. Server-only; no external geo lookup is made.
 */

export interface RequestMeta {
  ip_address: string;
  user_agent: string;
  device: string;
  browser: string;
  os: string;
  country: string;
  region: string;
  city: string;
}

function parseUserAgent(ua: string): { device: string; browser: string; os: string } {
  const s = ua || '';
  let os = 'Unknown OS';
  if (/Windows NT/i.test(s)) os = 'Windows';
  else if (/Android/i.test(s)) os = 'Android';
  else if (/iPhone|iPad|iPod/i.test(s)) os = 'iOS';
  else if (/Mac OS X/i.test(s)) os = 'macOS';
  else if (/CrOS/i.test(s)) os = 'ChromeOS';
  else if (/Linux/i.test(s)) os = 'Linux';

  let browser = 'Unknown browser';
  if (/Edg\//i.test(s)) browser = 'Edge';
  else if (/OPR\/|Opera/i.test(s)) browser = 'Opera';
  else if (/SamsungBrowser/i.test(s)) browser = 'Samsung Internet';
  else if (/Firefox\//i.test(s)) browser = 'Firefox';
  else if (/Chrome\//i.test(s)) browser = 'Chrome';
  else if (/Safari\//i.test(s)) browser = 'Safari';

  let device = 'Desktop';
  if (/iPad|Tablet/i.test(s)) device = 'Tablet';
  else if (/Mobi|Android|iPhone|iPod/i.test(s)) device = 'Mobile';

  return { device, browser, os };
}

export function requestMeta(req: Request): RequestMeta {
  const h = req.headers;
  const forwarded = h.get('x-forwarded-for') || '';
  const ip =
    forwarded.split(',')[0]?.trim() ||
    h.get('x-real-ip') ||
    '';
  const ua = h.get('user-agent') || '';
  const { device, browser, os } = parseUserAgent(ua);
  const decode = (v: string | null) => {
    if (!v) return '';
    try { return decodeURIComponent(v); } catch { return v; }
  };
  return {
    ip_address: ip,
    user_agent: ua.slice(0, 500),
    device,
    browser,
    os,
    country: decode(h.get('x-vercel-ip-country')),
    region: decode(h.get('x-vercel-ip-country-region')),
    city: decode(h.get('x-vercel-ip-city')),
  };
}

/**
 * Insert a cd_login_logs row with rich metadata, falling back to the
 * original (user_id, event) columns if the activity migration
 * (supabase/super-admin-activity-schema.sql) has not been run yet.
 * Never throws — logging must not break the caller's flow.
 */
export async function insertLoginLog(
  db: { from: (t: string) => { insert: (row: Record<string, unknown>) => PromiseLike<{ error: unknown }> } },
  userId: string,
  event: string,
  req: Request
): Promise<void> {
  try {
    const meta = requestMeta(req);
    const rich = await db.from('cd_login_logs').insert({ user_id: userId, event, ...meta });
    if (rich.error) {
      await db.from('cd_login_logs').insert({ user_id: userId, event });
    }
  } catch {
    /* logging is best-effort */
  }
}
