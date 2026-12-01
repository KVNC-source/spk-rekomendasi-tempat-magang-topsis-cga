/**
 * The top of every page: an optional step line, the page title, an optional description and an
 * optional action on the right. One place for the page title style: 30px on a phone, 36px from
 * 1024px, semibold navy; the description in muted text, at most about 65 characters per line.
 */
export default function PageHeader({ langkah, judul, deskripsi, aksi, className = "", children }) {
  return (
    <header className={`flex flex-wrap items-end justify-between gap-4 ${className}`}>
      <div className="min-w-0 max-w-[65ch]">
        {langkah && <p className="mb-1 text-sm font-semibold text-azure-700">{langkah}</p>}
        <h1 className="text-3xl font-semibold leading-tight tracking-tight text-navy-900 lg:text-4xl">{judul}</h1>
        {deskripsi && <div className="mt-2 text-base leading-relaxed text-muted">{deskripsi}</div>}
        {children}
      </div>
      {aksi && <div className="flex shrink-0 flex-wrap gap-2">{aksi}</div>}
    </header>
  );
}
