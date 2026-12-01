"""Convert Dataset_Tempat_Magang (xlsx) to data/dataset.json for the engine.

Usage:
    pip install openpyxl
    python tools/xlsx_to_json.py path/to/Dataset_Tempat_Magang.xlsx data/dataset.json

Reads cached formula values, so open and save the workbook in Excel (or
LibreOffice) once after editing it, before running this script.

The workbook is checked first. Every problem is listed with its sheet, row number and
id, and nothing is written while one remains:
  tempat_magang
    - tempat_id unique; nama_perusahaan, posisi, lokasi filled
    - status_alternatif is Dipakai or Dikeluarkan
    - bidang_industri is exactly one of BIDANG in src/config.js
    - a Dipakai tempat has latitude -11..6 and longitude 95..141 (Indonesia, Batasan 3);
      a Dikeluarkan one may leave them empty
    - reputasi empty or 1..5 with at most 1 decimal; benefit empty or >= 0 with at most 3 decimals
  kebutuhan_kompetensi
    - level_minimum a whole number 1..4; jenis wajib or opsional
    - tempat_id and kompetensi_id exist in their sheets; kebutuhan_id and the pair
      (tempat_id, kompetensi_id) appear once
    - teks_asli (kutipan) does not still start with "[RINGKASAN"
  every Dipakai tempat has at least one wajib kebutuhan

The checks need no Excel library, so their tests run with plain Python:
    python -m unittest discover -s tools
"""
import json
import re
import sys
from datetime import date, datetime
from pathlib import Path

LINTANG = (-11.0, 6.0)
BUJUR = (95.0, 141.0)
STATUS = ('Dipakai', 'Dikeluarkan')
JENIS = ('wajib', 'opsional')
CONFIG_ENGINE = Path(__file__).resolve().parent.parent / 'src' / 'config.js'

# Sheet column headers, written once.
K_TEMPAT = {
    'id': 'tempat_id', 'nama': 'nama_perusahaan', 'posisi': 'posisi', 'bidang': 'bidang_industri (C2)',
    'lokasi': 'lokasi', 'mode': 'mode_kerja', 'lat': 'latitude (C4)', 'lon': 'longitude (C4)',
    'benefit': 'benefit_finansial (C5, juta Rp/bulan)', 'reputasi': 'reputasi (C6, 1–5)',
    'status': 'status_alternatif', 'alasan': 'alasan_dikeluarkan', 'url': 'sumber_url', 'tanggal': 'tanggal_akses',
}
K_KEBUTUHAN = {
    'id': 'kebutuhan_id', 'tempat': 'tempat_id', 'kompetensi': 'kompetensi_id', 'level': 'level_minimum',
    'jenis': 'jenis', 'kutipan': 'teks_asli (kutipan)',
}


def num(v):
    if v is None or v == '':
        return None
    try:
        return float(v)
    except (TypeError, ValueError):
        return None


def text(v):
    if v is None:
        return None
    if isinstance(v, (date, datetime)):
        return v.strftime('%Y-%m-%d')
    return str(v).strip()


def kosong(v):
    return v is None or str(v).strip() == ''


def angka(v):
    """A number from a cell (2, 2.5, "2,5"); None when empty; NaN when it is not a number."""
    if kosong(v):
        return None
    if isinstance(v, bool):
        return float('nan')
    if isinstance(v, (int, float)):
        return float(v)
    try:
        return float(str(v).strip().replace(',', '.'))
    except ValueError:
        return float('nan')


def desimal_maks(n, desimal):
    return abs(n * 10 ** desimal - round(n * 10 ** desimal)) < 1e-7


def level_minimum(v):
    """A whole number 1-4 (Excel may store it as 2, 2.0 or "2"); None when empty or invalid."""
    n = angka(v)
    if n is None or n != n or not n.is_integer() or not 1 <= n <= 4:
        return None
    return int(n)


def baca_bidang(path=CONFIG_ENGINE):
    """The BIDANG list from the engine's src/config.js, so the two can never disagree."""
    sumber = Path(path).read_text(encoding='utf-8')
    blok = re.search(r'export const BIDANG = \[(.*?)\];', sumber, re.S)
    if not blok:
        raise SystemExit(f'Daftar BIDANG tidak ditemukan di {path}.')
    return re.findall(r"'([^']+)'", blok.group(1))


def rows_bernomor(ws):
    """(sheet row number, row as a dict) for every row with a value in column A."""
    head = [text(c.value) for c in ws[1]]
    for nomor, r in enumerate(ws.iter_rows(min_row=2, values_only=True), start=2):
        if r[0] is None:
            continue
        yield nomor, dict(zip(head, r))


def rows(ws):
    for _, r in rows_bernomor(ws):
        yield r


def periksa_tempat(nomor, r, bidang_sah):
    """-> (tempat as in dataset.json, [problems])"""
    k = K_TEMPAT
    tid = text(r.get(k['id']))
    tanda = f'tempat_magang baris {nomor} ({tid})'
    masalah = []
    status = text(r.get(k['status']))
    dipakai = status == 'Dipakai'

    for kolom in ('nama', 'posisi', 'lokasi'):
        if kosong(r.get(k[kolom])):
            masalah.append(f'{tanda}: {k[kolom]} kosong')
    if status not in STATUS:
        masalah.append(f'{tanda}: status_alternatif harus Dipakai atau Dikeluarkan, ditemukan "{status or ""}"')
    bidang = text(r.get(k['bidang']))
    if bidang not in bidang_sah:
        masalah.append(f'{tanda}: bidang_industri "{bidang or ""}" bukan salah satu dari: {", ".join(bidang_sah)}')

    # Coordinates matter only for a Dipakai tempat (C4). A Dikeluarkan one may leave them empty or
    # write a note such as "remote"; that becomes null in the JSON.
    if dipakai:
        for nama, kolom, (bawah, atas) in (('latitude', k['lat'], LINTANG), ('longitude', k['lon'], BUJUR)):
            nilai = angka(r.get(kolom))
            if nilai is None:
                masalah.append(f'{tanda}: {nama} kosong (wajib untuk tempat Dipakai, C4)')
            elif nilai != nilai:
                masalah.append(f'{tanda}: {nama} bukan angka ("{text(r.get(kolom))}")')
            elif not bawah <= nilai <= atas:
                masalah.append(f'{tanda}: {nama} {nilai:g} di luar wilayah Indonesia ({bawah:g} sampai {atas:g})')

    reputasi = angka(r.get(k['reputasi']))
    if reputasi is not None and (reputasi != reputasi or not 1 <= reputasi <= 5 or not desimal_maks(reputasi, 1)):
        masalah.append(f'{tanda}: reputasi harus kosong atau angka 1 sampai 5 dengan paling banyak 1 desimal, ditemukan "{text(r.get(k["reputasi"]))}"')
    benefit = angka(r.get(k['benefit']))
    if benefit is not None and (benefit != benefit or benefit < 0 or not desimal_maks(benefit, 3)):
        masalah.append(f'{tanda}: benefit harus kosong atau angka >= 0 dengan paling banyak 3 desimal, ditemukan "{text(r.get(k["benefit"]))}"')

    tempat = {
        'tempatId': tid,
        'namaPerusahaan': text(r.get(k['nama'])),
        'posisi': text(r.get(k['posisi'])),
        'bidang': bidang,
        'lokasi': text(r.get(k['lokasi'])),
        'modeKerja': text(r.get(k['mode'])),
        'lat': num(r.get(k['lat'])),
        'lon': num(r.get(k['lon'])),
        'benefitFinansial': num(r.get(k['benefit'])),
        'reputasi': num(r.get(k['reputasi'])),
        'statusAlternatif': status,
        'alasanDikeluarkan': text(r.get(k['alasan'])),
        'sumberUrl': text(r.get(k['url'])),
        'tanggalAkses': text(r.get(k['tanggal'])),
    }
    return tempat, masalah


def periksa_kebutuhan(nomor, r):
    """-> (kebutuhan as in dataset.json, [problems])"""
    k = K_KEBUTUHAN
    kid = text(r.get(k['id']))
    tanda = f"kebutuhan_kompetensi baris {nomor} ({kid}, {text(r.get(k['tempat']))} {text(r.get(k['kompetensi']))})"
    masalah = []
    level = level_minimum(r.get(k['level']))
    if level is None:
        isi = text(r.get(k['level']))
        masalah.append(f'{tanda}: level_minimum ' + ('kosong' if not isi else f'bukan bilangan bulat 1–4 ("{isi}")'))
    jenis = (text(r.get(k['jenis'])) or '').lower()
    if jenis not in JENIS:
        masalah.append(f'{tanda}: jenis harus "wajib" atau "opsional", ditemukan "{text(r.get(k["jenis"])) or ""}"')
    if (text(r.get(k['kutipan'])) or '').startswith('[RINGKASAN'):
        masalah.append(f'{tanda}: teks_asli masih ringkasan ("[RINGKASAN …"); ganti dengan kutipan asli')
    kebutuhan = {
        'kebutuhanId': kid,
        'tempatId': text(r.get(k['tempat'])),
        'kompetensiId': text(r.get(k['kompetensi'])),
        'levelMinimum': level,
        'jenis': jenis,
    }
    return kebutuhan, masalah


def periksa_dataset(baris_tempat, baris_kebutuhan, kompetensi_ids, bidang_sah):
    """
    baris_tempat / baris_kebutuhan: [(sheet row number, row dict)], kompetensi_ids: ids in the kompetensi sheet.
    -> (tempat, kebutuhan, [problems]) ; the lists are only meant to be written when there is no problem.
    """
    masalah = []
    tempat, kebutuhan = [], []
    nomor_tempat = {}
    for nomor, r in baris_tempat:
        t, m = periksa_tempat(nomor, r, bidang_sah)
        masalah += m
        if t['tempatId'] in nomor_tempat:
            masalah.append(f"tempat_magang baris {nomor} ({t['tempatId']}): tempat_id sudah dipakai di baris {nomor_tempat[t['tempatId']]}")
        nomor_tempat.setdefault(t['tempatId'], nomor)
        tempat.append(t)

    kompetensi_ids = set(kompetensi_ids)
    nomor_id, nomor_pasangan = {}, {}
    for nomor, r in baris_kebutuhan:
        kb, m = periksa_kebutuhan(nomor, r)
        masalah += m
        tanda = f"kebutuhan_kompetensi baris {nomor} ({kb['kebutuhanId']}, {kb['tempatId']} {kb['kompetensiId']})"
        if kb['tempatId'] not in nomor_tempat:
            masalah.append(f'{tanda}: tempat_id {kb["tempatId"]} tidak ada di sheet tempat_magang')
        if kb['kompetensiId'] not in kompetensi_ids:
            masalah.append(f'{tanda}: kompetensi_id {kb["kompetensiId"]} tidak ada di sheet kompetensi')
        if kb['kebutuhanId'] in nomor_id:
            masalah.append(f'{tanda}: kebutuhan_id sudah dipakai di baris {nomor_id[kb["kebutuhanId"]]}')
        nomor_id.setdefault(kb['kebutuhanId'], nomor)
        pasangan = (kb['tempatId'], kb['kompetensiId'])
        if pasangan in nomor_pasangan:
            masalah.append(f'{tanda}: pasangan {pasangan[0]}–{pasangan[1]} sudah ada di baris {nomor_pasangan[pasangan]}')
        nomor_pasangan.setdefault(pasangan, nomor)
        kebutuhan.append(kb)

    for t in tempat:
        if t['statusAlternatif'] == 'Dipakai' and not any(k['tempatId'] == t['tempatId'] and k['jenis'] == 'wajib' for k in kebutuhan):
            masalah.append(f"tempat_magang baris {nomor_tempat[t['tempatId']]} ({t['tempatId']}): tempat Dipakai tanpa kebutuhan wajib")
    return tempat, kebutuhan, masalah


def main(src, dst):
    import openpyxl  # only needed to read the workbook; the checks above do not use it

    try:
        wb = openpyxl.load_workbook(src, data_only=True)
    except FileNotFoundError:
        sys.exit(f'Workbook tidak ditemukan: {src}')
    kompetensi = [
        {'id': text(r['kompetensi_id']), 'nama': text(r['nama_kompetensi'])}
        for r in rows(wb['kompetensi'])
    ]
    tempat, kebutuhan, masalah = periksa_dataset(
        list(rows_bernomor(wb['tempat_magang'])),
        list(rows_bernomor(wb['kebutuhan_kompetensi'])),
        [k['id'] for k in kompetensi],
        baca_bidang(),
    )
    if masalah:
        sys.exit(
            f'Workbook belum bisa dikonversi ({len(masalah)} masalah); {dst} tidak ditulis.\n'
            + '\n'.join(f'  - {m}' for m in masalah)
            + '\nPerbaiki di workbook, simpan, lalu jalankan lagi.'
        )

    out = {
        'meta': {
            'sumber': src.replace('\\', '/').split('/')[-1],
            'dibuat': date.today().isoformat(),
            'catatan': 'Dihasilkan oleh tools/xlsx_to_json.py; jangan diedit manual.',
        },
        'tempat': tempat,
        'kebutuhan': kebutuhan,
        'kompetensi': kompetensi,
    }
    with open(dst, 'w', encoding='utf-8') as f:
        json.dump(out, f, ensure_ascii=False, indent=2)
    dipakai = [t for t in tempat if t['statusAlternatif'] == 'Dipakai']
    id_dipakai = {t['tempatId'] for t in dipakai}
    wajib = sum(1 for k in kebutuhan if k['jenis'] == 'wajib')
    print(f'{len(tempat)} tempat ({len(dipakai)} Dipakai, {len(tempat) - len(dipakai)} Dikeluarkan), '
          f'{len(kebutuhan)} kebutuhan ({wajib} wajib, {len(kebutuhan) - wajib} opsional; '
          f'{sum(1 for k in kebutuhan if k["tempatId"] in id_dipakai)} milik tempat Dipakai), '
          f'{len(kompetensi)} kompetensi; reputasi terisi {sum(1 for t in dipakai if t["reputasi"] is not None)} '
          f'dan benefit terisi {sum(1 for t in dipakai if t["benefitFinansial"] is not None)} dari {len(dipakai)} Dipakai -> {dst}')


if __name__ == '__main__':
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    main(sys.argv[1], sys.argv[2])
