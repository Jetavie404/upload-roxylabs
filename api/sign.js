import { v2 as cloudinary } from 'cloudinary';

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

const RETENTION = {
  '1h': 3600, '6h': 21600, '24h': 86400,
  '7d': 604800, '30d': 2592000, permanent: null,
};

// Per-instance fallback limiter. Use Cloudflare WAF/Upstash for a durable global limit.
const attempts = globalThis.__roxylabsUploadAttempts ||= new Map();
const WINDOW_MS = 60_000;
const MAX_REQUESTS = 8;

function json(res, status, payload) {
  res.setHeader('Cache-Control', 'no-store');
  return res.status(status).json(payload);
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return json(res, 405, { error: 'Method not allowed' });
  }

  const origin = req.headers.origin;
  const host = req.headers.host;
  if (origin) {
    try {
      const parsed = new URL(origin);
      if (parsed.host !== host || !['https:', 'http:'].includes(parsed.protocol)) {
        return json(res, 403, { error: 'Origin tidak diizinkan' });
      }
    } catch {
      return json(res, 403, { error: 'Origin tidak valid' });
    }
  }

  if (!process.env.TURNSTILE_SECRET_KEY || !process.env.TURNSTILE_SITE_KEY) {
    return json(res, 503, { error: 'Proteksi anti-bot belum dikonfigurasi. Hubungi administrator.' });
  }
  if (!process.env.CLOUDINARY_API_SECRET || !process.env.CLOUDINARY_CLOUD_NAME || !process.env.CLOUDINARY_API_KEY) {
    return json(res, 503, { error: 'Konfigurasi Cloudinary belum lengkap' });
  }

  const ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown').split(',')[0].trim();
  const now = Date.now();
  const previous = attempts.get(ip);
  if (previous && now - previous.startedAt < WINDOW_MS && previous.count >= MAX_REQUESTS) {
    res.setHeader('Retry-After', String(Math.ceil((WINDOW_MS - (now - previous.startedAt)) / 1000)));
    return json(res, 429, { error: 'Terlalu banyak permintaan. Coba lagi sebentar.' });
  }
  if (!previous || now - previous.startedAt >= WINDOW_MS) attempts.set(ip, { startedAt: now, count: 1 });
  else previous.count++;

  try {
    const token = String(req.body?.turnstileToken || '');
    if (!token || token.length > 2048) return json(res, 400, { error: 'Verifikasi anti-bot diperlukan.' });

    const verifyBody = new URLSearchParams({
      secret: process.env.TURNSTILE_SECRET_KEY,
      response: token,
      remoteip: ip,
    });
    const verifyResponse = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: verifyBody,
      signal: AbortSignal.timeout(8000),
    });
    if (!verifyResponse.ok) return json(res, 502, { error: 'Layanan verifikasi sedang bermasalah.' });
    const verification = await verifyResponse.json();
    if (!verification.success || (verification.hostname && verification.hostname !== new URL(origin || `https://${host}`).hostname)) {
      return json(res, 403, { error: 'Verifikasi anti-bot gagal. Silakan coba lagi.' });
    }

    const requested = String(req.body?.retention || 'permanent');
    if (!Object.prototype.hasOwnProperty.call(RETENTION, requested)) {
      return json(res, 400, { error: 'Pilihan masa simpan tidak valid' });
    }

    const timestamp = Math.floor(Date.now() / 1000);
    const folder = 'roxylabs';
    const tags = ['roxylabs', requested === 'permanent' ? 'roxylabs_permanent' : `roxylabs_exp_${requested}`];
    const context = requested === 'permanent'
      ? 'retention=permanent'
      : `retention=${requested}|expires_at=${timestamp + RETENTION[requested]}`;
    const params = { timestamp, folder, tags: tags.join(','), context };
    const signature = cloudinary.utils.api_sign_request(params, process.env.CLOUDINARY_API_SECRET);

    return json(res, 200, {
      signature, timestamp, folder, tags: tags.join(','), context,
      cloudName: process.env.CLOUDINARY_CLOUD_NAME,
      apiKey: process.env.CLOUDINARY_API_KEY,
      retention: requested,
    });
  } catch (error) {
    console.error('Upload signing error:', error);
    return json(res, 500, { error: 'Gagal membuat otorisasi upload' });
  }
}
