-- pg_trgm: benzer baslik aramasinin (KARARLAR.md 14.1 · B1) altyapisi.
-- Indeksten ONCE gelmeli; `gin_trgm_ops` operator sinifi bu eklentiden geliyor.
-- Neon'da eklenti mevcut (surum 1.6), kurulu degildi.
CREATE EXTENSION IF NOT EXISTS pg_trgm;
--> statement-breakpoint
CREATE INDEX "baslik_slug_trgm" ON "baslik" USING gin ("slug" gin_trgm_ops);