import { v2 as cloudinary } from 'cloudinary';

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

const RETENTION = {
  '1h': 60 * 60,
  '6h': 6 * 60 * 60,
  '24h': 24 * 60 * 60,
  '7d': 7 * 24 * 60 * 60,
  '30d': 30 * 24 * 60 * 60,
  permanent: null,
};

export default function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  if (!process.env.CLOUDINARY_API_SECRET || !process.env.CLOUDINARY_CLOUD_NAME || !process.env.CLOUDINARY_API_KEY) {
    return res.status(503).json({ error: 'Konfigurasi Cloudinary belum lengkap' });
  }

  try {
    const requested = String(req.body?.retention || 'permanent');
    if (!Object.prototype.hasOwnProperty.call(RETENTION, requested)) {
      return res.status(400).json({ error: 'Pilihan masa simpan tidak valid' });
    }

    const timestamp = Math.floor(Date.now() / 1000);
    const folder = 'roxylabs';
    const tags = ['roxylabs', requested === 'permanent' ? 'roxylabs_permanent' : `roxylabs_exp_${requested}`];
    const context = requested === 'permanent'
      ? 'retention=permanent'
      : `retention=${requested}|expires_at=${timestamp + RETENTION[requested]}`;

    const params = { timestamp, folder, tags: tags.join(','), context };
    const signature = cloudinary.utils.api_sign_request(params, process.env.CLOUDINARY_API_SECRET);

    return res.status(200).json({
      signature, timestamp, folder, tags: tags.join(','), context,
      cloudName: process.env.CLOUDINARY_CLOUD_NAME,
      apiKey: process.env.CLOUDINARY_API_KEY,
      retention: requested,
    });
  } catch {
    return res.status(500).json({ error: 'Gagal membuat signature upload' });
  }
}
