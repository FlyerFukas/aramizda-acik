ALTER TABLE "kullanici_profil" ADD COLUMN "saat_dilimi" text;--> statement-breakpoint
ALTER TABLE "kullanici_profil" ADD COLUMN "anonim_varsayilan" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "kullanici_profil" ADD COLUMN "proaktif_bildirim" boolean DEFAULT true NOT NULL;