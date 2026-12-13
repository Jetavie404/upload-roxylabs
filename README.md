# RoxyLabs Upload

Cloud media uploader berbasis Cloudinary dengan UI Liquid Glass, preview media, direct link, retensi file, dan statistik upload.

## Fitur

- Upload gambar, GIF, video, dan audio.
- Preview gambar/video setelah upload.
- Masa simpan: 1 jam, 6 jam, 24 jam, 7 hari, 30 hari, atau permanen.
- Retensi disimpan sebagai tag/context Cloudinary, bukan hanya localStorage.
- Cleanup menghapus file kedaluwarsa untuk resource image, video, dan raw.
- Statistik jumlah seluruh upload, hari ini, dan bulan ini.
- Statistik tanggal memakai zona waktu Asia/Jakarta (WIB).
- Status API dan runtime instance function.
- Riwayat unggahan tersimpan lokal di browser/perangkat.

## Konfigurasi Vercel

Tambahkan Environment Variables berikut pada Vercel:

| Variable | Keterangan |
| --- | --- |
| `CLOUDINARY_CLOUD_NAME` | Cloud name Cloudinary |
| `CLOUDINARY_API_KEY` | API key Cloudinary |
| `CLOUDINARY_API_SECRET` | API secret Cloudinary |
| `CRON_SECRET` | Secret acak untuk mengamankan cleanup |

Jangan pernah menaruh API Secret atau CRON Secret di kode frontend.

## Retensi & Auto Cleanup

Vercel Cron memanggil `/api/cleanup` setiap hari. File dengan masa simpan terbatas akan ditandai berdasarkan pilihan retensi saat upload dan dihapus setelah melewati batas waktunya.

**Penting:** jadwal bawaan dibuat harian agar kompatibel dengan Vercel Hobby. Jadi, file yang sudah kedaluwarsa bisa tetap tersedia sampai proses cleanup berikutnya berjalan (maksimal sekitar satu hari tambahan). Opsi 1 jam dan 6 jam adalah waktu kedaluwarsa, bukan jaminan penghapusan tepat pada menit tersebut. Untuk pembersihan lebih cepat, gunakan scheduler/plan yang mendukung pemanggilan sub-harian.

Pastikan `CRON_SECRET` sudah disetel di Vercel Production. Cron hanya berjalan pada deployment Production.

## API Routes

| Route | Fungsi |
| --- | --- |
| `POST /api/sign` | Membuat signature upload dengan pilihan retensi |
| `GET /api/stats` | Mengambil statistik dari Cloudinary |
| `GET /api/health` | Mengecek API dan runtime instance function |
| `GET /api/cleanup` | Menghapus media yang sudah kedaluwarsa; wajib Authorization Bearer CRON_SECRET |

Runtime instance bukan uptime global server. Vercel Functions bersifat serverless dan instance dapat dibuat ulang sewaktu-waktu.

## Deployment

Repository terhubung ke Vercel. Setelah environment variables disetel, deploy branch `main`.
