# spk-rekomendasi-tempat-magang-topsis-cga

## Akun demo

Empat akun mahasiswa untuk mencoba sistem (misalnya saat sesi SUS). Ini **bukan data responden**.

| Email | Persona |
|---|---|
| demo-web@demo.local | Web Development, domisili Manado |
| demo-data@demo.local | Data Science, domisili Jakarta Selatan |
| demo-jaringan@demo.local | Jaringan Komputer, domisili Manado |
| demo-pemula@demo.local | Pemula, minat Mobile Development, domisili Manado |

Kata sandi keempat akun: `DemoMagang2026`

- Nama setiap akun diawali "Contoh –" dan NIM-nya diawali `DEMO-`. Keluarkan akun-akun ini dari analisis SUS.
- Profilnya ada di `server/src/config/akunDemo.js`.
- Membuat atau memulihkan akun demo (dijalankan dari folder `server/`):

  ```
  npm run seed-demo            # hanya menampilkan ringkasan, tidak menulis apa pun
  npm run seed-demo -- --ya    # menulis, dalam satu transaksi
  ```

  Akun yang sudah ada diperbarui, tidak dibuat ganda. Akun lain, tempat magang, kebutuhan kompetensi, kriteria dan bobot tidak disentuh.
- Skrip ini menolak berjalan di produksi (`NODE_ENV=production`) dan terhadap database yang bukan di laptop ini (misalnya Neon), kecuali `SEED_AKUN_DEMO=ya`, karena kata sandinya tertulis di sini.
- Akun demo bisa dihapus setelah penelitian dengan `npm run hapus-akun`.
- Kata sandi administrator **tidak** ditulis di sini. Kata sandi itu hanya ada di `server/.env` (`SEED_PASSWORD_ADMIN`) dan dipasang oleh `npm run seed`.
