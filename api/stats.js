import { v2 as cloudinary } from 'cloudinary';

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

const countSince = async (resource_type, start_at) => {
  const result = await cloudinary.api.resources({
    resource_type, type: 'upload', prefix: 'roxylabs/', max_results: 1,
    ...(start_at ? { start_at } : {}),
  });
  return Number(result.total_count || 0);
};

export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });
  if (!process.env.CLOUDINARY_API_SECRET) return res.status(503).json({ error: 'Cloudinary belum dikonfigurasi' });

  try {
    const now = new Date();
    const today = new Date(now); today.setUTCHours(0, 0, 0, 0);
    const month = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    const types = ['image', 'video', 'raw'];

    const totals = await Promise.all(types.map(async type => ({
      total: await countSince(type),
      today: await countSince(type, today.toISOString()),
      month: await countSince(type, month.toISOString()),
    })));

    return res.status(200).json({
      status: 'online',
      checkedAt: now.toISOString(),
      timezone: 'UTC',
      totals: totals.reduce((acc, item) => ({
        all: acc.all + item.total,
        today: acc.today + item.today,
        month: acc.month + item.month,
      }), { all: 0, today: 0, month: 0 }),
    });
  } catch (error) {
    console.error('Stats error:', error);
    return res.status(502).json({ error: 'Gagal mengambil statistik Cloudinary' });
  }
}
