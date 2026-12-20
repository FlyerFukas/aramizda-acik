CREATE TYPE "public"."konu_turu" AS ENUM('okul', 'kariyer', 'para', 'aile', 'iliskiler', 'arkadaslik', 'saglik', 'sehir', 'gelecek');--> statement-breakpoint
ALTER TABLE "kullanici_profil" ADD COLUMN "universite" text;--> statement-breakpoint
ALTER TABLE "baslik" ADD COLUMN "konu" "konu_turu";--> statement-breakpoint
CREATE INDEX "baslik_konu_hareket" ON "baslik" USING btree ("konu","son_hareket_tarihi");