import type { Metadata } from "next";
import Link from "next/link";
import { CONTACT_MAILTO, SITE_INFO } from "@/lib/site-info";

export const metadata: Metadata = {
  title: "Kebijakan Privasi | Pencatat Keuanganku",
  description:
    "Penjelasan tentang data yang diproses Pencatat Keuanganku, tujuan pemrosesan, pihak yang terlibat, dan hak pengguna atas data pribadi.",
};

const TOC = [
  { href: "#pengelola", label: "Pengelola dan kontak" },
  { href: "#data", label: "Data yang diproses" },
  { href: "#tujuan", label: "Tujuan pemrosesan" },
  { href: "#pihak-lain", label: "Pihak lain yang terlibat" },
  { href: "#penyimpanan", label: "Penyimpanan dan penghapusan" },
  { href: "#keamanan", label: "Keamanan" },
  { href: "#hak", label: "Hak Anda" },
  { href: "#perubahan", label: "Perubahan kebijakan" },
];

export default function PrivacyPolicyPage() {
  return (
    <article className="info-page">
      <header className="info-header">
        <p className="eyebrow">PERLINDUNGAN DATA</p>
        <h1>Kebijakan Privasi</h1>
        <p className="info-lead">
          Penjelasan tentang data yang diproses saat Anda menggunakan Pencatat
          Keuanganku, alasan pemrosesannya, dan hak Anda atas data tersebut.
        </p>
        <p className="info-meta">
          Terakhir diperbarui:{" "}
          <time dateTime={SITE_INFO.updatedIso}>{SITE_INFO.updatedLabel}</time>
        </p>
      </header>

      <nav className="info-toc" aria-label="Daftar isi kebijakan privasi">
        {TOC.map((item) => (
          <a key={item.href} href={item.href}>
            {item.label}
          </a>
        ))}
      </nav>

      <div className="info-card legal-content">
        <p className="legal-intro">
          Kebijakan ini berlaku untuk layanan Pencatat Keuanganku. Kami
          menjelaskan pemrosesan data secara terbuka dan menggunakan data
          pribadi hanya untuk menjalankan, mengamankan, dan memberikan
          dukungan layanan sesuai penjelasan di bawah ini.
        </p>

        <section className="legal-section" id="pengelola">
          <h2>1. Pengelola dan kontak</h2>
          <p>
            Layanan Pencatat Keuanganku dikelola oleh{" "}
            <strong>{SITE_INFO.operator}</strong>. Untuk pertanyaan tentang
            kebijakan ini, permintaan terkait data pribadi, atau keluhan,
            hubungi:
          </p>
          <ul>
            <li>
              Email:{" "}
              <a href={CONTACT_MAILTO}>{SITE_INFO.contactEmail}</a>
            </li>
          </ul>
          <p>
            Kami dapat meminta informasi tambahan yang wajar untuk memastikan
            bahwa permintaan berasal dari pemilik akun sebelum memprosesnya.
          </p>
        </section>

        <section className="legal-section" id="data">
          <h2>2. Data yang diproses</h2>
          <ul>
            <li>
              <strong>Data akun.</strong> Alamat email, pengenal akun, dan data
              autentikasi yang diproses oleh Supabase Auth. Aplikasi tidak
              menyimpan kata sandi Anda dalam bentuk teks biasa.
            </li>
            <li>
              <strong>Data profil.</strong> Username, limit pengeluaran bulanan
              bila Anda mengaturnya, serta waktu terakhir username diubah.
              Username wajib diisi saat mendaftar; akun lama dapat mengaturnya
              melalui halaman Profil. Username dapat dipakai untuk masuk ke
              aplikasi; alamat email akun tidak dikirim ke browser saat login
              dengan username.
            </li>
            <li>
              <strong>Data kategori transaksi.</strong> Nama kategori
              pengeluaran dan pemasukan yang Anda buat atau ubah, tipe
              kategori, dan urutan tampilannya. Kategori default dibuat
              otomatis saat pendaftaran atau saat fitur kategori pertama kali
              tersedia untuk akun lama.
            </li>
            <li>
              <strong>Data transaksi.</strong> Tanggal, tipe pemasukan atau
              pengeluaran, jumlah, deskripsi, kategori yang dipilih, dan waktu
              transaksi dibuat.
            </li>
            <li>
              <strong>Data saldo bulanan.</strong> Bulan yang dipilih, saldo
              awal, serta waktu data saldo dibuat atau diperbarui.
            </li>
            <li>
              <strong>Data Telegram (opsional).</strong> Jika Anda menghubungkan
              Telegram, kami memproses ID chat, nama pengguna, nama depan,
              waktu koneksi, serta draf transaksi, status, dan waktu
              kedaluwarsanya. Kami juga menyimpan catatan teknis pembaruan
              Telegram untuk mencegah pemrosesan ganda. Selama terhubung, bot
              mengirim pengingat harian; kami menyimpan tanggal, jenis pesan,
              jumlah transaksi hari itu, status pengiriman, waktu kirim, dan
              kode kesalahan teknis bila pengiriman gagal. Catatan pengiriman
              disimpan hingga 90 hari. Setelah koneksi diputus, bot tidak lagi
              memproses pesan baru atau mengirim pengingat ke chat tersebut.
            </li>
            <li>
              <strong>Data teknis.</strong> Alamat IP, informasi perangkat atau
              browser, dan catatan akses dapat diproses oleh penyedia hosting
              dan backend untuk menjalankan layanan serta menjaga keamanannya.
            </li>
            <li>
              <strong>Penyimpanan lokal browser.</strong> Token sesi login dan
              preferensi tema disimpan di penyimpanan lokal browser. Kami tidak
              menggunakan cookie iklan atau alat analitik pihak ketiga.
            </li>
          </ul>
          <p>
            Kolom deskripsi transaksi dapat memuat informasi apa pun yang Anda
            ketik. Masukkan hanya informasi yang relevan dan hindari data
            pribadi yang tidak diperlukan.
          </p>
        </section>

        <section className="legal-section" id="tujuan">
          <h2>3. Tujuan dan dasar pemrosesan</h2>
          <ul>
            <li>
              <strong>Menyediakan layanan.</strong> Membuat dan mengelola akun,
              memverifikasi email, mengatur ulang kata sandi, serta menyimpan
              dan menampilkan catatan keuangan Anda. Pemrosesan ini diperlukan
              untuk menjalankan layanan yang Anda gunakan.
            </li>
            <li>
              <strong>Mengelola kategori transaksi.</strong> Menyimpan daftar
              kategori pengeluaran dan pemasukan milik Anda, menerapkan
              perubahan nama kategori pada transaksi terkait dengan tipe yang
              sama, dan memindahkan transaksi ke kategori tujuan saat sebuah
              kategori dihapus.
            </li>
            <li>
              <strong>Menghitung ringkasan dan laporan.</strong> Menyusun
              ringkasan bulanan, laporan Excel, dan Dashboard Analitik
              berdasarkan data yang Anda masukkan, termasuk pengelompokan
              transaksi per kategori.
            </li>
            <li>
              <strong>Profil dan Kondisi Keuangan.</strong> Menampilkan identitas
              username di aplikasi serta menghitung status Kondisi Keuangan dari
              total pengeluaran bulan terpilih terhadap limit pengeluaran
              bulanan yang Anda atur. Status ini bersifat informatif dan bukan
              nasihat keuangan.
            </li>
            <li>
              <strong>Integrasi Telegram (opsional).</strong> Mencatat transaksi
              dari chat Telegram yang Anda hubungkan dan mengirim pengingat
              harian sekitar pukul 18.00 WITA. Isi pengingat menyesuaikan ada
              atau tidaknya transaksi bertanggal hari itu. Pemrosesan ini
              berdasarkan persetujuan Anda saat mengaktifkan integrasi dan
              dapat dihentikan dengan memutus koneksi.
            </li>
            <li>
              <strong>Keamanan dan keandalan.</strong> Mencegah akses tidak
              sah, penyalahgunaan, dan gangguan layanan, serta memelihara
              catatan teknis yang diperlukan.
            </li>
            <li>
              <strong>Dukungan dan kewajiban hukum.</strong> Menanggapi
              pertanyaan, permintaan hak atas data, atau memenuhi kewajiban
              yang berlaku berdasarkan hukum.
            </li>
          </ul>
          <p>
            Kami tidak menjual atau menyewakan data pribadi Anda dan tidak
            menggunakannya untuk iklan bertarget.
          </p>
        </section>

        <section className="legal-section" id="pihak-lain">
          <h2>4. Pihak lain yang terlibat</h2>
          <p>
            Untuk menjalankan layanan, data dapat diproses oleh penyedia
            berikut sesuai fungsi masing-masing:
          </p>
          <ul>
            <li>
              <strong>Supabase</strong> untuk autentikasi akun, penyimpanan
              database, serta pengiriman email konfirmasi dan pengaturan ulang
              kata sandi.
            </li>
            <li>
              <strong>Vercel</strong> untuk hosting dan penyajian aplikasi web.
            </li>
            <li>
              <strong>Google Fonts</strong> untuk memuat jenis huruf yang
              digunakan aplikasi. Browser Anda terhubung ke layanan Google dan
              dapat mengirimkan data teknis seperti alamat IP dan informasi
              browser.
            </li>
            <li>
              <strong>Telegram</strong> hanya jika Anda mengaktifkan integrasi
              Telegram. Pesan dan data terkait kemudian diproses melalui
              layanan Telegram.
            </li>
          </ul>
          <p>
            Pemrosesan oleh penyedia tersebut tunduk pada ketentuan dan
            kebijakan privasi masing-masing. Beberapa penyedia dapat memproses
            data di luar wilayah Indonesia. Kami juga dapat mengungkapkan data
            jika diwajibkan oleh hukum yang berlaku atau diperlukan untuk
            menegakkan hak dan menjaga keamanan layanan.
          </p>
        </section>

        <section className="legal-section" id="penyimpanan">
          <h2>5. Penyimpanan dan penghapusan</h2>
          <p>
            Data akun, profil, kategori transaksi, transaksi, dan saldo bulanan
            disimpan selama akun Anda aktif. Anda dapat menghapus transaksi
            sendiri kapan saja melalui riwayat transaksi di aplikasi, mengelola
            kategori transaksi melalui halaman Profil (menambah, mengganti
            nama, atau menghapus), serta mengubah username dan limit
            pengeluaran bulanan melalui halaman Profil. Mengganti nama kategori
            ikut memperbarui kategori pada transaksi lama dengan tipe yang
            sama. Menghapus kategori yang masih dipakai memindahkan transaksi
            terkait ke kategori tujuan yang Anda pilih, bukan menghapus
            transaksi tersebut.
          </p>
          <p>
            Anda dapat memulai permintaan penghapusan akun melalui halaman
            Profil di aplikasi. Tombol <strong>Request hapus akun</strong>{" "}
            membuka aplikasi email Anda dengan draft ke alamat kontak resmi,{" "}
            <a href={CONTACT_MAILTO}>{SITE_INFO.contactEmail}</a>. Permintaan
            melalui tombol tersebut tidak langsung menghapus akun. Kami dapat
            meminta verifikasi kepemilikan akun sebelum memprosesnya. Setelah
            terverifikasi, akun dan data terkait seperti profil, kategori
            transaksi, transaksi, saldo bulanan, dan integrasi Telegram akan
            dihapus dari database aplikasi.
          </p>
          <p>
            Penghapusan dapat memerlukan waktu untuk diproses. Sisa salinan
            pada log atau cadangan penyedia layanan, jika ada, akan mengikuti
            siklus retensi penyedia dan ketentuan hukum yang berlaku.
          </p>
        </section>

        <section className="legal-section" id="keamanan">
          <h2>6. Keamanan</h2>
          <p>
            Kata sandi ditangani oleh Supabase Auth. Akses data di database
            dibatasi per pengguna menggunakan autentikasi dan Row Level
            Security, sedangkan kunci layanan sensitif hanya disimpan di server.
          </p>
          <p>
            Tidak ada sistem yang sepenuhnya aman. Jaga kerahasiaan kata sandi
            dan keamanan email Anda, serta segera hubungi kami jika menduga
            akun diakses tanpa izin. Laporan yang Anda unduh berada di perangkat
            Anda, jadi simpan dan lindungi berkas tersebut dengan baik.
          </p>
        </section>

        <section className="legal-section" id="hak">
          <h2>7. Hak Anda</h2>
          <p>Sesuai hukum yang berlaku, Anda dapat:</p>
          <ul>
            <li>meminta akses dan salinan data pribadi yang kami simpan;</li>
            <li>meminta koreksi data yang tidak akurat atau tidak lengkap;</li>
            <li>meminta penghapusan akun dan data terkait;</li>
            <li>
              menarik persetujuan atau meminta pembatasan pemrosesan tertentu;
            </li>
            <li>
              mengajukan keberatan atau keluhan atas pemrosesan data pribadi
              Anda.
            </li>
          </ul>
          <p>
            Anda dapat mengubah data transaksi, saldo awal, username, limit
            pengeluaran bulanan, serta mengelola kategori transaksi secara
            langsung di aplikasi. Untuk permintaan lain, hubungi{" "}
            <a href={CONTACT_MAILTO}>{SITE_INFO.contactEmail}</a>. Kami dapat
            memverifikasi identitas sebelum menindaklanjuti permintaan. Hak Anda
            dapat dibatasi oleh ketentuan hukum yang berlaku.
          </p>
        </section>

        <section className="legal-section" id="perubahan">
          <h2>8. Perubahan kebijakan</h2>
          <p>
            Kebijakan ini dapat diperbarui mengikuti perubahan fitur, penyedia
            layanan, atau ketentuan hukum. Versi terbaru selalu tersedia di
            halaman ini dengan tanggal pembaruan. Perubahan penting akan
            diberitahukan melalui aplikasi atau email. Jika perubahan
            memerlukan persetujuan baru, kami akan memintanya secara terpisah.
          </p>
          <p>
            Lihat juga{" "}
            <Link href="/syarat-ketentuan">Syarat &amp; Ketentuan</Link> dan{" "}
            <Link href="/pusat-bantuan">Pusat Bantuan</Link>.
          </p>
        </section>
      </div>
    </article>
  );
}
