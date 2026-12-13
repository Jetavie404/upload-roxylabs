import { v2 as cloudinary } from 'cloudinary';

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

const countMatching = async (createdAtFilter = '') => {
  const expression = ['folder=roxylabs', createdAtFilter].filter(Boolean).join(' AND ');
  const result = await cloudinary.search.expression(expression).max_results(1).execute();
  return Number(result.total_count || 0);
};

export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });
  if (!process.env.CLOUDINARY_API_SECRET) return res.status(503).json({ error: 'Cloudinary belum dikonfigurasi' });

  try {
    const now = new Date();
    const today = new Date(now); today.setUTCHours(0, 0, 0, 0);
    const month = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    const [all, daily, monthly] = await Promise.all([
      countMatching(),
      countMatching(`created_at>${today.toISOString()}`),
      countMatching(`created_at>${month.toISOString()}`),
    ]);

    return res.status(200).json({
      status: 'online',
      checkedAt: now.toISOString(),
      timezone: 'UTC',
      totals: { all, today: daily, month: monthly },
    });
  } catch (error) {
    console.error('Stats error:', error);
    return res.status(502).json({ error: 'Gagal mengambil statistik Cloudinary' });
  }
}
