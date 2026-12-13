import { v2 as cloudinary } from 'cloudinary';

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

const EXPIRY = {
  '1h': 60 * 60,
  '6h': 6 * 60 * 60,
  '24h': 24 * 60 * 60,
  '7d': 7 * 24 * 60 * 60,
  '30d': 30 * 24 * 60 * 60,
};

export default async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  if (!process.env.CRON_SECRET || req.headers.authorization !== `Bearer ${process.env.CRON_SECRET}`) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  try {
    let deleted = 0;
    const now = Math.floor(Date.now() / 1000);

    for (const [duration, seconds] of Object.entries(EXPIRY)) {
      for (const resource_type of ['image', 'video', 'raw']) {
      let next_cursor;
      do {
        const page = await cloudinary.api.resources_by_tag(`roxylabs_exp_${duration}`, {
          resource_type, max_results: 100, ...(next_cursor ? { next_cursor } : {}),
        });
        const expired = (page.resources || []).filter(asset =>
          Number(asset.created_at ? Date.parse(asset.created_at) / 1000 : now) + seconds <= now
        );
        for (const asset of expired) {
          await cloudinary.uploader.destroy(asset.public_id, { resource_type, invalidate: true });
          deleted++;
        }
        next_cursor = page.next_cursor;
      } while (next_cursor);
      }
    }

    return res.status(200).json({ success: true, deleted, checkedAt: new Date().toISOString() });
  } catch (error) {
    console.error('Cleanup error:', error);
    return res.status(500).json({ error: 'Cleanup gagal dijalankan' });
  }
}
