import { Router } from 'express';
import crypto from 'node:crypto';

const router = Router();
const SESSION_SECRET = process.env.AUTH_SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const COOKIE_NAME = 'terraps_session';

function getGoogleClientId() {
  return (process.env.GOOGLE_CLIENT_ID || '').trim();
}

function signSession(payload) {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifySession(token) {
  if (!token || !token.includes('.')) return null;
  const [encoded, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  if (sig.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try {
    const data = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (data.exp && Date.now() > data.exp) return null;
    return data;
  } catch {
    return null;
  }
}

function parseCookies(cookieHeader = '') {
  const out = {};
  for (const part of String(cookieHeader).split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) out[k] = decodeURIComponent(v);
  }
  return out;
}

router.get('/config', (_req, res) => {
  const clientId = getGoogleClientId();
  res.json({
    enabled: Boolean(clientId),
    clientId,
  });
});

router.get('/me', (req, res) => {
  const cookies = parseCookies(req.headers.cookie || '');
  const session = verifySession(cookies[COOKIE_NAME]);
  res.json({ user: session ? session.user : null });
});

router.post('/google', async (req, res) => {
  try {
    const clientId = getGoogleClientId();
    if (!clientId) {
      return res.status(503).json({ error: 'GOOGLE_CLIENT_ID is not configured on the server.' });
    }
    const { credential } = req.body || {};
    if (!credential) {
      return res.status(400).json({ error: 'Missing Google credential token.' });
    }

    const verifyRes = await fetch(
      `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(String(credential))}`
    );
    const info = await verifyRes.json();
    if (!verifyRes.ok || !info.sub || info.aud !== clientId) {
      return res.status(401).json({ error: 'Invalid Google ID token.' });
    }

    const user = {
      sub: info.sub,
      email: info.email,
      name: info.name || info.email,
      picture: info.picture || '',
    };

    const token = signSession({
      user,
      exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
    });

    res.cookie(COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: req.secure || req.headers['x-forwarded-proto'] === 'https',
      maxAge: 7 * 24 * 60 * 60 * 1000,
      path: '/',
    });

    res.json({ user });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Google sign-in failed.' });
  }
});

router.post('/logout', (_req, res) => {
  res.clearCookie(COOKIE_NAME, { path: '/' });
  res.json({ ok: true });
});

export default router;
