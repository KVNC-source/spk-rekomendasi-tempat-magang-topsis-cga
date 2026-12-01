-- Reputasi (C6) is a company rating with one decimal (4.6), and benefit (C5) can need three
-- decimals of a million rupiah (1.225 = Rp 1.225.000). Widening keeps every existing value.

-- AlterTable
ALTER TABLE "tempat_magang" ALTER COLUMN "benefit_finansial" SET DATA TYPE DECIMAL(9,3),
ALTER COLUMN "reputasi" SET DATA TYPE DECIMAL(2,1);
