# Setup dan pengujian aplikasi web

## 1. Supabase

1. Buat project Supabase.
2. Jalankan seluruh SQL pada `supabase/schema.sql` di SQL Editor.
3. Pastikan tabel `public.transactions`, `public.monthly_balances`, `public.profiles`, dan `public.categories` muncul di Table Editor dan RLS aktif.
4. Ambil Project URL dan publishable key dari pengaturan API project. Untuk project lama, anon key dapat digunakan.
5. Jangan pernah menggunakan `service_role` key pada aplikasi browser. Key ini hanya boleh dipakai di server (login username dan fitur Telegram).
6. Pada project yang sudah berjalan, jalankan ulang seluruh `supabase/schema.sql`. Skrip bersifat idempoten dan akan membuat `public.profiles` dan `public.categories`, mengisi profil serta kategori default untuk pengguna lama, melepas constraint daftar kategori tetap pada `public.transactions`, memasang trigger dan RPC baru (termasuk `get_effective_opening_balance` untuk saldo awal otomatis), serta memberi role `service_role` hak `SELECT` pada `public.profiles` untuk login username. Pastikan constraint `transactions_kategori_check` terlepas; bila nama constraint di project berbeda, drop manual sebelum menguji kategori kustom.

### Authentication

Pada Supabase Authentication, pilih metode Email sesuai kebutuhan. Jika **Confirm email** aktif, pendaftaran dapat memerlukan klik tautan konfirmasi sebelum sesi login tersedia.

### CAPTCHA Turnstile dan kebijakan kata sandi

Aplikasi memakai **Cloudflare Turnstile** (widget mode Managed) pada daftar akun, login email, login username, dan lupa password. Verifikasi token dilakukan sepenuhnya oleh **Supabase Auth**; aplikasi tidak memiliki route verifikasi Turnstile sendiri dan tidak membutuhkan `TURNSTILE_SECRET_KEY` di Vercel.

Konfigurasi yang diperlukan:

1. Buat widget Turnstile di dashboard Cloudflare, lalu salin **sitekey** dan **secret key**.
2. Isi `NEXT_PUBLIC_TURNSTILE_SITE_KEY` di `.env.local` dan environment Vercel dengan sitekey tersebut.
3. Di Supabase dashboard, buka **Settings → Authentication → Bot and Abuse Protection**, aktifkan **Enable CAPTCHA protection**, pilih provider **Turnstile**, lalu tempel secret key Cloudflare dan klik **Save**.
4. Set **Minimum password length** ke `8` di **Authentication → Providers → Email**.

Catatan:

- Token Turnstile hanya bisa dipakai sekali. Login username meneruskan token ke `signInWithPassword` (`options.captchaToken`) di server; jangan menambahkan verifikasi manual kedua di route.
- Aturan minimal 8 karakter berlaku untuk pendaftaran baru dan reset/ganti kata sandi. Pengguna lama dengan kata sandi 6–7 karakter tetap bisa login; form login sengaja tidak diberi `minLength`.
- Jika CAPTCHA dinonaktifkan di Supabase (misalnya untuk pengembangan lokal), `NEXT_PUBLIC_TURNSTILE_SITE_KEY` boleh dikosongkan dan widget tidak ditampilkan. Konfigurasi environment dan Supabase harus saling cocok: CAPTCHA aktif di Supabase tanpa sitekey di aplikasi akan membuat semua percobaan auth gagal.

Agar tautan konfirmasi mengarah kembali ke aplikasi dan bukan ke `localhost`, atur **Authentication → URL Configuration**:

- **Site URL**: `https://pencatat-keuanganku.vercel.app`
- **Redirect URLs**: `https://pencatat-keuanganku.vercel.app/**` dan `http://localhost:3000/**`

Pengiriman email auth memakai custom SMTP Brevo (Authentication → Emails → SMTP Settings). Template **Confirm sign up** sudah diterjemahkan ke bahasa Indonesia dengan label tautan "Konfirmasi email". Tautan konfirmasi mengarah ke `/?confirmed=1`; setelah sesi terbentuk, aplikasi menghapus parameter tersebut dan menampilkan pop-up "Terimakasih sudah konfirmasi email".

Aplikasi mengirim `emailRedirectTo` saat daftar dan `redirectTo` saat lupa password, memakai origin browser yang sedang dipakai. Jika URL tersebut tidak ada di daftar Redirect URLs, Supabase mengabaikannya dan memakai Site URL.

### Reset kata sandi dan URL redirect

Fitur **Lupa password** mengirim email reset melalui Supabase dan mengarahkan pengguna kembali ke aplikasi untuk memilih kata sandi baru. Konfigurasikan berikut pada **Authentication → URL Configuration** sebelum pengujian:

- **Site URL**: URL utama aplikasi. Untuk production saat ini: `https://pencatat-keuanganku.vercel.app`.
- **Redirect URLs**: tambahkan `https://pencatat-keuanganku.vercel.app/`.
- Untuk development lokal, tambahkan `http://localhost:3000/` pada **Redirect URLs**.

Pastikan provider Email aktif. Email memakai template **Reset Password** bawaan Supabase atau template kustom yang tetap menyertakan tautan konfirmasi/reset. Permintaan reset tidak memberi tahu pengguna apakah alamat email terdaftar, untuk mencegah enumerasi akun.

### Login dengan username atau email

Supabase Auth hanya menerima email saat login. Aplikasi menangani dua bentuk input:

- **Email**: dikirim langsung dari browser ke `supabase.auth.signInWithPassword` bersama token Turnstile (`options.captchaToken`).
- **Username** (boleh diawali `@`, tidak membedakan huruf besar/kecil): dikirim ke route server `POST /api/auth/login` bersama kata sandi dan token Turnstile. Route mencari `user_id` di `public.profiles` dengan service role, mengambil email lewat Admin API, lalu memverifikasi kata sandi di server lewat `signInWithPassword` dengan meneruskan token ke `options.captchaToken`. Supabase Auth yang memverifikasi CAPTCHA; route tidak memverifikasi token secara terpisah. Respons hanya berisi `access_token` dan `refresh_token`; email tidak dikirim balik ke browser. Setelah itu browser memanggil `supabase.auth.setSession`.

Pesan kredensial salah dibuat generik agar tidak membedakan username terdaftar dan tidak terdaftar. Jika `SUPABASE_SERVICE_ROLE_KEY` belum diatur, route mengembalikan status 503 dan login email tetap berjalan. Reset kata sandi tetap memakai email.

### Profil, username, limit bulanan, dan kategori

`supabase/schema.sql` menambahkan:

- Tabel `public.profiles` dengan RLS select/update untuk pemilik profil. Role `authenticated` hanya diberi hak `UPDATE` pada kolom `username` dan `monthly_limit`; `username_changed_at` diisi trigger.
- Trigger `on_auth_user_created_profile` pada `auth.users` yang membaca `raw_user_meta_data ->> 'username'`, menolak pendaftaran tanpa username (`username_required`), serta membuat baris profil dan kategori default pengeluaran (`Makanan`, `Transport`, `Belanja`, `Tagihan`, `Lainnya`) dan pemasukan (`Gaji`, `Lainnya`).
- Trigger `profiles_before_update` yang menormalkan username, menegakkan aturan format/nama cadangan lewat check constraint, serta menolak perubahan username bila perubahan terakhir belum lewat 7 hari (`username_cooldown`).
- RPC `is_username_available(p_username text)` yang dapat dipanggil `anon` dan `authenticated` untuk cek ketersediaan username tanpa membuka isi tabel profil.
- Backfill profil untuk pengguna lama dengan `username = NULL`. Pengguna tersebut dapat mengatur username dari halaman `/profil`.
- Tabel `public.categories` dengan RLS select untuk pemilik kategori. Nama unik per pengguna per tipe tanpa membedakan huruf besar/kecil; `system_key` disiapkan untuk pemetaan integrasi berikutnya.
- RPC `create_category`, `rename_category`, dan `delete_category` untuk mengelola kategori. Rename memperbarui transaksi pengguna dengan tipe yang sama; delete memindahkan transaksi ke kategori tujuan pada tipe yang sama dan menolak penghapusan kategori terakhir.
- Backfill kategori default untuk pengguna lama yang belum memiliki kategori pada tiap tipe. Kategori default tidak ditambahkan kembali setelah diubah atau dihapus.
- Integrasi Telegram masih memakai daftar kategori tetap; transaksi lama dengan nama kategori yang sudah diubah/dihapus tetap tampil dan dapat diedit karena nilai kategori lama ikut ditampilkan pada pilihan edit.

Catatan operasional:

- Aplikasi mengirim username saat mendaftar melalui `supabase.auth.signUp({ options: { data: { username } } })`. Akun yang dibuat langsung dari Supabase Dashboard tanpa metadata `username` akan ditolak oleh trigger. Buat akun lewat halaman **Daftar**, atau isi `raw_user_meta_data.username` bila memang perlu membuat lewat Dashboard.
- Verifikasi kata sandi saat ganti username dilakukan di UI (`signInWithPassword`). Database menegakkan format, keunikan, dan jeda 7 hari, tetapi tidak memeriksa ulang kata sandi pada `UPDATE public.profiles`. Pemilik sesi valid secara teknis masih dapat memanggil API Supabase langsung tanpa kata sandi. Untuk penegakan di server, diperlukan Edge Function.
- Permintaan hapus akun dari `/profil` hanya membuka draft email ke `SITE_INFO.contactEmail` dengan subjek `Permintaan Hapus Akun: username` (fallback email). Akun tidak terhapus otomatis; verifikasi lalu hapus pengguna di Supabase Auth. Data profil, kategori transaksi, transaksi, saldo, dan Telegram akan ikut terhapus karena referensi `on delete cascade`.

## 2. Environment lokal

Buat file `.env.local` berdasarkan `.env.example`:

```env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_ID.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_SUPABASE_PUBLISHABLE_OR_ANON_KEY
SUPABASE_SERVICE_ROLE_KEY=YOUR_SUPABASE_SERVICE_ROLE_KEY
CRON_SECRET=YOUR_RANDOM_CRON_SECRET
NEXT_PUBLIC_TURNSTILE_SITE_KEY=YOUR_TURNSTILE_SITE_KEY
```

`SUPABASE_SERVICE_ROLE_KEY` hanya untuk server (login username dan Telegram). `CRON_SECRET` melindungi endpoint cron pengingat harian. Jangan memberi awalan `NEXT_PUBLIC_` pada keduanya. Variabel Telegram (`TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET`, `TELEGRAM_BOT_USERNAME`) diperlukan untuk fitur Telegram. `NEXT_PUBLIC_TURNSTILE_SITE_KEY` berisi sitekey publik Cloudflare Turnstile; secret key Turnstile diatur di Supabase CAPTCHA protection, bukan di sini.

Kemudian:

```bash
npm install
npm run dev
```

Buka `http://localhost:3000`. Jika variabel environment diubah ketika server berjalan, restart server.

## 3. Checklist pengujian

Lakukan menggunakan dua akun uji yang berbeda. Jangan memakai data keuangan sensitif untuk pengujian awal.

- [ ] Halaman menampilkan panduan setup jika environment Supabase belum diisi.
- [ ] Pengguna dapat mendaftar dengan username dan masuk menggunakan email.
- [ ] Login menggunakan username berhasil (baik persis maupun beda huruf besar/kecil, dan dengan awalan `@`).
- [ ] Login menggunakan email tetap berhasil.
- [ ] Login dengan username tidak dikenal atau kata sandi salah menampilkan pesan generik dan tidak membocorkan email akun.
- [ ] Login username dengan akun yang emailnya belum dikonfirmasi menampilkan pesan konfirmasi email.
- [ ] Jika `SUPABASE_SERVICE_ROLE_KEY` belum tersedia, login username menampilkan pesan belum dikonfigurasi dan login email tetap berhasil.
- [ ] Respons `POST /api/auth/login` tidak memuat alamat email.
- [ ] Widget Turnstile tampil dan token terkirim saat daftar, login email, login username, dan lupa password; jika CAPTCHA aktif di Supabase tanpa token, permintaan ditolak.
- [ ] Form daftar dan reset password menolak kata sandi kurang dari 8 karakter; login dengan akun lama yang kata sandinya 6–7 karakter tetap berhasil.
- [ ] Pendaftaran menolak username kosong, kurang dari 4 atau lebih dari 20 karakter, karakter selain huruf/angka/`_`, awalan bukan huruf, akhiran `_`, `__`, dan nama cadangan seperti `admin`.
- [ ] Username yang sudah dipakai (termasuk beda huruf besar/kecil) ditolak dengan pesan yang jelas, baik saat mendaftar maupun saat cek lewat RPC.
- [ ] Pendaftaran lewat API tanpa metadata `username` ditolak trigger database.
- [ ] Setelah mendaftar, baris `public.profiles` otomatis dibuat dan header menampilkan `@username`.
- [ ] Pesan konfirmasi email ditampilkan jika Supabase belum langsung membuat sesi.
- [ ] Pengguna lama tanpa username melihat status "Belum diatur" di `/profil` dan dapat mengatur username dengan memasukkan kata sandi saat ini (tanpa terkena jeda 7 hari).
- [ ] Membuka `/profil` tanpa sesi login diarahkan kembali ke halaman utama.
- [ ] Ganti username dengan kata sandi benar berhasil; kata sandi salah menampilkan "Kata sandi salah." dan username tidak berubah.
- [ ] Setelah username berhasil diubah, formulir terkunci dan menampilkan tanggal kapan username dapat diubah lagi (7 hari).
- [ ] Percobaan `UPDATE` username langsung ke Supabase dalam masa 7 hari ditolak trigger (`username_cooldown`).
- [ ] Percobaan mengubah `username_changed_at` atau `user_id` langsung dari browser ditolak hak akses database.
- [ ] Pengguna tidak dapat membaca atau mengubah profil pengguna lain melalui API Supabase.
- [ ] Limit pengeluaran bulanan dapat disimpan, diubah, dan dihapus; nilai tersimpan setelah refresh/login ulang.
- [ ] Dashboard menampilkan kartu **Kondisi Keuangan** dengan status yang benar: Belum diatur (limit kosong), Belum berjalan (bulan depan), Aman (di bawah 80%), Waspada (80%–100%, termasuk tepat 80% dan 100%), Tidak aman (di atas 100%).
- [ ] Mengubah bulan di dashboard memperbarui Kondisi Keuangan sesuai pengeluaran bulan tersebut.
- [ ] Halaman `/profil` menampilkan panel **Kategori pengeluaran** dan **Kategori pemasukan** dengan kategori default masing-masing.
- [ ] Kategori baru dapat ditambahkan dan langsung muncul pada pilihan form transaksi sesuai tipe; nama kosong, lebih dari 30 karakter, atau duplikat (tanpa membedakan huruf besar/kecil) ditolak.
- [ ] Mengganti nama kategori memperbarui nama pada seluruh transaksi pengguna dengan tipe yang sama setelah refresh.
- [ ] Menghapus kategori yang masih dipakai meminta kategori tujuan, memindahkan transaksi ke kategori tujuan, lalu menghapus kategori; kategori terakhir pada suatu tipe tidak dapat dihapus.
- [ ] Tombol **Kelola** di samping label Kategori pada form tambah dan edit membuka `/profil#kategori-pengeluaran` atau `/profil#kategori-pemasukan` sesuai tipe aktif dan menggulir ke panel yang sesuai.
- [ ] Transaksi lama dengan nama kategori yang sudah diubah atau dihapus tetap tampil di riwayat dan pilihan kategorinya tetap tersedia saat diedit.
- [ ] Transaksi Telegram yang memakai nama kategori lama tetap tampil dan dapat diedit di web.
- [ ] Tombol **Request hapus akun** membuka draft email ke `subhanaris.rachman@gmail.com` dengan subjek `Permintaan Hapus Akun: username` (atau email bila username belum diatur), dan UI menyatakan akun tidak terhapus otomatis.
- [ ] Tautan **Buka di Gmail**, tombol **Salin alamat email**, dan petunjuk pengiriman manual berfungsi.
- [ ] Header menampilkan logo Tunas Koin dan wordmark "Pencatat Keuanganku" di desktop dan ponsel.
- [ ] Tab browser menampilkan favicon Tunas Koin dari `/icon.svg`.
- [ ] Ketika kredensial login salah, pesan menyarankan pengguna memilih tombol **Lupa password?**.
- [ ] Tombol **Lupa password?** menerima alamat email dan menampilkan pesan sukses yang netral.
- [ ] Email reset diterima oleh akun uji dan tautannya mengarah kembali ke domain aplikasi yang dikonfigurasi.
- [ ] Setelah membuka tautan reset, pengguna dapat menyimpan kata sandi baru dan masuk menggunakan kata sandi tersebut.
- [ ] Tautan reset tidak dapat digunakan kembali setelah kata sandi berhasil diubah.
- [ ] Pengeluaran dapat disimpan dengan tanggal, jumlah, deskripsi, dan kategori yang valid.
- [ ] Pemasukan dapat disimpan.
- [ ] Jumlah nol atau negatif ditolak oleh UI dan database.
- [ ] Tipe di luar `pemasukan`/`pengeluaran` ditolak oleh database constraint; kolom kategori menerima nama kategori kustom pengguna.
- [ ] Ringkasan bulanan menjumlahkan pemasukan dan pengeluaran dengan benar, termasuk saat jumlah transaksi lebih dari 500.
- [ ] RPC `get_monthly_transaction_summary` berhasil dipanggil oleh akun authenticated dan tidak mengembalikan transaksi akun lain.
- [ ] Mengubah bulan memperbarui ringkasan, riwayat, dan saldo awal bulan tersebut.
- [ ] Bulan tanpa baris `monthly_balances` memakai saldo akhir bulan sebelumnya (saldo awal bulan sebelumnya + pemasukan - pengeluaran), termasuk bulan tanpa transaksi.
- [ ] Saldo awal dapat diisi manual dan disimpan sebagai override, lalu tetap tersedia setelah refresh/login ulang.
- [ ] Tombol **Pakai otomatis** menghapus override manual bulan aktif dan memakai kembali saldo akhir bulan sebelumnya.
- [ ] Menambah, mengedit, atau menghapus transaksi bulan sebelumnya memperbarui saldo awal bulan berikutnya yang masih otomatis (belum punya override manual).
- [ ] Saldo akhir sama dengan saldo awal + total pemasukan - total pengeluaran.
- [ ] Bulan pertama tanpa saldo awal tersimpan dan tanpa transaksi sebelumnya menggunakan saldo awal Rp0.
- [ ] Saldo awal dan saldo akhir tercantum pada ekspor Excel (`.xlsx`).
- [ ] Tombol **Dashboard Analitik** tampil di samping **Laporan Bulanan** dan membuka tab baru untuk bulan yang sedang dipilih.
- [ ] Dashboard menampilkan KPI, grafik arus kas harian, komposisi kategori pemasukan/pengeluaran, arus kas mingguan, distribusi ukuran transaksi, 10 pengeluaran terbesar, tabel transaksi (pencarian/filter), dan ringkasan harian.
- [ ] Total pemasukan, pengeluaran, dan saldo akhir dashboard sama dengan ringkasan bulanan serta ekspor Excel.
- [ ] Bulan tanpa transaksi, bulan tanpa pemasukan, dan bulan dengan saldo negatif tetap dapat dibuatkan dashboard tanpa error.
- [ ] Tema dashboard mengikuti tema aplikasi yang aktif saat tombol diklik.
- [ ] Tombol **Cetak / PDF** membuka dialog cetak browser; filter dan tab lampiran bekerja.
- [ ] Jika tab baru diblokir browser, dashboard tetap diunduh sebagai file HTML dan pesan tampil.
- [ ] Filter pemasukan/pengeluaran bekerja.
- [ ] Pengguna dapat mengedit tipe (pemasukan/pengeluaran), tanggal, jumlah, deskripsi, dan kategori transaksinya sendiri.
- [ ] Setelah tipe transaksi diubah, ringkasan bulanan, kartu Kondisi Keuangan, dan filter riwayat mencerminkan tipe yang baru.
- [ ] Simpan edit menjalankan `UPDATE` ke `public.transactions` dengan filter `id` transaksi dan `user_id` pengguna aktif.
- [ ] Setelah edit berhasil, riwayat dan ringkasan bulanan dimuat ulang dari Supabase.
- [ ] Setelah browser di-refresh atau pengguna login ulang, nilai transaksi hasil edit tetap tersimpan.
- [ ] Jika tanggal transaksi dipindahkan ke bulan lain, transaksi tidak lagi muncul pada daftar bulan asal dan muncul pada daftar bulan tujuan.
- [ ] Akun A tidak dapat mengedit transaksi milik akun B melalui API Supabase.
- [ ] Pengguna dapat menghapus transaksinya sendiri setelah konfirmasi.
- [ ] Akun A tidak dapat membaca, mengubah, atau menghapus data akun B melalui API Supabase.
- [ ] Setelah logout lalu login kembali, data akun yang benar dimuat.
- [ ] Aplikasi tetap usable pada ukuran layar ponsel.
- [ ] `GET /api/cron/telegram-reminder` tanpa `Authorization: Bearer <CRON_SECRET>` yang benar ditolak dengan `401`.
- [ ] Pemanggilan endpoint pengingat mengirim satu pesan ke tiap akun yang terhubung ke Telegram: ajakan mencatat bila belum ada transaksi bertanggal hari itu (WITA), atau ucapan terima kasih beserta jumlah transaksi bila sudah ada.
- [ ] Pemanggilan kedua pada tanggal WITA yang sama tidak mengirim pesan lagi ke akun yang sudah berstatus `sent`.
- [ ] Akun yang memutus koneksi Telegram tidak menerima pengingat.
- [ ] `npm run build` berhasil sebelum deployment.

## 4. Deployment Vercel

1. Import repository GitHub ke Vercel.
2. Tambahkan environment variables yang sama pada project Vercel, termasuk `SUPABASE_SERVICE_ROLE_KEY` dan `CRON_SECRET` untuk environment yang digunakan (hanya server, tanpa awalan `NEXT_PUBLIC_`), serta `NEXT_PUBLIC_TURNSTILE_SITE_KEY`. `vercel.json` mendaftarkan cron `GET /api/cron/telegram-reminder` pada `0 10 * * *` UTC (18.00 WITA). Pastikan Turnstile sudah aktif di Supabase **Settings → Authentication → Bot and Abuse Protection** dengan secret key Cloudflare.
3. Deploy dan periksa build log.
4. Atur **Site URL** dan **Redirect URLs** di Supabase untuk domain Vercel yang digunakan, termasuk URL yang dipakai oleh fitur reset kata sandi.
5. Jalankan checklist pengujian pada domain deployment, bukan hanya di localhost.

## Catatan implementasi

- Riwayat menampilkan maksimal 500 transaksi terbaru untuk bulan yang dipilih. Total pemasukan, pengeluaran, dan jumlah transaksi dihitung melalui RPC `get_monthly_transaction_summary(date)` di PostgreSQL, sehingga total bulanan tidak dibatasi jumlah baris yang ditampilkan. Fungsi memakai `SECURITY INVOKER` dan tetap mengikuti RLS. Jalankan ulang seluruh `supabase/schema.sql` pada project yang sudah memiliki skema lama agar fungsi RPC tersedia.
- Tabel `monthly_balances` menyimpan override `opening_balance` manual per `user_id` dan bulan (tanggal hari pertama bulan). Terapkan perubahan `supabase/schema.sql` pada project Supabase yang sudah ada sebelum menguji fitur saldo.
- Saldo awal efektif dihitung RPC `get_effective_opening_balance(date)` (`SECURITY INVOKER`, mengikuti RLS). Jika bulan yang dipilih punya baris `monthly_balances`, nilai itu yang dipakai sebagai override manual. Jika belum ada, saldo awal dihitung dari baris `monthly_balances` terakhir sebelum bulan itu (atau 0 bila belum ada) ditambah seluruh pemasukan dikurangi pengeluaran sejak bulan acuan sampai akhir bulan sebelumnya. Dengan begitu bulan tanpa transaksi tetap membawa saldo, dan perubahan transaksi bulan sebelumnya ikut memperbarui bulan berikutnya yang masih otomatis. Baris lama yang sudah tersimpan, termasuk bernilai 0, tetap dianggap override manual dan tidak dihapus oleh perubahan skema.
- Saldo akhir dihitung di aplikasi dari saldo awal + total pemasukan - total pengeluaran; tidak disimpan sebagai angka terpisah. Tombol **Pakai otomatis** menghapus baris `monthly_balances` bulan aktif lalu memuat kembali saldo awal efektif dari RPC.
- Dashboard analitik dibuat sepenuhnya di browser: transaksi bulan aktif diambil dengan query berpaginasi yang sama seperti ekspor Excel (tetap terikat RLS), lalu dihitung oleh `lib/analytics-dashboard.ts` dan disuntikkan ke `public/analytics-dashboard-template.html`. Tidak ada route API, perubahan skema, atau layanan tambahan. Template publik tidak menyimpan data nyata; data hanya ada di salinan HTML yang dibuka di tab baru.
- Tanggal ditampilkan menggunakan tanggal kalender dari database; aplikasi belum memiliki dukungan multi-currency.
- Input jumlah saat ini berupa bilangan bulat rupiah di UI, walaupun kolom database mendukung dua angka desimal.
- Login username memakai `app/api/auth/login/route.ts` dengan `getSupabaseAdmin()` (`lib/supabase-admin.ts`). `lib/login-identifier.ts` menentukan input sebagai email atau username. Route memerlukan `SUPABASE_SERVICE_ROLE_KEY` dan hak `SELECT` role `service_role` pada `public.profiles`. Email tidak pernah dikembalikan ke browser; hanya token sesi. Rate limit mengikuti Supabase Auth. Route wajib meneruskan `captchaToken` ke `signInWithPassword({ email, password, options: captchaToken ? { captchaToken } : undefined })`; jika CAPTCHA aktif di Supabase dan token tidak diteruskan, Supabase membalas `captcha_failed` dan login username gagal.
- CAPTCHA Turnstile diatur di `lib/turnstile.tsx` (`TurnstileBox`) dan dipasang di `app/page.tsx`. Token dikirim ke Supabase untuk daftar, login email, login username, dan lupa password. Verifikasi manual di server sudah dihapus (tidak ada `lib/turnstile-server.ts`); token Turnstile sekali pakai sehingga verifikasi ganda akan menggagalkan login.
- Header keamanan dan CSP diatur di `next.config.ts`. Mode development menambahkan `unsafe-eval` dan koneksi WebSocket untuk React refresh; production tidak. Domain yang diizinkan: `challenges.cloudflare.com` (Turnstile), `*.supabase.co`, serta Google Fonts.
- **Kondisi Keuangan** dihitung di `lib/financial-condition.ts` dari total pengeluaran bulan yang dipilih (RPC `get_monthly_transaction_summary`) dan `profiles.monthly_limit`. Ambang memakai perbandingan integer sen: Aman bila `pengeluaran × 5 < limit × 4` (di bawah 80%), Waspada bila `80% ≤ pengeluaran ≤ 100%`, Tidak aman bila di atas 100%. Limit hanya satu nilai aktif, sehingga melihat bulan lama membandingkan pengeluaran bulan itu dengan limit saat ini.
- Username disimpan huruf kecil di `profiles.username` dengan indeks unik parsial; aturan validasi ada di `lib/profile.ts` dan dicerminkan di fungsi SQL `public.is_valid_username(text)`. Jangan mengubah salah satunya tanpa menyelaraskan yang lain.
- Jeda ganti username 7 hari dihitung di trigger database (`USERNAME_CHANGE_COOLDOWN_DAYS` di UI). UI memakai `profiles.username_changed_at` untuk menampilkan sisa masa tunggu.
- Permintaan hapus akun tidak memiliki route API; `lib/account-deletion.ts` menyusun tautan `mailto:` dan Gmail compose. Penghapusan akun tetap manual oleh pengelola.
- Belum ada ekspor CSV, pencarian deskripsi, atau pengaturan anggaran per kategori/riwayat limit per bulan.
- Form edit transaksi mengubah `tipe`, `tanggal`, `jumlah`, `deskripsi`, dan `kategori`; field `id`, `user_id`, dan `created_at` tidak diubah. Pilihan kategori mengikuti tipe transaksi dari `public.categories`; bila kategori saat ini tidak tersedia pada tipe baru, kategori pertama tipe tersebut yang dipakai (sama seperti form tambah transaksi).
- Update transaksi dilakukan dari browser menggunakan Supabase client yang memakai sesi pengguna. Keberhasilan update bergantung pada autentikasi, privilege tabel, dan RLS `UPDATE` yang benar pada project Supabase aktif.
- Verifikasi pengguna bahwa sinkronisasi hasil edit sudah berjalan baik di Supabase; checklist tetap perlu dijalankan kembali setelah perubahan kode atau konfigurasi.
- Source sudah ditambahkan ke repository, tetapi build dan uji integrasi perlu dijalankan setelah clone pada environment yang memiliki Node.js dan project Supabase.
- Logo Tunas Koin berada di `app/brand-mark.tsx` (mark header) serta `app/icon.svg` dan `app/apple-icon.png` (favicon/app icon). Mark memakai `currentColor` sehingga mengikuti warna teks `.brand-mark`; latarnya mengikuti variabel `--button-bg` (`#176b55` pada mode terang, `#21795e` pada mode gelap).
