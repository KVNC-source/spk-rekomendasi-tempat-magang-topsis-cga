import { useId, useState } from "react";
import { BriefcaseBusiness, ChevronDown, ClipboardPenLine, Compass, ListChecks, Target, UserCheck } from "lucide-react";
import { Link } from "react-router-dom";
import { BrandMark, Button, Chip, ScoreBar } from "../components/ui";

// Sample cards for the preview. The company names are made up and say so ("Contoh").
const CONTOH = [
  { rank: 1, nama: "PT Contoh Nusantara", posisi: "Frontend Developer Intern", skor: 92, kurang: "Pengujian perangkat lunak" },
  { rank: 2, nama: "CV Contoh Kreasi", posisi: "UI/UX Design Intern", skor: 85, kurang: "Git" },
  { rank: 3, nama: "PT Contoh Data Mandiri", posisi: "Data Analyst Intern", skor: 78, kurang: "Python" },
];

const LANGKAH = [
  { icon: ClipboardPenLine, judul: "Isi profil kompetensi", isi: "Nilai kemampuanmu di 21 kompetensi, dari belum punya sampai ahli." },
  { icon: Compass, judul: "Lihat rekomendasi tempat magang", isi: "Sistem mengurutkan tempat magang yang paling cocok dengan profilmu." },
  { icon: Target, judul: "Ketahui kompetensi yang perlu kamu tingkatkan", isi: "Lihat kompetensi yang paling sering kurang di rekomendasi teratasmu." },
];

const ALASAN = [
  {
    icon: BriefcaseBusiness,
    judul: "Dari lowongan sungguhan",
    isi: "Kebutuhan kompetensi diambil dari lowongan magang yang benar-benar pernah dipublikasikan di situs lowongan.",
  },
  { icon: ListChecks, judul: "Setiap hasil ada alasannya", isi: "Kamu bisa melihat skor kesesuaian dan kompetensi yang masih kurang di setiap tempat." },
  { icon: UserCheck, judul: "Kamu tetap yang memutuskan", isi: "Rekomendasi hanya bahan pertimbangan. Keputusan akhir tetap di tanganmu." },
];

const TANYA = [
  { q: "Apakah gratis?", a: "Ya, gratis. Kamu cukup mendaftar dengan NIM dan email." },
  {
    q: "Berapa lama mengisi profil?",
    a: "Ada 21 kompetensi dan beberapa data pendukung: IPK, minat bidang, domisili, serta jumlah proyek dan sertifikasi. Kamu bisa menyimpannya sebagai draf dan melanjutkannya kapan saja.",
  },
  {
    q: "Data saya dipakai untuk apa?",
    a: "Data profilmu dipakai untuk menghitung rekomendasimu dan untuk keperluan penelitian skripsi ini. Identitasmu tidak dipublikasikan.",
  },
  {
    q: "Apakah lowongannya masih buka?",
    a: "Belum tentu. Data lowongan dipakai untuk mempelajari kompetensi yang dibutuhkan tiap posisi, dan sebagian lowongan mungkin sudah ditutup. Gunakan hasilnya sebagai gambaran tempat dan posisi yang cocok, lalu cek lowongan terbaru di situs perusahaan atau portal lowongan.",
  },
  {
    q: "Apakah rekomendasi menjamin saya diterima?",
    a: "Tidak. Rekomendasi adalah bahan pertimbangan untuk memilih tempat magang. Diterima atau tidaknya tetap ditentukan oleh tempat magang itu.",
  },
];

/** A card that rests on the page: white, softly rounded, a faint shadow. */
const kartu = "rounded-2xl border border-mist-200 bg-surface shadow-lg shadow-navy-900/5";
const tautan = "inline-flex min-h-11 items-center font-semibold text-navy-800 underline underline-offset-4 hover:text-navy-950";

function Pratinjau() {
  return (
    <div className="rounded-3xl bg-navy-50 p-4 sm:p-6" aria-label="Contoh tampilan hasil rekomendasi" role="group">
      <div className="mb-3 flex items-center justify-between gap-3">
        <p className="text-sm font-semibold text-navy-900">Rekomendasi untukmu</p>
        <Chip tone="outline">Contoh</Chip>
      </div>
      {/* On a phone two cards are enough; the third joins from 640px up. */}
      <ol className="flex flex-col gap-3">
        {CONTOH.map((c) => (
          <li key={c.rank} className={`${kartu} p-4 ${c.rank > 2 ? "hidden sm:block" : ""}`}>
            <div className="flex items-start gap-3">
              <span
                aria-hidden="true"
                className="grid size-9 shrink-0 place-items-center rounded-full bg-azure-100 font-mono text-sm font-semibold text-navy-900"
              >
                {c.rank}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-base font-semibold text-ink">
                  <span className="sr-only">Peringkat {c.rank}: </span>
                  {c.nama}
                </p>
                <p className="truncate text-sm text-muted">{c.posisi}</p>
              </div>
            </div>
            <ScoreBar label="Kesesuaian kompetensi" value={c.skor} digits={0} tone="azure" className="mt-3" />
            <p className="mt-3 flex flex-wrap items-center gap-2 text-sm text-muted">
              Perlu ditingkatkan:
              <Chip tone="coral">{c.kurang}</Chip>
            </p>
          </li>
        ))}
      </ol>
    </div>
  );
}

function Pertanyaan({ q, a }) {
  const [buka, setBuka] = useState(false);
  const id = useId();
  return (
    <div className="border-b border-mist-200 last:border-b-0">
      <h3>
        <button
          type="button"
          id={`${id}-tombol`}
          aria-expanded={buka}
          aria-controls={`${id}-isi`}
          onClick={() => setBuka((b) => !b)}
          className="flex min-h-14 w-full items-center justify-between gap-4 py-3 text-left text-base font-semibold text-navy-900"
        >
          {q}
          <ChevronDown
            aria-hidden="true"
            size={20}
            className={`shrink-0 text-navy-700 motion-safe:transition-transform motion-safe:duration-base ${buka ? "rotate-180" : ""}`}
          />
        </button>
      </h3>
      <div
        id={`${id}-isi`}
        role="region"
        aria-labelledby={`${id}-tombol`}
        hidden={!buka}
        className="max-w-[65ch] pb-4 text-base leading-relaxed text-muted"
      >
        {a}
      </div>
    </div>
  );
}

export default function Landing() {
  return (
    <div className="flex min-h-dvh flex-col bg-paper text-ink">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-4 py-4 sm:px-6 lg:px-8">
        <Link to="/" className="flex min-h-11 items-center gap-2.5 rounded-ctl">
          <BrandMark className="size-9 shrink-0" />
          <span className="whitespace-nowrap text-lg font-semibold text-navy-900">SPK Magang</span>
        </Link>
        <nav aria-label="Akun" className="flex shrink-0 items-center gap-2">
          <Button to="/masuk" variant="outline">
            Masuk
          </Button>
          {/* Below 640px the hero's "Daftar sekarang" is right under the header, so this one waits. */}
          <div className="hidden sm:block">
            <Button to="/daftar">Daftar</Button>
          </div>
        </nav>
      </header>

      <main className="flex-1">
        <section className="mx-auto grid w-full max-w-6xl items-center gap-10 px-4 pb-16 pt-8 sm:px-6 lg:grid-cols-2 lg:gap-16 lg:px-8 lg:pb-24 lg:pt-16">
          <div>
            <h1 className="max-w-[20ch] text-3xl font-semibold leading-tight tracking-tight text-navy-900 lg:text-4xl">
              Cari tempat magang yang pas dengan kemampuanmu
            </h1>
            <p className="mt-4 max-w-[65ch] text-base leading-relaxed text-muted lg:text-lg">
              Isi profil kompetensimu, lalu lihat tempat magang yang paling cocok dan apa yang masih perlu kamu
              tingkatkan.
            </p>
            <div className="mt-8 flex flex-col items-start gap-2 sm:flex-row sm:items-center sm:gap-6">
              <Button to="/daftar" size="lg">
                Daftar sekarang
              </Button>
              <Link to="/masuk" className={tautan}>
                Sudah punya akun? Masuk
              </Link>
            </div>
          </div>
          <Pratinjau />
        </section>

        <section aria-labelledby="cara-kerja" className="mx-auto w-full max-w-6xl px-4 pb-16 sm:px-6 lg:px-8 lg:pb-24">
          <h2 id="cara-kerja" className="text-2xl font-semibold text-navy-900">
            Cara kerjanya
          </h2>
          <ol className="mt-6 grid gap-4 lg:grid-cols-3">
            {LANGKAH.map(({ icon: Icon, judul, isi }, i) => (
              <li key={judul} className={`${kartu} p-5`}>
                <div className="flex items-center gap-3">
                  <span className="grid size-10 place-items-center rounded-xl bg-azure-100 text-navy-800">
                    <Icon aria-hidden="true" size={20} strokeWidth={1.9} />
                  </span>
                  <span className="text-sm font-semibold text-azure-700">Langkah {i + 1}</span>
                </div>
                <h3 className="mt-4 text-lg font-semibold leading-snug text-navy-900">{judul}</h3>
                <p className="mt-1 max-w-[65ch] text-base leading-relaxed text-muted">{isi}</p>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="dipercaya" className="mx-auto w-full max-w-6xl px-4 pb-16 sm:px-6 lg:px-8 lg:pb-24">
          <h2 id="dipercaya" className="text-2xl font-semibold text-navy-900">
            Kenapa rekomendasinya bisa dipercaya
          </h2>
          <ul className="mt-6 grid gap-6 lg:grid-cols-3">
            {ALASAN.map(({ icon: Icon, judul, isi }) => (
              <li key={judul} className="flex gap-4">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-navy-50 text-navy-800">
                  <Icon aria-hidden="true" size={20} strokeWidth={1.9} />
                </span>
                <div>
                  <h3 className="text-base font-semibold text-navy-900">{judul}</h3>
                  <p className="mt-1 max-w-[65ch] text-base leading-relaxed text-muted">{isi}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="tanya" className="mx-auto w-full max-w-6xl px-4 pb-16 sm:px-6 lg:px-8 lg:pb-24">
          <h2 id="tanya" className="text-2xl font-semibold text-navy-900">
            Pertanyaan umum
          </h2>
          {/* Full width like the sections above; each answer keeps a readable line length. */}
          <div className={`${kartu} mt-6 px-5`}>
            {TANYA.map((t) => (
              <Pertanyaan key={t.q} {...t} />
            ))}
          </div>
        </section>

        <section className="mx-auto w-full max-w-6xl px-4 pb-16 sm:px-6 lg:px-8">
          <div className="flex flex-col items-start gap-4 rounded-3xl bg-navy-50 p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
            <div>
              <h2 className="text-xl font-semibold text-navy-900">Siap mencoba?</h2>
              <p className="mt-1 text-base text-muted">Daftar, isi profilmu, dan lihat rekomendasimu.</p>
            </div>
            <Button to="/daftar" size="lg" className="shrink-0">
              Daftar sekarang
            </Button>
          </div>
        </section>
      </main>

      <footer className="border-t border-mist-200">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-1 px-4 py-6 text-sm text-muted sm:flex-row sm:justify-between sm:px-6 lg:px-8">
          <span>SPK Magang</span>
          <span>Sistem pendukung keputusan, bukan pengambil keputusan.</span>
        </div>
      </footer>
    </div>
  );
}
