/**
 * Data Layer for the seed-demo script: reads only the demo accounts (by email and NIM) and writes a
 * plan in ONE transaction. Every write is addressed by the user_id / mahasiswa_id of a demo account
 * from the plan, so no other account can be touched.
 */

/** Neon can be slow to wake up. */
const BATAS_TRANSAKSI = { maxWait: 15_000, timeout: 60_000 };

export function createSeedDemoRepository(prisma) {
  return {
    /** Reads only. */
    async bacaKeadaan({ emails, nims }) {
      const [users, nimDipakai, kompetensi, roleMahasiswa] = await Promise.all([
        prisma.user.findMany({
          where: { email: { in: emails } },
          include: {
            role: true,
            mahasiswa: { include: { kompetensi_mahasiswa: { include: { kompetensi: { select: { kode_kompetensi: true } } } } } },
          },
        }),
        prisma.mahasiswa.findMany({ where: { nim: { in: nims } }, select: { nim: true, user: { select: { email: true } } } }),
        prisma.kompetensi.findMany({ select: { kompetensi_id: true, kode_kompetensi: true } }),
        prisma.role.findFirst({ where: { nama_role: { equals: 'mahasiswa', mode: 'insensitive' } } }),
      ]);
      return { users, nimDipakai: nimDipakai.map((m) => ({ nim: m.nim, email: m.user.email })), kompetensi, roleMahasiswa };
    },

    /** Writes the plan: new accounts with profile and levels, changed accounts set again. All or nothing. */
    terapkan(rencana, { hashByEmail, kompetensiIdByKode, roleId }) {
      const barisLevel = (akun) =>
        Object.entries(akun.kompetensi).map(([kode, level_penguasaan]) => ({ kompetensi_id: kompetensiIdByKode.get(kode), level_penguasaan }));

      return prisma.$transaction(async (tx) => {
        for (const x of rencana.akun) {
          if (x.aksi === 'buat') {
            await tx.user.create({
              data: {
                email: x.email,
                username: x.akun.username,
                role_id: roleId,
                password: hashByEmail.get(x.email),
                status: 'aktif',
                mahasiswa: { create: { ...x.kolom, kompetensi_mahasiswa: { create: barisLevel(x.akun) } } },
              },
            });
            continue;
          }
          if (x.aksi !== 'ubah') continue;

          const dataUser = Object.fromEntries(x.kolomUser.map((k) => [k.kolom, k.baru]));
          if (x.kataSandiDisetel) dataUser.password = hashByEmail.get(x.email);
          if (Object.keys(dataUser).length > 0) await tx.user.update({ where: { user_id: x.userId }, data: dataUser });

          if (x.mahasiswaId === null) {
            await tx.mahasiswa.create({
              data: { user_id: x.userId, ...x.kolom, kompetensi_mahasiswa: { create: barisLevel(x.akun) } },
            });
            continue;
          }
          if (x.kolomBerubah.length > 0) await tx.mahasiswa.update({ where: { mahasiswa_id: x.mahasiswaId }, data: x.kolom });
          for (const k of x.kompetensiBerubah) {
            const kompetensi_id = kompetensiIdByKode.get(k.kode);
            await tx.kompetensiMahasiswa.upsert({
              where: { mahasiswa_id_kompetensi_id: { mahasiswa_id: x.mahasiswaId, kompetensi_id } },
              update: { level_penguasaan: k.baru },
              create: { mahasiswa_id: x.mahasiswaId, kompetensi_id, level_penguasaan: k.baru },
            });
          }
        }
      }, BATAS_TRANSAKSI);
    },
  };
}
