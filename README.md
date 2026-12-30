# Pencatat Keuanganku

Aplikasi web pencatatan pemasukan dan pengeluaran pribadi menggunakan **Next.js, Supabase Auth, dan Supabase PostgreSQL**. Data disimpan online dan dapat diakses dari perangkat berbeda setelah masuk menggunakan akun yang sama.

## Fitur aplikasi

- Daftar akun dan login dengan email/password melalui Supabase Auth.
- Reset kata sandi melalui tautan aman yang dikirim ke email pengguna.
- Tambah transaksi pemasukan atau pengeluaran.
- Kategori tertutup: `Makanan`, `Transport`, `Belanja`, `Tagihan`, `Gaji`, `Lainnya`.
- Saldo awal bulanan yang dapat diisi manual atau diambil dari saldo akhir bulan sebelumnya.
- Saldo akhir bulanan dihitung dari saldo awal + pemasukan - pengeluaran.
- Riwayat transaksi dengan filter tipe, dibagi 10 transaksi per halaman, pengeditan tanggal/jumlah/deskripsi/kategori, serta penghapusan transaksi.
- Edit transaksi disimpan langsung ke `public.transactions` melalui operasi Supabase `UPDATE`; setelah berhasil, riwayat dan ringkasan bulanan dimuat ulang.
- Ekspor laporan keuangan bulanan dalam format Excel (`.xlsx`).
- **Dashboard Analitik** untuk bulan yang dipilih: tombol di samping **Laporan Bulanan** membuat dashboard HTML mandiri di tab baru (grafik arus kas harian, komposisi kategori, arus kas mingguan, distribusi ukuran transaksi, 10 pengeluaran terbesar, tabel transaksi dan ringkasan harian, serta tombol cetak/PDF). Tema dashboard mengikuti tema aplikasi aktif saat dibuat.
- Halaman **Kebijakan Privasi**, **Syarat & Ketentuan**, dan **Pusat Bantuan** yang dapat dibuka tanpa login melalui footer aplikasi. Tautan persetujuan juga ditampilkan saat mendaftar akun.
- Row Level Security (RLS) agar pengguna hanya dapat membaca dan mengelola transaksinya sendiri.
- Layout responsif untuk desktop dan ponsel.

## Logo

Logo aplikasi adalah **Tunas Koin**: koin dengan tunas dua daun yang tumbuh dari atasnya. Mark digambar putih di atas kotak hijau membulat untuk menggambarkan keuangan yang tumbuh dan teratur.

- Mark header: `app/brand-mark.tsx` (SVG inline, memakai `currentColor`).
- Favicon/app icon: `app/icon.svg` dan `app/apple-icon.png` (180x180).
- Warna: hijau `#176b55` (mode terang) atau `#21795e` (mode gelap) dengan glyph putih.
- Saat mengubah mark, periksa tampilan di kotak header 43px (39px di ponsel) dan favicon 16px.

## Teknologi

- Next.js 15 + React 19 + TypeScript
- Supabase Auth
- Supabase PostgreSQL dengan Row Level Security
- Vercel (opsi deployment)

## Jalankan secara lokal

Persyaratan: Node.js versi LTS yang kompatibel dengan Next.js dan akun Supabase.

1. Clone repository dan masuk ke folder project:

   ```bash
   git clone https://github.com/subhanaristiadi/pencatat-keuanganku.git
   cd pencatat-keuanganku
   npm install
   ```

2. Buat project Supabase di dashboard Supabase.
3. Buka **SQL Editor** pada project Supabase, lalu jalankan isi file [`supabase/schema.sql`](supabase/schema.sql).
4. Di pengaturan API project Supabase, salin Project URL dan publishable key (atau anon key lama yang masih didukung).
5. Salin `.env.example` menjadi `.env.local`, kemudian isi:

   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_ID.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_SUPABASE_PUBLISHABLE_OR_ANON_KEY
   ```

6. Jalankan aplikasi:

   ```bash
   npm run dev
   ```

7. Buka http://localhost:3000 dan buat akun. Jika konfirmasi email aktif di Supabase, ikuti email konfirmasi sebelum login.

## Deploy ke Vercel

1. Import repository ini ke Vercel.
2. Tambahkan `NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_ANON_KEY` pada Environment Variables Vercel untuk environment yang digunakan.
3. Deploy. Setelah perubahan environment variables, lakukan redeploy.
4. Pada Supabase Auth URL Configuration, atur **Site URL** ke domain deployment (misalnya `https://pencatat-keuanganku.vercel.app`) dan tambahkan domain yang sama pada **Redirect URLs**. Tambahkan juga `http://localhost:3000/` bila reset password akan diuji secara lokal.
5. Uji daftar akun, login, **Lupa password**, tambah transaksi, edit transaksi (tanggal, jumlah, deskripsi, kategori), refresh untuk memastikan perubahan tetap tersimpan di Supabase, filter bulan, saldo awal manual, pengambilan saldo akhir bulan sebelumnya, saldo akhir, ekspor laporan Excel (`.xlsx`), tombol **Dashboard Analitik** (termasuk bulan tanpa transaksi dan isi lampiran), serta akses dari perangkat/browser lain.

## Reset kata sandi

Pada layar masuk, pengguna dapat memilih **Lupa password?**, memasukkan alamat email, lalu aplikasi meminta Supabase mengirimkan email berisi tautan reset. Pesan setelah permintaan dibuat netral agar aplikasi tidak mengungkap apakah sebuah alamat email terdaftar.

Saat tautan dibuka, pengguna kembali ke aplikasi untuk membuat kata sandi baru. Aplikasi kemudian mengeluarkan sesi reset dan meminta pengguna masuk dengan kata sandi baru.

Sebelum fitur digunakan di production, pastikan konfigurasi berikut sudah disimpan di **Supabase Dashboard → Authentication → URL Configuration**:

- **Site URL**: domain production aplikasi, misalnya `https://pencatat-keuanganku.vercel.app`.
- **Redirect URLs**: `https://pencatat-keuanganku.vercel.app/`.
- Untuk pengujian lokal, tambahkan `http://localhost:3000/` pada **Redirect URLs**.

Email reset menggunakan template **Reset Password** dan pengirim email yang dikonfigurasi pada Supabase Authentication. Periksa folder spam bila email belum terlihat.

## Skema database

Tabel `public.transactions` memiliki kolom:

| Kolom | Tipe | Aturan |
|---|---|---|
| `id` | UUID | Primary key otomatis |
| `user_id` | UUID | Pemilik transaksi; referensi ke `auth.users` |
| `tanggal` | DATE | Tanggal transaksi |
| `tipe` | TEXT | `pemasukan` atau `pengeluaran` |
| `jumlah` | NUMERIC(14,2) | Harus lebih besar dari 0 |
| `deskripsi` | TEXT | Wajib diisi, maksimal 500 karakter |
| `kategori` | TEXT | Salah satu kategori resmi |
| `created_at` | TIMESTAMPTZ | Waktu pembuatan otomatis |

Database menerapkan constraint untuk tipe, kategori, jumlah, dan deskripsi. RLS membatasi operasi berdasarkan `auth.uid() = user_id`.

Tabel `public.monthly_balances` menyimpan saldo awal per pengguna dan bulan. Saldo akhir tidak disimpan terpisah; nilainya dihitung sebagai saldo awal + total pemasukan - total pengeluaran. Kedua tabel menggunakan Row Level Security.

## Keamanan penting

- **Jangan pernah** menaruh Supabase `service_role` key di `.env.local` frontend atau variabel yang diawali `NEXT_PUBLIC_`.
- Publishable/anon key memang digunakan di browser; keamanan data bergantung pada kebijakan RLS yang benar.
- Jangan commit file `.env.local` atau data transaksi nyata.
- Template dashboard di `public/analytics-dashboard-template.html` hanya berisi tampilan dan logika; data bulanan diambil dari Supabase di browser setelah login lalu disuntikkan ke salinan HTML di memori, sehingga file publik tidak memuat data keuangan pengguna.
- Untuk produksi, pertimbangkan verifikasi email dan kebijakan kata sandi yang sesuai.

## Struktur repository

```text
app/                 UI dashboard, autentikasi, transaksi
app/(informasi)/     Halaman Kebijakan Privasi, Syarat & Ketentuan, dan Pusat Bantuan
app/site-footer.tsx  Footer tautan informasi di seluruh halaman aplikasi
app/brand-mark.tsx   Mark logo Tunas Koin untuk header
app/icon.svg         Favicon Tunas Koin
app/apple-icon.png   App icon iOS 180x180
lib/                 Supabase client, tipe data, generator dashboard analitik
lib/site-info.ts     Kontak resmi dan konfigurasi tautan informasi
public/analytics-dashboard-template.html  Template dashboard analitik (tanpa data nyata)
supabase/schema.sql  Skema tabel, constraints, index, RLS
docs/                Dokumentasi workflow dan testing
workflows/            Export n8n lama yang disanitasi (referensi)
```

Folder `workflows/` dan dokumentasi n8n lama dipertahankan sebagai referensi proyek sebelumnya. Aplikasi web ini tidak memerlukan Telegram atau n8n untuk pencatatan transaksi sehari-hari.

## Status verifikasi

Kode sumber sudah ditambahkan ke repository, tetapi belum dapat dianggap production-ready sebelum dependency install/build, konfigurasi Supabase, dan uji end-to-end dilakukan pada environment yang memiliki akses ke project Supabase. Untuk database yang sudah ada, jalankan pembaruan SQL pada `supabase/schema.sql` di Supabase SQL Editor agar tabel saldo awal tersedia. Lihat [panduan setup dan testing](docs/web-app-setup.md).
