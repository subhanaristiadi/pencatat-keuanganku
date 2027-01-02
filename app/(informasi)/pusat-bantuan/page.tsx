import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import {
  BarChart3,
  ChevronDown,
  LifeBuoy,
  Mail,
  ReceiptText,
  Send,
  ShieldCheck,
  Tags,
  UserRound,
  Wallet,
} from "lucide-react";
import { CONTACT_MAILTO, SITE_INFO } from "@/lib/site-info";

export const metadata: Metadata = {
  title: "Pusat Bantuan | Pencatat Keuanganku",
  description:
    "Jawaban atas pertanyaan umum tentang akun, transaksi, kategori transaksi, saldo, laporan, Dashboard Analitik, Telegram, dan privasi di Pencatat Keuanganku.",
};

const TOPICS = [
  { href: "#akun", label: "Akun dan login" },
  { href: "#transaksi", label: "Transaksi" },
  { href: "#kategori", label: "Kategori transaksi" },
  { href: "#saldo", label: "Saldo" },
  { href: "#laporan", label: "Laporan" },
  { href: "#telegram", label: "Telegram" },
  { href: "#privasi", label: "Privasi dan keamanan" },
];

function FaqItem({
  question,
  children,
}: {
  question: string;
  children: ReactNode;
}) {
  return (
    <details className="faq-item">
      <summary>
        <span>{question}</span>
        <ChevronDown size={18} className="faq-chevron" aria-hidden="true" />
      </summary>
      <div className="faq-answer">{children}</div>
    </details>
  );
}

export default function HelpCenterPage() {
  return (
    <article className="info-page">
      <header className="info-header">
        <p className="eyebrow">PUSAT BANTUAN</p>
        <h1>Ada yang bisa kami bantu?</h1>
        <p className="info-lead">
          Temukan jawaban atas pertanyaan umum tentang akun, transaksi,
          kategori transaksi, saldo, laporan, dan integrasi Telegram.
        </p>
        <p className="info-meta">
          Diperbarui:{" "}
          <time dateTime={SITE_INFO.updatedIso}>{SITE_INFO.updatedLabel}</time>
        </p>
      </header>

      <section className="help-contact" aria-labelledby="help-contact-title">
        <span className="help-contact-icon" aria-hidden="true">
          <LifeBuoy size={22} />
        </span>
        <div className="help-contact-body">
          <h2 id="help-contact-title">Butuh bantuan langsung?</h2>
          <p>
            Kirim pertanyaan atau kendala Anda ke kontak resmi. Sertakan alamat
            email akun dan langkah yang sudah dicoba agar kami lebih mudah
            membantu.
          </p>
          <a className="help-contact-link" href={CONTACT_MAILTO}>
            <Mail size={16} aria-hidden="true" />
            {SITE_INFO.contactEmail}
          </a>
          <p className="help-contact-warning">
            Jangan pernah mengirim kata sandi atau tautan reset kata sandi
            melalui email.
          </p>
        </div>
      </section>

      <nav className="info-toc" aria-label="Topik bantuan">
        {TOPICS.map((topic) => (
          <a key={topic.href} href={topic.href}>
            {topic.label}
          </a>
        ))}
      </nav>

      <div className="help-sections">
        <section
          className="help-section"
          id="akun"
          aria-labelledby="help-akun-title"
        >
          <div className="help-section-heading">
            <span className="help-section-icon" aria-hidden="true">
              <UserRound size={18} />
            </span>
            <h2 id="help-akun-title">Akun dan login</h2>
          </div>

          <FaqItem question="Bagaimana cara membuat akun?">
            <p>
              Buka halaman utama, pilih <strong>Daftar</strong>, lalu isi
              username, email, dan kata sandi minimal 8 karakter. Username harus
              4–20 karakter, diawali huruf, hanya berisi huruf, angka, dan garis
              bawah (_), diakhiri huruf atau angka, tidak memuat dua garis bawah
              berturut-turut, serta bukan nama cadangan. Setelah menekan{" "}
              <strong>Buat akun</strong>, cek inbox atau folder spam untuk email
              konfirmasi dan ikuti tautannya. Jika konfirmasi email tidak
              diaktifkan di server, Anda akan langsung masuk setelah mendaftar.
            </p>
          </FaqItem>

          <FaqItem question="Bagaimana cara masuk ke aplikasi?">
            <p>
              Di halaman masuk, isi kolom <strong>Email atau username</strong>{" "}
              dengan alamat email terdaftar atau username Anda (boleh diawali
              tanda @), lalu masukkan kata sandi dan pilih{" "}
              <strong>Masuk</strong>. Login dengan username tidak membedakan
              huruf besar dan kecil.
            </p>
            <p>
              Jika lupa kata sandi, gunakan tombol{" "}
              <strong>Lupa password?</strong>. Tautan reset dikirim ke email
              yang terdaftar, bukan ke username.
            </p>
          </FaqItem>

          <FaqItem question="Bagaimana cara mengubah username?">
            <p>
              Buka halaman <strong>Profil</strong> melalui tautan username di
              pojok kanan atas aplikasi. Masukkan username baru dan kata sandi
              saat ini, lalu tekan <strong>Simpan username</strong>. Perubahan
              username tidak memerlukan konfirmasi email.
            </p>
            <p>
              Username dapat diubah paling banyak satu kali setiap 7 hari. Jika
              baru diubah, formulir menampilkan tanggal kapan username dapat
              diubah lagi. Akun yang dibuat sebelum fitur username tersedia
              dapat mengatur username pertamanya melalui halaman yang sama.
            </p>
          </FaqItem>

          <FaqItem question="Email konfirmasi belum saya terima. Apa yang harus dilakukan?">
            <p>
              Pastikan alamat email yang dimasukkan sudah benar, lalu periksa
              folder spam, junk, atau promotions. Tunggu beberapa saat karena
              pengiriman email dapat tertunda. Jika email tetap tidak muncul,
              hubungi kontak resmi dengan menyertakan alamat email akun Anda.
            </p>
          </FaqItem>

          <FaqItem question="Bagaimana cara mengatur ulang kata sandi?">
            <p>
              Di halaman masuk, pilih <strong>Lupa password?</strong>, masukkan
              email, lalu pilih <strong>Kirim tautan reset</strong>. Buka tautan
              dari email tersebut, masukkan kata sandi baru minimal 8 karakter,
              lalu simpan. Setelah itu, masuk kembali menggunakan kata sandi
              baru.
            </p>
          </FaqItem>

          <FaqItem question="Bagaimana cara keluar dari akun?">
            <p>
              Tekan tombol ikon keluar di pojok kanan atas aplikasi. Data Anda
              tetap tersimpan dan dapat dibuka kembali setelah masuk dengan
              akun yang sama.
            </p>
          </FaqItem>
        </section>

        <section
          className="help-section"
          id="transaksi"
          aria-labelledby="help-transaksi-title"
        >
          <div className="help-section-heading">
            <span className="help-section-icon" aria-hidden="true">
              <ReceiptText size={18} />
            </span>
            <h2 id="help-transaksi-title">Transaksi</h2>
          </div>

          <FaqItem question="Bagaimana cara menambah transaksi?">
            <p>
              Pada panel <strong>Tambah transaksi</strong>, pilih{" "}
              <strong>Pemasukan</strong> atau <strong>Pengeluaran</strong>, lalu
              isi tanggal, jumlah, deskripsi, dan kategori. Tekan{" "}
              <strong>Simpan transaksi</strong>. Transaksi akan tampil di
              riwayat sesuai bulan pada tanggal transaksi.
            </p>
            <p>
              Pilihan kategori mengikuti tipe transaksi. Kategori default
              pengeluaran: Makanan, Transport, Belanja, Tagihan, dan Lainnya.
              Kategori default pemasukan: Gaji dan Lainnya. Anda dapat
              menambah, mengganti nama, atau menghapus kategori lewat tombol{" "}
              <strong>Kelola</strong> di samping label Kategori atau melalui
              halaman <strong>Profil</strong>. Lihat bagian{" "}
              <a href="#kategori">Kategori transaksi</a> untuk detailnya.
            </p>
          </FaqItem>

          <FaqItem question="Bisakah saya mengedit transaksi?">
            <p>
              Bisa. Pada <strong>Riwayat transaksi</strong>, tekan ikon pensil
              di transaksi yang ingin diubah. Anda dapat mengubah tipe
              pemasukan atau pengeluaran, tanggal, jumlah, deskripsi, dan
              kategori, lalu pilih <strong>Simpan perubahan</strong>.
            </p>
            <p>
              Setelah tipe diubah, ringkasan bulanan dan kartu{" "}
              <strong>Kondisi Keuangan</strong> dihitung ulang dari data
              terbaru. Daftar kategori menyesuaikan tipe yang dipilih. Jika
              kategori sebelumnya tidak tersedia untuk tipe baru, kategori
              pertama pada tipe tersebut digunakan.
            </p>
          </FaqItem>

          <FaqItem question="Bagaimana cara menghapus transaksi?">
            <p>
              Tekan ikon tempat sampah pada transaksi di riwayat, lalu setujui
              dialog konfirmasi. Transaksi yang dihapus tidak dapat
              dikembalikan, dan ringkasan bulanan akan dihitung ulang.
            </p>
          </FaqItem>

          <FaqItem question="Mengapa transaksi baru tidak muncul di riwayat?">
            <p>
              Periksa bulan yang dipilih di bagian atas dashboard. Transaksi
              hanya ditampilkan pada bulan sesuai tanggalnya. Periksa juga
              filter tipe transaksi, halaman riwayat, lalu tekan tombol muat
              ulang di panel riwayat.
            </p>
          </FaqItem>

          <FaqItem question="Apakah aplikasi terhubung ke rekening bank atau dompet digital?">
            <p>
              Tidak. Semua transaksi berasal dari data yang Anda masukkan
              secara manual atau melalui integrasi Telegram. Aplikasi tidak
              terhubung langsung ke rekening bank atau dompet digital.
            </p>
          </FaqItem>
        </section>

        <section
          className="help-section"
          id="kategori"
          aria-labelledby="help-kategori-title"
        >
          <div className="help-section-heading">
            <span className="help-section-icon" aria-hidden="true">
              <Tags size={18} />
            </span>
            <h2 id="help-kategori-title">Kategori transaksi</h2>
          </div>

          <FaqItem question="Bagaimana cara menambah, mengganti nama, atau menghapus kategori?">
            <p>
              Buka halaman <strong>Profil</strong> melalui tautan username di
              pojok kanan atas aplikasi. Di sana tersedia panel{" "}
              <strong>Kategori pengeluaran</strong> dan{" "}
              <strong>Kategori pemasukan</strong>. Anda juga dapat membuka panel
              yang sesuai dengan menekan tombol <strong>Kelola</strong> di
              samping label Kategori pada form tambah atau edit transaksi.
            </p>
            <p>
              Untuk menambah, isi kolom <strong>Tambah kategori baru</strong>{" "}
              lalu tekan <strong>Tambah</strong>. Untuk mengganti nama, tekan
              ikon pensil pada kategori, ubah namanya, lalu simpan. Untuk
              menghapus, tekan ikon tempat sampah.
            </p>
          </FaqItem>

          <FaqItem question="Apa saja aturan nama kategori?">
            <p>
              Nama kategori wajib diisi, maksimal 30 karakter, dan tidak boleh
              sama dengan kategori lain pada tipe yang sama tanpa membedakan
              huruf besar/kecil. Nama yang sama masih boleh digunakan pada tipe
              yang berbeda, misalnya <strong>Lainnya</strong> untuk pengeluaran
              dan pemasukan.
            </p>
            <p>
              Kategori default pengeluaran adalah Makanan, Transport, Belanja,
              Tagihan, dan Lainnya. Kategori default pemasukan adalah Gaji dan
              Lainnya. Kategori default dapat diubah atau dihapus seperti
              kategori lain.
            </p>
          </FaqItem>

          <FaqItem question="Apa yang terjadi pada transaksi lama jika kategori diganti nama?">
            <p>
              Semua transaksi milik Anda dengan tipe yang sama yang memakai nama
              kategori lama akan otomatis diperbarui ke nama baru. Transaksi
              pada tipe lain tidak terpengaruh. Perubahan ini disimpan sekaligus
              sehingga nama kategori dan transaksi terkait tetap konsisten.
            </p>
          </FaqItem>

          <FaqItem question="Apa yang terjadi jika kategori dihapus?">
            <p>
              Jika kategori tidak dipakai transaksi, aplikasi meminta
              konfirmasi lalu menghapusnya. Jika kategori masih dipakai,
              aplikasi menampilkan jumlah transaksi yang memakainya dan meminta
              Anda memilih kategori tujuan pada tipe yang sama. Transaksi
              tersebut dipindahkan ke kategori tujuan, lalu kategori lama
              dihapus. Transaksi tidak ikut terhapus.
            </p>
            <p>
              Minimal harus ada satu kategori untuk tiap tipe transaksi. Tombol
              hapus tidak dapat digunakan pada kategori terakhir; tambahkan
              kategori lain terlebih dahulu jika ingin menghapusnya.
            </p>
          </FaqItem>

          <FaqItem question="Mengapa kategori berubah saat tipe transaksi diganti?">
            <p>
              Pilihan kategori di form transaksi mengikuti tipe yang dipilih.
              Saat tipe transaksi diubah, kategori saat ini dipertahankan jika
              tersedia pada tipe baru. Jika tidak tersedia, kategori pertama
              pada tipe baru yang digunakan. Anda tetap dapat memilih kategori
              lain sebelum menyimpan perubahan.
            </p>
          </FaqItem>

          <FaqItem question="Apakah transaksi lama dengan kategori yang sudah diubah atau dihapus masih bisa diedit?">
            <p>
              Bisa. Jika transaksi masih memakai nama kategori lama yang tidak
              ada lagi di daftar Anda, nama tersebut tetap ditampilkan sebagai
              pilihan saat transaksi diedit sehingga Anda dapat
              mempertahankannya atau memilih kategori lain yang tersedia.
            </p>
          </FaqItem>

          <FaqItem question="Apakah bot Telegram memakai daftar kategori yang saya buat?">
            <p>
              Belum. Bot Telegram untuk pencatatan transaksi saat ini masih
              memakai daftar kategori tetap: Makanan, Transport, Belanja,
              Tagihan, Gaji, dan Lainnya. Transaksi dari bot tetap tampil di
              riwayat dan dapat diedit di aplikasi web. Nama kategori lama dari
              transaksi tersebut tetap tersedia sebagai pilihan saat diedit.
            </p>
          </FaqItem>
        </section>

        <section
          className="help-section"
          id="saldo"
          aria-labelledby="help-saldo-title"
        >
          <div className="help-section-heading">
            <span className="help-section-icon" aria-hidden="true">
              <Wallet size={18} />
            </span>
            <h2 id="help-saldo-title">Saldo bulanan</h2>
          </div>

          <FaqItem question="Bagaimana cara mengisi saldo awal?">
            <p>
              Secara default, saldo awal setiap bulan diambil otomatis dari
              saldo akhir bulan sebelumnya. Saldo akhir dihitung dari saldo awal
              ditambah pemasukan dikurangi pengeluaran bulan tersebut.
            </p>
            <p>
              Jika perlu, ketik nominal lain pada kolom{" "}
              <strong>Saldo awal</strong> lalu pilih{" "}
              <strong>Simpan saldo awal</strong>. Nilai tersebut menjadi
              pengecualian manual untuk bulan itu dan tidak mengubah bulan
              lain.
            </p>
          </FaqItem>

          <FaqItem question="Bagaimana cara kembali ke saldo awal otomatis?">
            <p>
              Pilih bulan yang masih memakai saldo awal manual, lalu tekan{" "}
              <strong>Pakai otomatis</strong>. Nilai manual bulan itu dihapus
              dan saldo awal dihitung kembali dari saldo akhir bulan
              sebelumnya.
            </p>
          </FaqItem>

          <FaqItem question="Bagaimana saldo akhir dihitung?">
            <p>
              Saldo akhir bulan yang dipilih dihitung dengan rumus{" "}
              <strong>
                saldo awal + total pemasukan - total pengeluaran
              </strong>
              . Ringkasan diperbarui dari transaksi yang tersimpan pada bulan
              tersebut.
            </p>
          </FaqItem>
        </section>

        <section
          className="help-section"
          id="laporan"
          aria-labelledby="help-laporan-title"
        >
          <div className="help-section-heading">
            <span className="help-section-icon" aria-hidden="true">
              <BarChart3 size={18} />
            </span>
            <h2 id="help-laporan-title">Laporan dan Dashboard Analitik</h2>
          </div>

          <FaqItem question="Bagaimana cara mengunduh laporan Excel?">
            <p>
              Pilih bulan di bagian atas dashboard, lalu tekan{" "}
              <strong>Laporan Bulanan</strong>. Aplikasi mengunduh berkas{" "}
              <code>laporan-keuangan-YYYY-MM.xlsx</code> yang berisi saldo awal,
              total pemasukan, total pengeluaran, saldo akhir, dan daftar
              transaksi bulan tersebut.
            </p>
          </FaqItem>

          <FaqItem question="Apa isi Dashboard Analitik?">
            <p>
              Dashboard Analitik membuat halaman HTML mandiri untuk bulan yang
              dipilih dengan tema yang sedang aktif. Isinya antara lain grafik
              arus kas harian, komposisi kategori, arus kas mingguan, distribusi
              ukuran transaksi, 10 pengeluaran terbesar, serta tabel transaksi
              dan ringkasan harian. Di halaman tersebut tersedia tombol untuk
              mencetak atau menyimpan sebagai PDF.
            </p>
          </FaqItem>

          <FaqItem question="Dashboard Analitik tidak terbuka di tab baru. Apa yang harus dilakukan?">
            <p>
              Biasanya browser memblokir pop-up. Izinkan pop-up untuk situs ini
              lalu coba lagi. Jika tab baru tetap tidak dapat dibuka, aplikasi
              akan mengunduh berkas{" "}
              <code>dashboard-analitik-YYYY-MM.html</code> yang dapat Anda buka
              langsung di browser.
            </p>
          </FaqItem>

          <FaqItem question="Apakah berkas laporan disimpan di server aplikasi?">
            <p>
              Tidak. Laporan Excel dan Dashboard Analitik dibuat di browser
              Anda, lalu diunduh atau dibuka sebagai berkas di perangkat Anda.
              Simpan dan lindungi berkas tersebut karena berisi data keuangan
              pribadi.
            </p>
          </FaqItem>

          <FaqItem question="Apa arti Kondisi Keuangan di dashboard?">
            <p>
              Kartu <strong>Kondisi Keuangan</strong> membandingkan total
              pengeluaran bulan yang dipilih dengan limit pengeluaran bulanan
              Anda: <strong>Aman</strong> jika pengeluaran di bawah 80% limit,{" "}
              <strong>Waspada</strong> jika sudah mencapai 80% sampai dengan
              100% limit, dan <strong>Tidak aman</strong> jika melebihi limit.
            </p>
            <p>
              Jika limit belum diatur, statusnya{" "}
              <strong>Belum diatur</strong>. Untuk bulan yang belum berjalan,
              statusnya <strong>Belum berjalan</strong>. Kondisi ini hanya acuan
              informatif, bukan nasihat keuangan.
            </p>
          </FaqItem>

          <FaqItem question="Bagaimana cara mengatur limit pengeluaran bulanan?">
            <p>
              Buka halaman <strong>Profil</strong>, isi{" "}
              <strong>Limit bulanan (Rp)</strong> dengan bilangan bulat lebih
              dari 0, lalu tekan <strong>Simpan limit</strong>. Limit berlaku
              untuk semua kategori pengeluaran dan dapat diubah atau dihapus
              kapan saja. Setelah dihapus, Kondisi Keuangan kembali berstatus{" "}
              <strong>Belum diatur</strong>.
            </p>
          </FaqItem>
        </section>

        <section
          className="help-section"
          id="telegram"
          aria-labelledby="help-telegram-title"
        >
          <div className="help-section-heading">
            <span className="help-section-icon" aria-hidden="true">
              <Send size={18} />
            </span>
            <h2 id="help-telegram-title">Integrasi Telegram</h2>
          </div>

          <FaqItem question="Bagaimana cara menghubungkan Telegram?">
            <p>
              Masuk ke aplikasi, temukan panel <strong>Telegram</strong> di
              bawah formulir tambah transaksi, lalu tekan{" "}
              <strong>Hubungkan Telegram</strong>. Buka tautan yang muncul dan
              tekan <strong>Start</strong> di Telegram. Kembali ke aplikasi dan
              status akan berubah menjadi <strong>Terhubung</strong>.
            </p>
            <p>
              Tautan hanya berlaku 10 menit, sekali pakai, dan terikat pada
              akun yang sedang masuk. Jika akun Telegram sudah terhubung ke akun
              aplikasi lain, putuskan koneksi dari akun tersebut terlebih
              dahulu.
            </p>
          </FaqItem>

          <FaqItem question="Bagaimana cara mencatat transaksi lewat Telegram?">
            <p>
              Setelah terhubung, kirim pesan seperti{" "}
              <code>belanja di alfamart 30rb</code> atau{" "}
              <code>gaji masuk 5jt</code>. Bot akan menentukan tipe dan kategori
              lalu menampilkan draf transaksi. Tekan <strong>Simpan</strong>{" "}
              untuk mencatat atau <strong>Batal</strong> untuk membatalkan.
            </p>
            <p>
              Draf yang belum dikonfirmasi kedaluwarsa setelah 15 menit. Anda
              dapat mengirim perintah <code>/bantuan</code> untuk melihat
              petunjuk atau <code>/batal</code> untuk membatalkan draf.
              Transaksi yang sudah tersimpan dapat diedit atau dihapus melalui
              riwayat di aplikasi.
            </p>
          </FaqItem>

          <FaqItem question="Apakah bot mengirim pengingat harian?">
            <p>
              Ya. Selama akun Telegram terhubung, bot mengirim satu pengingat
              setiap hari sekitar pukul 18.00 WITA. Jika belum ada transaksi
              bertanggal hari itu, bot mengajak Anda mencatat. Jika sudah ada,
              bot mengucapkan terima kasih dan menyebut jumlah transaksi hari
              itu. Pencatatan dari aplikasi web maupun Telegram sama-sama
              dihitung.
            </p>
            <p>
              Pengingat hanya dikirim sekali per hari. Pengingat berhenti
              otomatis setelah koneksi Telegram diputus.
            </p>
          </FaqItem>

          <FaqItem question="Tautan Telegram tidak valid atau sudah kedaluwarsa. Apa yang harus dilakukan?">
            <p>
              Kembali ke panel Telegram di aplikasi, lalu buat tautan baru
              dengan menekan <strong>Buat tautan baru</strong> atau{" "}
              <strong>Hubungkan Telegram</strong>. Selesaikan proses dengan
              menekan <strong>Start</strong> sebelum tautan kedaluwarsa.
            </p>
          </FaqItem>

          <FaqItem question="Bagaimana cara memutuskan koneksi Telegram?">
            <p>
              Di panel Telegram, tekan <strong>Putuskan koneksi</strong>. Bot
              tidak lagi mencatat transaksi atau mengirim pengingat harian ke
              chat tersebut, dan draf yang belum disimpan tidak dapat lagi
              diproses. Transaksi yang sudah tersimpan tetap ada di aplikasi.
            </p>
          </FaqItem>
        </section>

        <section
          className="help-section"
          id="privasi"
          aria-labelledby="help-privasi-title"
        >
          <div className="help-section-heading">
            <span className="help-section-icon" aria-hidden="true">
              <ShieldCheck size={18} />
            </span>
            <h2 id="help-privasi-title">Privasi dan keamanan</h2>
          </div>

          <FaqItem question="Siapa yang dapat melihat data keuangan saya?">
            <p>
              Data transaksi dan kategori transaksi Anda dibatasi per akun
              menggunakan autentikasi dan Row Level Security di Supabase.
              Jangan bagikan kata sandi atau tautan reset kepada siapa pun.
              Pengelola hanya mengakses data sebatas yang diperlukan untuk
              operasi, dukungan, dan keamanan layanan.
            </p>
            <p>
              Baca{" "}
              <Link href="/kebijakan-privasi">Kebijakan Privasi</Link> untuk
              penjelasan lengkap tentang data yang diproses.
            </p>
          </FaqItem>

          <FaqItem question="Bagaimana cara menghapus akun dan data saya?">
            <p>
              Buka halaman <strong>Profil</strong>, lalu tekan{" "}
              <strong>Request hapus akun</strong>. Aplikasi akan membuka draft
              email ke{" "}
              <a href={CONTACT_MAILTO}>{SITE_INFO.contactEmail}</a> dengan subjek{" "}
              <code>Permintaan Hapus Akun: username</code> (atau email terdaftar
              bila username belum diatur). Anda juga dapat menyalin alamat email
              atau membukanya di Gmail. Tombol ini tidak menghapus akun secara
              otomatis; permintaan diproses setelah verifikasi kepemilikan akun.
            </p>
            <p>
              Setelah terverifikasi, akun beserta data terkait seperti profil,
              kategori transaksi, transaksi, saldo bulanan, dan integrasi
              Telegram akan dihapus. Penghapusan bersifat permanen. Unduh
              laporan yang Anda perlukan terlebih dahulu. Untuk menghapus satu
              transaksi saja, gunakan ikon tempat sampah pada riwayat transaksi.
            </p>
          </FaqItem>
        </section>
      </div>
    </article>
  );
}
