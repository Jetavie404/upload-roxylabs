# RoxyLabs Upload

Media uploader berbasis Cloudinary dengan antarmuka Liquid Glass, preview media, direct link, dan masa simpan otomatis.

## Fitur

- Upload gambar, GIF, video, dan audio ke Cloudinary.
- Preview gambar/video setelah upload.
- Pilihan masa simpan: 1 jam, 6 jam, 24 jam, 7 hari, 30 hari, atau permanen.
- File sementara diberi tag retensi dan dibersihkan otomatis oleh endpoint terjadwal.
- Dashboard statistik total upload, upload hari ini, upload bulan ini, dan status API.
- Statistik harian/bulanan menggunakan zona waktu Asia/Jakarta.
- Riwayat unggahan lokal pada browser/perangkat.

## Environment Variables

Atur di Vercel Project Settings → Environment Variables:

| Variable | Keterangan |
| --- | --- |
| `CLOUDINARY_CLOUD_NAME` | Cloud name Cloudinary |
| `CLOUDINARY_API_KEY` | API key Cloudinary |
| `CLOUDINARY_API_SECRET` | API secret Cloudinary |
| `CRON_SECRET` | Secret acak untuk mengamankan endpoint cleanup |

Jangan pernah menaruh `CLOUDINARY_API_SECRET` atau `CRON_SECRET` di frontend.

## Auto Cleanup

Vercel Cron memanggil `/api/cleanup` setiap hari. Endpoint memeriksa tag masa simpan pada resource image, video, dan raw, lalu menghapus aset yang sudah kedaluwarsa melalui Cloudinary.

**Catatan jadwal:** konfigurasi saat ini menggunakan jadwal harian agar kompatibel dengan Vercel Hobby. Karena itu, penghapusan dapat terlambat hingga sekitar satu hari setelah waktu kedaluwarsa. Pilihan 1 jam/6 jam menentukan kapan file mulai kedaluwarsa, bukan jaminan penghapusan tepat pada menit tersebut. Untuk cleanup yang lebih sering, gunakan plan/scheduler yang mengizinkan cron sub-harian.

Tambahkan nilai `CRON_SECRET` di Vercel sebelum mengandalkan cleanup otomatis. Cron hanya berjalan pada deployment Production.

## API

- `POST /api/sign` — membuat signature upload dan metadata retensi.
- `GET /api/stats` — statistik upload dari Cloudinary.
- `GET /api/health` — status API dan runtime instance function.
- `GET /api/cleanup` — proses penghapusan file kedaluwarsa; wajib header `Authorization: Bearer <CRON_SECRET>`.

Runtime instance pada kartu dashboard bukan uptime global server. Vercel Functions bersifat serverless dan dapat membuat instance baru sewaktu-waktu.

## Development

Project menggunakan Node.js, Vercel Functions, dan package `cloudinary`.

Deploy melalui integrasi GitHub → Vercel setelah environment variables dikonfigurasi.
