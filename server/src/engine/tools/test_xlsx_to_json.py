"""Tests for the workbook checks in xlsx_to_json.py.

Run from server/src/engine:   python -m unittest discover -s tools
The checks need no Excel library. The last test builds a small workbook and needs openpyxl;
it is skipped when openpyxl is not installed.
"""
import json
import os
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import xlsx_to_json as x  # noqa: E402

BIDANG = x.baca_bidang()


def tempat(tid='T01', **ubah):
    r = {
        'tempat_id': tid, 'nama_perusahaan': 'PT Contoh', 'posisi': 'Web Developer Intern',
        'bidang_industri (C2)': 'Web Development', 'lokasi': 'Jakarta', 'mode_kerja': 'On-site',
        'latitude (C4)': -6.2, 'longitude (C4)': 106.8, 'benefit_finansial (C5, juta Rp/bulan)': None,
        'reputasi (C6, 1–5)': None, 'status_alternatif': 'Dipakai', 'alasan_dikeluarkan': None,
        'sumber_url': 'https://contoh.example/lowongan', 'tanggal_akses': '2026-11-29',
    }
    r.update(ubah)
    return r


def kebutuhan(kid='KB001', tid='T01', kompetensi='K01', **ubah):
    r = {'kebutuhan_id': kid, 'tempat_id': tid, 'kompetensi_id': kompetensi, 'level_minimum': 2,
         'jenis': 'wajib', 'teks_asli (kutipan)': 'Menguasai dasar pemrograman.'}
    r.update(ubah)
    return r


KOMPETENSI = [f'K{i:02d}' for i in range(1, 22)]


def periksa(baris_tempat=None, baris_kebutuhan=None):
    bt = list(enumerate(baris_tempat or [tempat()], start=2))
    bk = list(enumerate(baris_kebutuhan or [kebutuhan()], start=2))
    return x.periksa_dataset(bt, bk, KOMPETENSI, BIDANG)


class PeriksaDataset(unittest.TestCase):
    def assertSatuMasalah(self, masalah, *potongan):
        self.assertEqual(len(masalah), 1, masalah)
        for p in potongan:
            self.assertIn(p, masalah[0])

    def test_data_yang_benar_lolos(self):
        t, k, masalah = periksa()
        self.assertEqual(masalah, [])
        self.assertEqual(k[0]['levelMinimum'], 2)
        self.assertEqual(t[0]['lat'], -6.2)

    def test_bidang_dibaca_dari_config_engine(self):
        self.assertEqual(len(BIDANG), 7)
        self.assertIn('Software Testing (QA)', BIDANG)

    # --- level_minimum and jenis
    def test_level_kosong_ditolak_dengan_kebutuhan_id_dan_baris(self):
        *_, masalah = periksa(baris_kebutuhan=[kebutuhan(level_minimum=None)])
        self.assertSatuMasalah(masalah, 'baris 2', 'KB001', 'level_minimum kosong')

    def test_level_di_luar_1_sampai_4_atau_pecahan_ditolak(self):
        for salah in (0, 5, 2.5, 'dua', -1):
            *_, masalah = periksa(baris_kebutuhan=[kebutuhan(level_minimum=salah)])
            self.assertSatuMasalah(masalah, 'KB001', 'bukan bilangan bulat 1–4')

    def test_level_sebagai_teks_atau_float_bulat_diterima(self):
        for benar, hasil in (('3', 3), (2.0, 2), (4, 4), (1, 1)):
            _, k, masalah = periksa(baris_kebutuhan=[kebutuhan(level_minimum=benar)])
            self.assertEqual(masalah, [])
            self.assertEqual(k[0]['levelMinimum'], hasil)

    def test_jenis_hanya_wajib_atau_opsional(self):
        _, k, masalah = periksa(baris_kebutuhan=[kebutuhan(jenis='Wajib'), kebutuhan('KB002', kompetensi='K02', jenis='Opsional')])
        self.assertEqual(masalah, [])
        self.assertEqual([kb['jenis'] for kb in k], ['wajib', 'opsional'])
        *_, masalah = periksa(baris_kebutuhan=[kebutuhan(), kebutuhan('KB002', kompetensi='K02', jenis='penting')])
        self.assertSatuMasalah(masalah, 'KB002', 'jenis harus')

    # --- references and duplicates
    def test_tempat_dan_kompetensi_yang_tidak_dikenal_ditolak(self):
        *_, masalah = periksa(baris_kebutuhan=[kebutuhan(), kebutuhan('KB002', tid='T99')])
        self.assertSatuMasalah(masalah, 'KB002', 'T99 tidak ada di sheet tempat_magang')
        *_, masalah = periksa(baris_kebutuhan=[kebutuhan(kompetensi='K22')])
        self.assertTrue(any('K22 tidak ada di sheet kompetensi' in m for m in masalah), masalah)

    def test_kebutuhan_ganda_ditolak(self):
        *_, masalah = periksa(baris_kebutuhan=[kebutuhan(), kebutuhan('KB002', jenis='opsional', level_minimum=3)])
        self.assertSatuMasalah(masalah, 'baris 3', 'KB002', 'pasangan T01–K01 sudah ada di baris 2')
        *_, masalah = periksa(baris_kebutuhan=[kebutuhan(), kebutuhan('KB001', kompetensi='K02')])
        self.assertSatuMasalah(masalah, 'kebutuhan_id sudah dipakai di baris 2')

    def test_tempat_id_ganda_ditolak(self):
        *_, masalah = periksa(baris_tempat=[tempat(), tempat()])
        self.assertSatuMasalah(masalah, 'baris 3', 'tempat_id sudah dipakai di baris 2')

    def test_tempat_dipakai_tanpa_kebutuhan_wajib_ditolak(self):
        *_, masalah = periksa(baris_kebutuhan=[kebutuhan(jenis='opsional')])
        self.assertSatuMasalah(masalah, 'T01', 'tanpa kebutuhan wajib')
        # a Dikeluarkan tempat needs none
        *_, masalah = periksa(
            baris_tempat=[tempat(), tempat('T02', status_alternatif='Dikeluarkan', alasan_dikeluarkan='Remote')],
            baris_kebutuhan=[kebutuhan()],
        )
        self.assertEqual(masalah, [])

    def test_kutipan_ringkasan_ditolak(self):
        *_, masalah = periksa(baris_kebutuhan=[kebutuhan(**{'teks_asli (kutipan)': '[RINGKASAN, ganti dengan kutipan asli] Paham Git'})])
        self.assertSatuMasalah(masalah, 'KB001', 'teks_asli masih ringkasan')

    # --- reputasi and benefit
    def test_reputasi_desimal_satu_angka_diterima(self):
        t, _, masalah = periksa(baris_tempat=[tempat(**{'reputasi (C6, 1–5)': 4.6})])
        self.assertEqual(masalah, [])
        self.assertEqual(t[0]['reputasi'], 4.6)
        for benar in (1, 5, 3.6, '4,3', None, ''):
            *_, masalah = periksa(baris_tempat=[tempat(**{'reputasi (C6, 1–5)': benar})])
            self.assertEqual(masalah, [], benar)

    def test_reputasi_di_luar_rentang_atau_dua_desimal_ditolak(self):
        for salah in (5.1, 0.9, 0, 4.65, 'bagus'):
            *_, masalah = periksa(baris_tempat=[tempat(**{'reputasi (C6, 1–5)': salah})])
            self.assertSatuMasalah(masalah, 'T01', 'reputasi harus')

    def test_benefit_tiga_desimal_diterima_negatif_atau_empat_desimal_ditolak(self):
        t, _, masalah = periksa(baris_tempat=[tempat(**{'benefit_finansial (C5, juta Rp/bulan)': 1.225})])
        self.assertEqual(masalah, [])
        self.assertEqual(t[0]['benefitFinansial'], 1.225)
        for benar in (0, 3.25, None):
            *_, masalah = periksa(baris_tempat=[tempat(**{'benefit_finansial (C5, juta Rp/bulan)': benar})])
            self.assertEqual(masalah, [], benar)
        for salah in (-0.5, 1.2345, 'banyak'):
            *_, masalah = periksa(baris_tempat=[tempat(**{'benefit_finansial (C5, juta Rp/bulan)': salah})])
            self.assertSatuMasalah(masalah, 'T01', 'benefit harus')

    # --- coordinates and bidang
    def test_tempat_dipakai_wajib_punya_koordinat_di_indonesia(self):
        *_, masalah = periksa(baris_tempat=[tempat(**{'latitude (C4)': None})])
        self.assertSatuMasalah(masalah, 'latitude kosong')
        *_, masalah = periksa(baris_tempat=[tempat(**{'longitude (C4)': 'remote'})])
        self.assertSatuMasalah(masalah, 'longitude bukan angka')
        for kolom, nilai in (('latitude (C4)', -11.5), ('latitude (C4)', 6.2), ('longitude (C4)', 94.9), ('longitude (C4)', 141.5), ('latitude (C4)', 51.5)):
            *_, masalah = periksa(baris_tempat=[tempat(**{kolom: nilai})])
            self.assertSatuMasalah(masalah, 'di luar wilayah Indonesia')
        for lat, lon in ((-11, 95), (6, 141), (1.4748, 124.8421)):
            *_, masalah = periksa(baris_tempat=[tempat(**{'latitude (C4)': lat, 'longitude (C4)': lon})])
            self.assertEqual(masalah, [], (lat, lon))

    def test_tempat_dikeluarkan_boleh_tanpa_koordinat(self):
        t, _, masalah = periksa(baris_tempat=[
            tempat(), tempat('T02', status_alternatif='Dikeluarkan', **{'latitude (C4)': 'remote', 'longitude (C4)': None}),
        ])
        self.assertEqual(masalah, [])
        self.assertIsNone(t[1]['lat'])

    def test_bidang_harus_persis_dari_daftar_engine(self):
        for salah in ('Web development', 'Backend', None):
            *_, masalah = periksa(baris_tempat=[tempat(**{'bidang_industri (C2)': salah})])
            self.assertSatuMasalah(masalah, 'T01', 'bidang_industri')

    def test_status_dan_kolom_wajib(self):
        *_, masalah = periksa(baris_tempat=[tempat(status_alternatif='Aktif')])
        self.assertTrue(any('status_alternatif harus' in m for m in masalah), masalah)
        *_, masalah = periksa(baris_tempat=[tempat(lokasi='  ')])
        self.assertSatuMasalah(masalah, 'lokasi kosong')

    def test_semua_masalah_dilaporkan_sekaligus(self):
        *_, masalah = periksa(
            baris_tempat=[tempat(**{'reputasi (C6, 1–5)': 9})],
            baris_kebutuhan=[kebutuhan(level_minimum=None), kebutuhan('KB002', kompetensi='K02', jenis='x', level_minimum=7)],
        )
        self.assertEqual(len(masalah), 4, masalah)


try:
    import openpyxl
except ImportError:  # pragma: no cover
    openpyxl = None


@unittest.skipUnless(openpyxl, 'openpyxl tidak terpasang')
class Konversi(unittest.TestCase):
    def buat_workbook(self, folder, level):
        wb = openpyxl.Workbook()
        ws = wb.active
        ws.title = 'tempat_magang'
        kolom_t = list(tempat().keys())
        ws.append(kolom_t)
        ws.append([tempat()[k] for k in kolom_t])
        ws = wb.create_sheet('kebutuhan_kompetensi')
        kolom_k = list(kebutuhan().keys())
        ws.append(kolom_k)
        ws.append([kebutuhan(level_minimum=level)[k] for k in kolom_k])
        ws = wb.create_sheet('kompetensi')
        ws.append(['kompetensi_id', 'nama_kompetensi'])
        for kid in KOMPETENSI:
            ws.append([kid, f'Kompetensi {kid}'])
        path = os.path.join(folder, 'uji.xlsx')
        wb.save(path)
        return path

    def test_ada_masalah_berarti_tidak_ada_file_yang_ditulis(self):
        with tempfile.TemporaryDirectory() as folder:
            dst = os.path.join(folder, 'dataset.json')
            with self.assertRaises(SystemExit) as keluar:
                x.main(self.buat_workbook(folder, None), dst)
            self.assertIn('KB001', str(keluar.exception.code))
            self.assertFalse(os.path.exists(dst))

    def test_workbook_yang_benar_menghasilkan_dataset(self):
        with tempfile.TemporaryDirectory() as folder:
            dst = os.path.join(folder, 'dataset.json')
            x.main(self.buat_workbook(folder, 3), dst)
            with open(dst, encoding='utf-8') as f:
                data = json.load(f)
            self.assertEqual([k['levelMinimum'] for k in data['kebutuhan']], [3])
            self.assertEqual(len(data['kompetensi']), 21)


if __name__ == '__main__':
    unittest.main()
