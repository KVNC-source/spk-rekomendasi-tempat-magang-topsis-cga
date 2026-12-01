/**
 * Data Layer for the impor-dataset script: reads what the plan needs, and writes a plan in ONE
 * transaction. The only place that talks to Prisma for it.
 */

/** Neon can be slow to wake up; a whole dataset is a few hundred statements. */
const BATAS_TRANSAKSI = { maxWait: 15_000, timeout: 120_000 };

export function createImporDatasetRepository(prisma) {
  return {
    /** Reads only. */
    async bacaKeadaan() {
      const [tempat, kompetensi, kriteria, hasil, pilihan] = await Promise.all([
        prisma.tempatMagang.findMany({
          include: { kebutuhan_kompetensi: { include: { kompetensi: { select: { kode_kompetensi: true } } } } },
        }),
        prisma.kompetensi.findMany(),
        prisma.kriteriaTopsis.findMany(),
        prisma.hasilRekomendasi.findMany({ select: { sidik_data: true } }),
        prisma.pilihan.findMany({ select: { tempat_magang: { select: { kode_tempat: true } } } }),
      ]);
      return { tempat, kompetensi, kriteria, hasil, pilihan };
    },

    /** Writes the plan: new tempat with their kebutuhan, changed columns, replaced kebutuhan. All or nothing. */
    terapkan(rencana, kompetensiIdByKode) {
      const barisKebutuhan = (kebutuhan) =>
        kebutuhan.map((k) => ({
          kompetensi_id: kompetensiIdByKode.get(k.kompetensi),
          level_minimum: k.levelMinimum,
          is_mandatory: k.wajib,
        }));

      return prisma.$transaction(async (tx) => {
        for (const t of rencana.tambah) {
          await tx.tempatMagang.create({
            data: { kode_tempat: t.kode, ...t.kolom, kebutuhan_kompetensi: { create: barisKebutuhan(t.kebutuhan) } },
          });
        }
        for (const t of rencana.ubah) {
          if (t.kolomBerubah.length > 0) {
            await tx.tempatMagang.update({ where: { tempat_id: t.tempatId }, data: t.kolom });
          }
          if (t.kebutuhanBerubah) {
            await tx.kebutuhanKompetensi.deleteMany({ where: { tempat_id: t.tempatId } });
            await tx.kebutuhanKompetensi.createMany({
              data: barisKebutuhan(t.kebutuhan).map((k) => ({ ...k, tempat_id: t.tempatId })),
            });
          }
        }
      }, BATAS_TRANSAKSI);
    },
  };
}
