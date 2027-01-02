import type { Metadata } from "next";
import Link from "next/link";
import { CONTACT_MAILTO, SITE_INFO } from "@/lib/site-info";

export const metadata: Metadata = {
  title: "Syarat & Ketentuan | Pencatat Keuanganku",
  description:
    "Aturan penggunaan akun dan layanan Pencatat Keuanganku, termasuk hak dan kewajiban pengguna serta batas layanan.",
};

const TOC = [
  { href: "#penerimaan", label: "Penerimaan ketentuan" },
  { href: "#akun", label: "Akun" },
  { href: "#layanan", label: "Deskripsi layanan" },
  { href: "#kewajiban", label: "Kewajiban pengguna" },
  { href: "#data", label: "Data dan konten Anda" },
  { href: "#pihak-ketiga", label: "Layanan pihak ketiga" },
  { href: "#ketersediaan", label: "Ketersediaan dan tanggung jawab" },
  { href: "#penghentian", label: "Penghentian akun" },
  { href: "#perubahan", label: "Perubahan ketentuan" },
  { href: "#hukum", label: "Hukum yang berlaku" },
  { href: "#kontak", label: "Kontak" },
];

export default function TermsPage() {
  return (
    <article className="info-page">
      <header className="info-header">
        <p className="eyebrow">ATURAN PENGGUNAAN</p>
        <h1>Syarat &amp; Ketentuan</h1>
        <p className="info-lead">
          Aturan yang berlaku ketika Anda membuat akun dan menggunakan layanan
          Pencatat Keuanganku.
        </p>
        <p className="info-meta">
          Terakhir diperbarui:{" "}
          <time dateTime={SITE_INFO.updatedIso}>{SITE_INFO.updatedLabel}</time>
        </p>
      </header>

      <nav className="info-toc" aria-label="Daftar isi syarat dan ketentuan">
        {TOC.map((item) => (
          <a key={item.href} href={item.href}>
            {item.label}
          </a>
        ))}
      </nav>

      <div className="info-card legal-content">
        <p className="legal-intro">
          Syarat &amp; Ketentuan ini merupakan perjanjian antara Anda dan{" "}
          {SITE_INFO.operator} (&ldquo;kami&rdquo;) mengenai penggunaan
          layanan Pencatat Keuanganku. Bacalah dengan saksama sebelum
          menggunakan layanan.
        </p>

        <section className="legal-section" id="penerimaan">
          <h2>1. Penerimaan ketentuan</h2>
          <p>
            Dengan membuat akun, mengakses, atau menggunakan layanan, Anda
            menyatakan telah membaca, memahami, dan menyetujui Syarat &amp;
            Ketentuan ini beserta{" "}
            <Link href="/kebijakan-privasi">Kebijakan Privasi</Link>. Jika Anda
            tidak setuju, jangan gunakan layanan.
          </p>
          <p>
            Anda harus memiliki kecakapan hukum untuk menyetujui ketentuan ini.
            Jika Anda belum dewasa menurut hukum yang berlaku, gunakan layanan
            dengan sepengetahuan dan persetujuan orang tua atau wali.
          </p>
        </section>

        <section className="legal-section" id="akun">
          <h2>2. Akun</h2>
          <ul>
            <li>
              Anda wajib memberikan alamat email yang valid dan akurat serta
              memperbaruinya bila berubah.
            </li>
            <li>
              Anda wajib mengisi username saat mendaftar. Username harus
              mengikuti aturan format yang berlaku, unik, dan tidak boleh
              meniru identitas pihak lain atau menggunakan nama cadangan.
            </li>
            <li>
              Username dapat diubah melalui halaman Profil dengan verifikasi
              kata sandi, paling banyak satu kali setiap 7 hari. Anda
              bertanggung jawab atas username yang Anda pilih.
            </li>
            <li>
              Anda dapat masuk menggunakan alamat email terdaftar atau
              username. Username tidak membedakan huruf besar dan kecil. Fitur
              lupa kata sandi selalu dikirim ke email yang terdaftar.
            </li>
            <li>
              Anda bertanggung jawab menjaga kerahasiaan kata sandi dan akses
              ke email yang digunakan untuk mendaftar.
            </li>
            <li>
              Aktivitas yang terjadi melalui akun Anda menjadi tanggung jawab
              Anda. Segera hubungi kami jika menduga akun diakses tanpa izin.
            </li>
            <li>
              Kami dapat meminta verifikasi sebelum menindaklanjuti permintaan
              yang menyangkut akun Anda.
            </li>
          </ul>
        </section>

        <section className="legal-section" id="layanan">
          <h2>3. Deskripsi layanan</h2>
          <p>
            Pencatat Keuanganku membantu Anda mencatat pemasukan dan
            pengeluaran pribadi, mengelola kategori transaksi pengeluaran dan
            pemasukan, menghitung ringkasan bulanan, membuat laporan Excel,
            menampilkan Dashboard Analitik, menghitung Kondisi Keuangan
            berdasarkan limit pengeluaran bulanan yang Anda tetapkan, dan secara
            opsional mencatat transaksi serta menerima pengingat harian melalui
            Telegram selama akun Telegram terhubung.
          </p>
          <p>
            Kategori transaksi dapat ditambah, diganti nama, atau dihapus
            melalui halaman Profil. Fitur kategori yang dapat disesuaikan
            berlaku untuk pencatatan melalui aplikasi web. Bot Telegram untuk
            pencatatan transaksi saat ini masih menggunakan daftar kategori
            tetap.
          </p>
          <p>
            Aplikasi tidak terhubung langsung ke rekening bank atau dompet
            digital dan tidak memverifikasi kebenaran transaksi. Perhitungan
            dan laporan bergantung pada data yang Anda masukkan serta saldo
            awal yang Anda tetapkan.
          </p>
          <p>
            Layanan ini bukan pemberi nasihat keuangan, investasi, pajak,
            akuntansi, atau hukum. Anda bertanggung jawab atas keputusan yang
            diambil berdasarkan informasi di aplikasi.
          </p>
        </section>

        <section className="legal-section" id="kewajiban">
          <h2>4. Kewajiban dan penggunaan yang dilarang</h2>
          <p>Anda setuju untuk:</p>
          <ul>
            <li>menggunakan layanan hanya untuk tujuan yang sah;</li>
            <li>
              memasukkan data transaksi dan nama kategori yang relevan serta
              tidak melanggar hak orang lain;
            </li>
            <li>
              tidak mengakses akun milik orang lain atau mencoba melewati
              pemeriksaan keamanan;
            </li>
            <li>
              tidak mengganggu, membebani, atau merusak layanan, termasuk
              mengirim pesan berulang secara otomatis melalui Telegram; dan
            </li>
            <li>
              mematuhi hukum dan ketentuan yang berlaku atas penggunaan
              layanan.
            </li>
          </ul>
          <p>
            Kami dapat membatasi akses untuk melindungi layanan, pengguna lain,
            atau memenuhi kewajiban hukum.
          </p>
        </section>

        <section className="legal-section" id="data">
          <h2>5. Data dan konten Anda</h2>
          <p>
            Data transaksi, daftar kategori transaksi, dan isi lain yang Anda
            masukkan tetap milik Anda. Anda memberikan izin kepada kami untuk
            menyimpan, memproses, dan menampilkan data tersebut semata-mata
            untuk menjalankan layanan sesuai{" "}
            <Link href="/kebijakan-privasi">Kebijakan Privasi</Link>.
          </p>
          <p>
            Anda dapat mengubah daftar kategori melalui halaman Profil. Setiap
            tipe transaksi harus memiliki minimal satu kategori. Mengganti nama
            kategori akan memperbarui kategori pada transaksi lama dengan tipe
            yang sama. Menghapus kategori yang masih dipakai akan memindahkan
            transaksi terkait ke kategori lain yang Anda pilih, bukan menghapus
            transaksi tersebut. Anda bertanggung jawab atas nama kategori yang
            dibuat dan memahami akibat perubahan atau penghapusan kategori
            terhadap transaksi terkait.
          </p>
          <p>
            Anda bertanggung jawab memastikan bahwa data yang dimasukkan tidak
            melanggar hukum. Laporan Excel dan Dashboard Analitik yang Anda
            unduh berada di perangkat Anda, sehingga Anda bertanggung jawab
            menyimpan dan melindungi berkas tersebut.
          </p>
        </section>

        <section className="legal-section" id="pihak-ketiga">
          <h2>6. Layanan pihak ketiga</h2>
          <p>
            Layanan ini menggunakan layanan pihak ketiga, termasuk Supabase
            untuk autentikasi dan database, Vercel untuk hosting, Google Fonts
            untuk tampilan huruf, serta Telegram jika Anda mengaktifkan
            integrasinya. Pemrosesan oleh pihak ketiga mengikuti ketentuan dan
            kebijakan mereka masing-masing.
          </p>
          <p>
            Kami tidak mengendalikan ketersediaan layanan pihak ketiga dan
            tidak bertanggung jawab atas gangguan yang bersumber dari layanan
            tersebut sejauh diizinkan oleh hukum yang berlaku.
          </p>
        </section>

        <section className="legal-section" id="ketersediaan">
          <h2>7. Ketersediaan dan batas tanggung jawab</h2>
          <p>
            Kami berupaya menjaga layanan tetap tersedia dan aman. Namun,
            layanan dapat terganggu, berubah, atau dihentikan sementara untuk
            pemeliharaan atau karena keadaan di luar kendali kami. Kami tidak
            menjamin layanan bebas dari kesalahan atau kehilangan data. Simpan
            salinan laporan penting Anda secara berkala.
          </p>
          <p>
            Sejauh diizinkan oleh hukum, kami tidak bertanggung jawab atas
            kerugian tidak langsung atau insidental, kerugian akibat data yang
            tidak akurat, keputusan yang diambil berdasarkan laporan, atau
            akses tanpa izin yang bukan disebabkan kelalaian kami.
          </p>
          <p>
            Tidak ada ketentuan dalam Syarat &amp; Ketentuan ini yang
            mengecualikan tanggung jawab yang tidak dapat dikecualikan menurut
            hukum yang berlaku, termasuk hak-hak konsumen yang dilindungi
            undang-undang.
          </p>
        </section>

        <section className="legal-section" id="penghentian">
          <h2>8. Penghentian akun</h2>
          <p>
            Anda dapat berhenti menggunakan layanan kapan saja dan meminta
            penghapusan akun melalui halaman Profil atau kontak resmi. Tombol
            permintaan hapus akun hanya membuka draft email; akun tidak terhapus
            otomatis. Kami akan memverifikasi kepemilikan akun sebelum
            menghapus akun beserta data terkait. Penghapusan akun bersifat
            permanen, jadi unduh laporan yang Anda perlukan terlebih dahulu.
          </p>
          <p>
            Kami dapat menangguhkan atau menutup akun jika terjadi pelanggaran
            material terhadap ketentuan ini, ancaman terhadap keamanan, atau
            kewajiban hukum. Jika memungkinkan, kami akan memberikan
            pemberitahuan terlebih dahulu.
          </p>
          <p>
            Setelah akun dihapus, data akan ditangani sesuai Kebijakan Privasi.
          </p>
        </section>

        <section className="legal-section" id="perubahan">
          <h2>9. Perubahan layanan dan ketentuan</h2>
          <p>
            Fitur layanan dapat berubah dari waktu ke waktu. Kami juga dapat
            memperbarui Syarat &amp; Ketentuan ini dan mencantumkan tanggal
            pembaruan di halaman ini. Perubahan penting akan diberitahukan
            melalui aplikasi atau email.
          </p>
          <p>
            Dengan tetap menggunakan layanan setelah perubahan berlaku, Anda
            dianggap menyetujui ketentuan yang diperbarui. Jika tidak setuju,
            Anda dapat berhenti menggunakan layanan dan meminta penghapusan
            akun.
          </p>
        </section>

        <section className="legal-section" id="hukum">
          <h2>10. Hukum yang berlaku dan penyelesaian sengketa</h2>
          <p>
            Syarat &amp; Ketentuan ini diatur oleh hukum Republik Indonesia.
            Jika timbul sengketa, kami dan Anda akan berupaya
            menyelesaikannya secara musyawarah terlebih dahulu. Jika tidak
            tercapai kesepakatan, sengketa dapat diselesaikan melalui
            pengadilan yang berwenang di Indonesia.
          </p>
        </section>

        <section className="legal-section" id="kontak">
          <h2>11. Kontak</h2>
          <p>
            Pertanyaan tentang Syarat &amp; Ketentuan ini dapat dikirim ke{" "}
            <a href={CONTACT_MAILTO}>{SITE_INFO.contactEmail}</a>. Untuk
            petunjuk penggunaan aplikasi, kunjungi{" "}
            <Link href="/pusat-bantuan">Pusat Bantuan</Link>.
          </p>
        </section>
      </div>
    </article>
  );
}
