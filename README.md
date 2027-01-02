# Pencatat Keuanganku

Aplikasi web pencatatan pemasukan dan pengeluaran pribadi menggunakan **Next.js, Supabase Auth, dan Supabase PostgreSQL**. Data disimpan online dan dapat diakses dari perangkat berbeda setelah masuk menggunakan akun yang sama.

## Fitur aplikasi

- Daftar akun dan login dengan email atau username. Login email diproses langsung oleh Supabase Auth; login username melalui route server `/api/auth/login` sehingga email akun tidak pernah dikirim ke browser. Kata sandi tetap diverifikasi oleh Supabase Auth. Semua alur (daftar, login email, login username, lupa password) dilindungi CAPTCHA Cloudflare Turnstile yang diverifikasi oleh Supabase Auth.
- Kata sandi baru minimal 8 karakter saat daftar dan reset password. Akun lama dengan kata sandi lebih pendek tetap dapat login; aturan 8 karakter berlaku saat membuat atau mengganti kata sandi.
- **Username wajib** saat mendaftar: 4–20 karakter, huruf kecil/angka/garis bawah (`_`), diawali huruf, diakhiri huruf/angka, tanpa `__`, unik tanpa membedakan huruf besar/kecil, dan menolak nama cadangan.
- Halaman **Profil** (`/profil`) untuk mengubah username (dengan verifikasi kata sandi saat ini dan jeda 7 hari), mengatur atau menghapus limit pengeluaran bulanan, mengelola kategori pengeluaran dan pemasukan, serta meminta penghapusan akun melalui email.
- **Kondisi Keuangan** di dashboard: membandingkan total pengeluaran bulan terpilih dengan limit bulanan — **Aman** (<80%), **Waspada** (80%–100%), **Tidak aman** (>100%), **Belum diatur** (limit kosong), atau **Belum berjalan** (bulan di masa depan).
- Reset kata sandi melalui tautan aman yang dikirim ke email pengguna.
- Tambah transaksi pemasukan atau pengeluaran.
- Kategori transaksi dapat dipersonalisasi per pengguna untuk **pengeluaran** (default: `Makanan`, `Transport`, `Belanja`, `Tagihan`, `Lainnya`) dan **pemasukan** (default: `Gaji`, `Lainnya`). Kategori dapat ditambah, diganti nama (transaksi lama ikut diperbarui), dan dihapus (transaksi dipindahkan ke kategori lain; minimal satu kategori per tipe). Tombol **Kelola** di samping label Kategori pada form transaksi membuka bagian kategori di halaman profil.
- Saldo awal bulanan otomatis memakai saldo akhir bulan sebelumnya. Nilai manual per bulan dapat disimpan sebagai pengecualian dan dikembalikan ke mode otomatis.
- Saldo akhir bulanan dihitung dari saldo awal + pemasukan - pengeluaran.
- Riwayat transaksi dengan filter tipe, dibagi 10 transaksi per halaman, pengeditan tipe/tanggal/jumlah/deskripsi/kategori, serta penghapusan transaksi.
- Edit transaksi disimpan langsung ke `public.transactions` melalui operasi Supabase `UPDATE`; setelah berhasil, riwayat dan ringkasan bulanan dimuat ulang.
- Ekspor laporan keuangan bulanan dalam format Excel (`.xlsx`).
- **Dashboard Analitik** untuk bulan yang dipilih: tombol di samping **Laporan Bulanan** membuat dashboard HTML mandiri di tab baru (grafik arus kas harian, komposisi kategori, arus kas mingguan, distribusi ukuran transaksi, 10 pengeluaran terbesar, tabel transaksi dan ringkasan harian, serta tombol cetak/PDF). Tema dashboard mengikuti tema aplikasi aktif saat dibuat.
- **Integrasi Telegram (opsional):** menghubungkan akun Telegram untuk mencatat transaksi lewat chat. Selama terhubung, bot mengirim satu pengingat harian sekitar pukul 18.00 WITA. Pengguna yang belum mencatat bertanggal hari itu mendapat ajakan mencatat; yang sudah mencatat mendapat ucapan terima kasih beserta jumlah transaksinya. Pencatatan dari web dan Telegram sama-sama dihitung. Bot Telegram saat ini masih memakai daftar kategori tetap (`Makanan`, `Transport`, `Belanja`, `Tagihan`, `Gaji`, `Lainnya`); transaksi dari bot yang memakai nama kategori lama tetap tampil di riwayat dan dapat diedit.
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
   SUPABASE_SERVICE_ROLE_KEY=YOUR_SUPABASE_SERVICE_ROLE_KEY
   TELEGRAM_BOT_TOKEN=YOUR_TELEGRAM_BOT_TOKEN
   TELEGRAM_WEBHOOK_SECRET=YOUR_RANDOM_WEBHOOK_SECRET
   TELEGRAM_BOT_USERNAME=YourBotUsername
   CRON_SECRET=YOUR_RANDOM_CRON_SECRET
   NEXT_PUBLIC_TURNSTILE_SITE_KEY=YOUR_TURNSTILE_SITE_KEY
   ```

   `SUPABASE_SERVICE_ROLE_KEY` hanya dipakai di server untuk login username dan fitur Telegram. `CRON_SECRET` melindungi endpoint pengingat harian. Jangan memberi awalan `NEXT_PUBLIC_` dan jangan membagikan nilainya. `NEXT_PUBLIC_TURNSTILE_SITE_KEY` adalah sitekey publik Cloudflare Turnstile; secret key Turnstile cukup disimpan di dashboard Supabase (Settings → Authentication → Bot and Abuse Protection), bukan di environment aplikasi.

6. Jalankan aplikasi:

   ```bash
   npm run dev
   ```

7. Buka http://localhost:3000 dan buat akun. Jika konfirmasi email aktif di Supabase, ikuti email konfirmasi sebelum login.

## Deploy ke Vercel

1. Import repository ini ke Vercel.
2. Tambahkan `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, variabel Telegram, `CRON_SECRET`, dan `NEXT_PUBLIC_TURNSTILE_SITE_KEY` pada Environment Variables Vercel untuk environment yang digunakan (Production, dan Preview bila dipakai). `SUPABASE_SERVICE_ROLE_KEY` dan `CRON_SECRET` hanya boleh disimpan sebagai variabel server, tanpa awalan `NEXT_PUBLIC_`. Aktifkan Turnstile di Supabase Settings → Authentication → Bot and Abuse Protection dengan secret key Cloudflare Turnstile.
3. Jalankan ulang `supabase/schema.sql` di Supabase SQL Editor agar tabel `public.categories` beserta RPC kategori, tabel `public.telegram_reminder_deliveries`, fungsi `public.telegram_claim_reminder`, dan fungsi saldo awal `public.get_effective_opening_balance` tersedia. Tanpa migrasi ini perubahan kategori tidak dapat disimpan (dashboard sementara memakai kategori default) dan endpoint pengingat akan mengembalikan error saat dijalankan.
4. Deploy. Setelah perubahan environment variables, lakukan redeploy.
5. Pada Supabase Auth URL Configuration, atur **Site URL** ke domain deployment (misalnya `https://pencatat-keuanganku.vercel.app`) dan tambahkan domain yang sama pada **Redirect URLs**. Tambahkan juga `http://localhost:3000/` bila reset password akan diuji secara lokal.
6. Uji daftar akun dengan username, login dengan email maupun username (termasuk username yang sudah diatur untuk akun lama), **Lupa password**, halaman **Profil** (ganti username dengan kata sandi, jeda 7 hari, simpan/hapus limit bulanan, kelola kategori pengeluaran/pemasukan, permintaan hapus akun), **Kondisi Keuangan** di dashboard, tambah transaksi, edit transaksi (tipe pemasukan/pengeluaran, tanggal, jumlah, deskripsi, kategori), tombol **Kelola** pada form transaksi, refresh untuk memastikan perubahan tetap tersimpan di Supabase, filter bulan, saldo awal otomatis dari saldo akhir bulan sebelumnya, override saldo awal manual, tombol **Pakai otomatis**, saldo akhir, ekspor laporan Excel (`.xlsx`), tombol **Dashboard Analitik** (termasuk bulan tanpa transaksi dan isi lampiran), pengingat harian Telegram, serta akses dari perangkat/browser lain.

## Pengingat harian Telegram

- `vercel.json` menjadwalkan `GET /api/cron/telegram-reminder` dengan cron `0 10 * * *` UTC, yaitu pukul 18.00 WITA. Pada paket Vercel Hobby, eksekusi dapat bergeser dalam rentang 18.00–18.59 WITA.
- Endpoint hanya menerima `Authorization: Bearer <CRON_SECRET>`. Vercel Cron mengirim header tersebut secara otomatis bila environment variable `CRON_SECRET` tersedia.
- Semua akun di `public.telegram_links` menerima satu pesan per tanggal WITA. Jika ada transaksi tersimpan dengan `tanggal` sama, pesannya berupa ucapan terima kasih dan jumlah transaksi; jika belum ada, pesannya berupa ajakan mencatat. Keduanya memiliki tombol **Buka aplikasi**.
- Klaim pengiriman disimpan di `public.telegram_reminder_deliveries` dengan primary key `(user_id, reminder_date)`. Pengguna berstatus `sent` atau `sending` dilewati pada eksekusi berikutnya. Baris `failed` dapat diklaim ulang pada hari yang sama.
- Kegagalan sementara Telegram dicoba ulang paling banyak satu kali dalam eksekusi yang sama. `retry_after` lebih dari dua detik tidak ditunggu; pengguna ditandai gagal dan dapat dicoba lagi lewat pemanggilan manual pada hari yang sama. Tidak ada pengiriman susulan untuk tanggal yang sudah lewat.
- Catatan pengiriman lebih tua dari 90 hari dibersihkan saat endpoint berjalan.

Untuk mencoba ulang pengiriman yang gagal pada hari yang sama, panggil endpoint produksi dengan secret yang sama:

```powershell
$headers = @{ Authorization = "Bearer $env:CRON_SECRET" }
Invoke-RestMethod -Uri "https://DOMAIN_PRODUKSI/api/cron/telegram-reminder" -Headers $headers
```

Respons berisi ringkasan `reminderDate`, `linked`, `sent`, `skipped`, dan `failed`.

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
| `kategori` | TEXT | Nama kategori transaksi milik pengguna (lihat `public.categories`) |
| `created_at` | TIMESTAMPTZ | Waktu pembuatan otomatis |

Database menerapkan constraint untuk tipe, jumlah, dan deskripsi. Batasan daftar tetap pada kolom `kategori` dilepas agar kategori buatan pengguna dapat disimpan. RLS membatasi operasi berdasarkan `auth.uid() = user_id`.

Tabel `public.monthly_balances` menyimpan override saldo awal manual per pengguna dan bulan. Bila bulan yang dipilih belum memiliki baris di tabel itu, RPC `public.get_effective_opening_balance(date)` menghitung saldo awal dari saldo awal tersimpan terakhir ditambah seluruh pemasukan dikurangi pengeluaran sampai akhir bulan sebelumnya. Baris yang sudah tersimpan tetap dianggap override manual; bulan tanpa baris otomatis mengikuti saldo akhir bulan sebelumnya. Saldo akhir tidak disimpan terpisah; nilainya dihitung sebagai saldo awal + total pemasukan - total pengeluaran. Tabel dan RPC menggunakan Row Level Security.

Tabel `public.profiles` menyimpan data profil per pengguna:

| Kolom | Tipe | Aturan |
|---|---|---|
| `user_id` | UUID | Primary key; referensi ke `auth.users` dengan cascade delete |
| `username` | TEXT | Unik (indeks unik), huruf kecil, 4–20 karakter, tidak boleh nama cadangan; `NULL` hanya untuk akun lama sebelum fitur username |
| `monthly_limit` | NUMERIC(14,2) | `NULL` atau lebih besar dari 0 |
| `username_changed_at` | TIMESTAMPTZ | Diisi otomatis oleh trigger saat username berubah; dasar jeda 7 hari |
| `created_at`, `updated_at` | TIMESTAMPTZ | Waktu pembuatan dan pembaruan |

RLS membatasi pengguna hanya dapat membaca dan mengubah profilnya sendiri. Hak `UPDATE` untuk role `authenticated` dibatasi pada kolom `username` dan `monthly_limit`. Trigger `on_auth_user_created_profile` membuat profil beserta kategori default saat pendaftaran dan menolak pendaftaran tanpa metadata `username`; trigger `profiles_before_update` menegakkan aturan username dan jeda 7 hari. RPC `is_username_available(text)` hanya mengembalikan boolean untuk cek ketersediaan username tanpa membuka data profil pengguna lain.

Tabel `public.categories` menyimpan kategori transaksi per pengguna:

| Kolom | Tipe | Aturan |
|---|---|---|
| `id` | UUID | Primary key otomatis |
| `user_id` | UUID | Pemilik kategori; referensi ke `auth.users` dengan cascade delete |
| `tipe` | TEXT | `pemasukan` atau `pengeluaran` |
| `name` | TEXT | 1–30 karakter; unik per pengguna per tipe tanpa membedakan huruf besar/kecil |
| `system_key` | TEXT | Kunci default opsional untuk pemetaan integrasi berikutnya (mis. `makanan`, `gaji`) |
| `sort_order` | INTEGER | Urutan tampilan kategori |
| `created_at`, `updated_at` | TIMESTAMPTZ | Waktu pembuatan dan pembaruan |

Pengguna hanya dapat membaca kategori miliknya lewat RLS. Perubahan dilakukan lewat RPC `create_category`, `rename_category` (mengganti nama kategori sekaligus memperbarui transaksi pengguna dengan tipe yang sama), dan `delete_category` (memindahkan transaksi ke kategori tujuan pada tipe yang sama sebelum menghapus; kategori terakhir pada suatu tipe tidak dapat dihapus). Kategori default untuk pengguna baru dibuat oleh trigger pendaftaran; pengguna lama yang belum punya kategori diisi saat `supabase/schema.sql` dijalankan.

Tabel `public.telegram_reminder_deliveries` mencatat klaim pengiriman pengingat harian: `user_id`, `reminder_date` (tanggal WITA), `message_kind` (`nudge` atau `thanks`), `transaction_count`, `status` (`sending`, `sent`, atau `failed`), `claimed_at`, `sent_at`, dan `error_code`. Primary key `(user_id, reminder_date)` mencegah pengiriman ganda. Tabel ini hanya dapat diakses `service_role`; klaim dilakukan lewat RPC `telegram_claim_reminder`.

## Keamanan penting

- **Jangan pernah** menaruh Supabase `service_role` key di `.env.local` frontend atau variabel yang diawali `NEXT_PUBLIC_`.
- Publishable/anon key memang digunakan di browser; keamanan data bergantung pada kebijakan RLS yang benar.
- Jangan commit file `.env.local` atau data transaksi nyata.
- Template dashboard di `public/analytics-dashboard-template.html` hanya berisi tampilan dan logika; data bulanan diambil dari Supabase di browser setelah login lalu disuntikkan ke salinan HTML di memori, sehingga file publik tidak memuat data keuangan pengguna.
- Verifikasi kata sandi saat ganti username dilakukan di UI dengan `signInWithPassword`. Aturan format, keunikan, dan jeda 7 hari ditegakkan di database, tetapi pemilik sesi yang valid secara teknis masih dapat memanggil API Supabase langsung tanpa memasukkan kata sandi. Untuk penegakan kata sandi di sisi server, diperlukan Edge Function.
- Login username di `/api/auth/login` memakai `SUPABASE_SERVICE_ROLE_KEY` di server untuk mencari `user_id` dari `public.profiles`, lalu mengambil email lewat Supabase Admin API dan memverifikasi kata sandi dengan `signInWithPassword` di server. Route meneruskan `captchaToken` ke `options.captchaToken` agar Supabase Auth yang memverifikasi Turnstile; jangan memverifikasi token yang sama dua kali karena token Turnstile sekali pakai. Respons hanya mengembalikan `access_token` dan `refresh_token` (tanpa email). Pastikan role `service_role` memiliki hak `SELECT` pada `public.profiles` (sudah disertakan di `supabase/schema.sql`). Jika key belum diatur, login email tetap berjalan dan login username mengembalikan pesan bahwa fitur belum dikonfigurasi.
- CAPTCHA Cloudflare Turnstile (mode Managed) aktif untuk daftar, login email, login username, dan lupa password. Token dikirim dari browser dan diverifikasi oleh Supabase Auth. Secret key Turnstile disimpan di dashboard Supabase (Settings → Authentication → Bot and Abuse Protection), bukan di Vercel. Jika CAPTCHA diaktifkan di Supabase, `NEXT_PUBLIC_TURNSTILE_SITE_KEY` wajib benar di environment aplikasi.
- Minimum password length diatur ke 8 di Supabase Authentication (Provider Email) dan divalidasi di form daftar serta reset password. Form login sengaja tidak membatasi panjang agar pengguna lama dengan kata sandi 6–7 karakter tetap bisa masuk; sesuai dokumentasi Supabase, pengguna lama tetap dapat login dengan kata sandi lamanya.
- Header keamanan (CSP, HSTS, X-Frame-Options, X-Content-Type-Options, Referrer-Policy, Permissions-Policy) diatur di `next.config.ts`. CSP memisahkan mode development (`unsafe-eval` untuk React refresh) dan production, serta mengizinkan Google Fonts dan Cloudflare Turnstile.
- Endpoint `/api/cron/telegram-reminder` hanya menerima `Authorization: Bearer <CRON_SECRET>`; tanpa secret yang cocok endpoint mengembalikan `401`. Jangan memberi awalan `NEXT_PUBLIC_` pada `CRON_SECRET`.
- Tombol **Request hapus akun** hanya membuka draft email ke `SITE_INFO.contactEmail`; akun tidak terhapus otomatis. Penghapusan dilakukan manual oleh pengelola setelah verifikasi.
- Saat menjalankan ulang `supabase/schema.sql` di project yang sudah ada, trigger pendaftaran baru langsung aktif. Akun yang dibuat lewat Supabase Dashboard tanpa `raw_user_meta_data.username` akan ditolak; buat akun lewat halaman **Daftar** atau isi metadata username terlebih dahulu.
- Konfigurasi produksi saat ini: konfirmasi email aktif, minimum password length 8, CAPTCHA Turnstile aktif di Supabase, dan rate limit default Supabase (sign-in 1800/jam per IP, email 30/jam). Leaked Password Protection belum aktif karena hanya tersedia di plan Pro; MFA TOTP tersedia di server tetapi fitur pendaftaran MFA di aplikasi belum dibuat.

## Struktur repository

```text
app/                 UI dashboard, autentikasi, transaksi
app/api/auth/login/  Route login username (service role di server)
app/api/telegram/    Route tautan Telegram dan webhook bot
app/api/cron/telegram-reminder/  Endpoint cron pengingat harian (CRON_SECRET)
app/profil/          Halaman Profil: username, limit bulanan, kategori transaksi, permintaan hapus akun
app/(informasi)/     Halaman Kebijakan Privasi, Syarat & Ketentuan, dan Pusat Bantuan
app/site-footer.tsx  Footer tautan informasi di seluruh halaman aplikasi
app/brand-mark.tsx   Mark logo Tunas Koin untuk header
app/icon.svg         Favicon Tunas Koin
app/apple-icon.png   App icon iOS 180x180
lib/                 Supabase client, tipe data, validasi profil, helper kategori, kondisi keuangan, generator dashboard analitik
lib/site-info.ts     Kontak resmi dan konfigurasi tautan informasi
public/analytics-dashboard-template.html  Template dashboard analitik (tanpa data nyata)
supabase/schema.sql  Skema tabel, constraints, index, RLS
docs/                Dokumentasi workflow dan testing
workflows/            Export n8n lama yang disanitasi (referensi)
vercel.json           Jadwal Vercel Cron untuk pengingat harian Telegram
```

Folder `workflows/` dan dokumentasi n8n lama dipertahankan sebagai referensi proyek sebelumnya. Aplikasi web ini tidak memerlukan Telegram atau n8n untuk pencatatan transaksi sehari-hari; Telegram hanya diperlukan untuk integrasi chat dan pengingat harian.

## Status verifikasi

Kode sumber sudah ditambahkan ke repository, tetapi belum dapat dianggap production-ready sebelum dependency install/build, konfigurasi Supabase, dan uji end-to-end dilakukan pada environment yang memiliki akses ke project Supabase. Untuk database yang sudah ada, jalankan ulang seluruh `supabase/schema.sql` di Supabase SQL Editor agar tabel saldo awal, `public.profiles`, `public.categories`, tabel pengingat Telegram, dan fungsi/RPC terkait tersedia. Lihat [panduan setup dan testing](docs/web-app-setup.md).
