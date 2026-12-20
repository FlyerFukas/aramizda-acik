CREATE TYPE "public"."kademe" AS ENUM('fidan', 'cinar');--> statement-breakpoint
CREATE TYPE "public"."duygu_etiketi" AS ENUM('yorgun', 'ofkeli', 'hayal_kirikligi', 'utanmis', 'yalniz', 'kaygili', 'pismanlik');--> statement-breakpoint
CREATE TYPE "public"."engelleme_turu" AS ENUM('engelle', 'sessize_al');--> statement-breakpoint
CREATE TYPE "public"."sikayet_durumu" AS ENUM('beklemede', 'incelendi_kaldi', 'incelendi_gizlendi');--> statement-breakpoint
CREATE TYPE "public"."sikayet_sebebi" AS ENUM('spam', 'hakaret', 'yikici_yanit', 'yanlis_bilgi', 'diger');--> statement-breakpoint
CREATE TABLE "account" (
	"id" text PRIMARY KEY NOT NULL,
	"account_id" text NOT NULL,
	"provider_id" text NOT NULL,
	"user_id" text NOT NULL,
	"access_token" text,
	"refresh_token" text,
	"id_token" text,
	"access_token_expires_at" timestamp,
	"refresh_token_expires_at" timestamp,
	"scope" text,
	"password" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "session" (
	"id" text PRIMARY KEY NOT NULL,
	"expires_at" timestamp NOT NULL,
	"token" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp NOT NULL,
	"ip_address" text,
	"user_agent" text,
	"user_id" text NOT NULL,
	"impersonated_by" text,
	CONSTRAINT "session_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "user" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"email_verified" boolean DEFAULT false NOT NULL,
	"image" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"username" text,
	"display_username" text,
	"role" text,
	"banned" boolean DEFAULT false,
	"ban_reason" text,
	"ban_expires" timestamp,
	CONSTRAINT "user_email_unique" UNIQUE("email"),
	CONSTRAINT "user_username_unique" UNIQUE("username")
);
--> statement-breakpoint
CREATE TABLE "verification" (
	"id" text PRIMARY KEY NOT NULL,
	"identifier" text NOT NULL,
	"value" text NOT NULL,
	"expires_at" timestamp NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "kullanici_profil" (
	"kullanici_kimlik" text PRIMARY KEY NOT NULL,
	"kademe" "kademe" DEFAULT 'fidan' NOT NULL,
	"kademe_tarihi" timestamp with time zone,
	"destek_sayaci" integer DEFAULT 0 NOT NULL,
	"son_aktif" timestamp with time zone DEFAULT now() NOT NULL,
	"olusturma_tarihi" timestamp with time zone DEFAULT now() NOT NULL,
	"guncelleme_tarihi" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "baslik" (
	"kimlik" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"metin" text NOT NULL,
	"slug" text NOT NULL,
	"acan_kullanici_kimlik" text,
	"gonderi_sayisi" integer DEFAULT 0 NOT NULL,
	"son_hareket_tarihi" timestamp with time zone DEFAULT now() NOT NULL,
	"olusturma_tarihi" timestamp with time zone DEFAULT now() NOT NULL,
	"guncelleme_tarihi" timestamp with time zone DEFAULT now() NOT NULL,
	"silinme_tarihi" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "baslik_takip" (
	"baslik_kimlik" uuid NOT NULL,
	"kullanici_kimlik" text NOT NULL,
	"olusturma_tarihi" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "baslik_takip_baslik_kimlik_kullanici_kimlik_pk" PRIMARY KEY("baslik_kimlik","kullanici_kimlik")
);
--> statement-breakpoint
CREATE TABLE "bende" (
	"gonderi_kimlik" uuid NOT NULL,
	"kullanici_kimlik" text NOT NULL,
	"olusturma_tarihi" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "bende_gonderi_kimlik_kullanici_kimlik_pk" PRIMARY KEY("gonderi_kimlik","kullanici_kimlik")
);
--> statement-breakpoint
CREATE TABLE "gonderi" (
	"kimlik" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"baslik_kimlik" uuid NOT NULL,
	"ust_gonderi_kimlik" uuid,
	"yazar_kimlik" text NOT NULL,
	"anonim_mi" boolean DEFAULT true NOT NULL,
	"duygu_etiketi" "duygu_etiketi",
	"tek_cumle" text,
	"govde" text,
	"bende_sayisi" integer DEFAULT 0 NOT NULL,
	"yanit_sayisi" integer DEFAULT 0 NOT NULL,
	"ilk_yanit_zamani" timestamp with time zone,
	"geri_alma_bitis" timestamp with time zone NOT NULL,
	"olusturma_tarihi" timestamp with time zone DEFAULT now() NOT NULL,
	"guncelleme_tarihi" timestamp with time zone DEFAULT now() NOT NULL,
	"silinme_tarihi" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "iyi_geldi" (
	"yanit_kimlik" uuid NOT NULL,
	"veren_kullanici_kimlik" text NOT NULL,
	"alan_kullanici_kimlik" text NOT NULL,
	"olusturma_tarihi" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "iyi_geldi_yanit_kimlik_veren_kullanici_kimlik_pk" PRIMARY KEY("yanit_kimlik","veren_kullanici_kimlik")
);
--> statement-breakpoint
CREATE TABLE "engelleme" (
	"engelleyen_kimlik" text NOT NULL,
	"engellenen_kimlik" text NOT NULL,
	"tur" "engelleme_turu" DEFAULT 'engelle' NOT NULL,
	"olusturma_tarihi" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "engelleme_engelleyen_kimlik_engellenen_kimlik_pk" PRIMARY KEY("engelleyen_kimlik","engellenen_kimlik")
);
--> statement-breakpoint
CREATE TABLE "moderasyon_kaydi" (
	"kimlik" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"moderator_kimlik" text,
	"hedef_tur" text NOT NULL,
	"hedef_kimlik" text NOT NULL,
	"islem" text NOT NULL,
	"gerekce" text,
	"olusturma_tarihi" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sikayet" (
	"kimlik" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"gonderi_kimlik" uuid NOT NULL,
	"sikayet_eden_kimlik" text NOT NULL,
	"sebep" "sikayet_sebebi" NOT NULL,
	"aciklama" text,
	"durum" "sikayet_durumu" DEFAULT 'beklemede' NOT NULL,
	"inceleyen_kimlik" text,
	"inceleme_tarihi" timestamp with time zone,
	"olusturma_tarihi" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "account" ADD CONSTRAINT "account_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session" ADD CONSTRAINT "session_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kullanici_profil" ADD CONSTRAINT "kullanici_profil_kullanici_kimlik_user_id_fk" FOREIGN KEY ("kullanici_kimlik") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "baslik" ADD CONSTRAINT "baslik_acan_kullanici_kimlik_user_id_fk" FOREIGN KEY ("acan_kullanici_kimlik") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "baslik_takip" ADD CONSTRAINT "baslik_takip_baslik_kimlik_baslik_kimlik_fk" FOREIGN KEY ("baslik_kimlik") REFERENCES "public"."baslik"("kimlik") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "baslik_takip" ADD CONSTRAINT "baslik_takip_kullanici_kimlik_user_id_fk" FOREIGN KEY ("kullanici_kimlik") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bende" ADD CONSTRAINT "bende_gonderi_kimlik_gonderi_kimlik_fk" FOREIGN KEY ("gonderi_kimlik") REFERENCES "public"."gonderi"("kimlik") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bende" ADD CONSTRAINT "bende_kullanici_kimlik_user_id_fk" FOREIGN KEY ("kullanici_kimlik") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "gonderi" ADD CONSTRAINT "gonderi_baslik_kimlik_baslik_kimlik_fk" FOREIGN KEY ("baslik_kimlik") REFERENCES "public"."baslik"("kimlik") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "gonderi" ADD CONSTRAINT "gonderi_ust_gonderi_kimlik_gonderi_kimlik_fk" FOREIGN KEY ("ust_gonderi_kimlik") REFERENCES "public"."gonderi"("kimlik") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "gonderi" ADD CONSTRAINT "gonderi_yazar_kimlik_user_id_fk" FOREIGN KEY ("yazar_kimlik") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "iyi_geldi" ADD CONSTRAINT "iyi_geldi_yanit_kimlik_gonderi_kimlik_fk" FOREIGN KEY ("yanit_kimlik") REFERENCES "public"."gonderi"("kimlik") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "iyi_geldi" ADD CONSTRAINT "iyi_geldi_veren_kullanici_kimlik_user_id_fk" FOREIGN KEY ("veren_kullanici_kimlik") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "iyi_geldi" ADD CONSTRAINT "iyi_geldi_alan_kullanici_kimlik_user_id_fk" FOREIGN KEY ("alan_kullanici_kimlik") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "engelleme" ADD CONSTRAINT "engelleme_engelleyen_kimlik_user_id_fk" FOREIGN KEY ("engelleyen_kimlik") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "engelleme" ADD CONSTRAINT "engelleme_engellenen_kimlik_user_id_fk" FOREIGN KEY ("engellenen_kimlik") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "moderasyon_kaydi" ADD CONSTRAINT "moderasyon_kaydi_moderator_kimlik_user_id_fk" FOREIGN KEY ("moderator_kimlik") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sikayet" ADD CONSTRAINT "sikayet_gonderi_kimlik_gonderi_kimlik_fk" FOREIGN KEY ("gonderi_kimlik") REFERENCES "public"."gonderi"("kimlik") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sikayet" ADD CONSTRAINT "sikayet_sikayet_eden_kimlik_user_id_fk" FOREIGN KEY ("sikayet_eden_kimlik") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sikayet" ADD CONSTRAINT "sikayet_inceleyen_kimlik_user_id_fk" FOREIGN KEY ("inceleyen_kimlik") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "account_userId_idx" ON "account" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "session_userId_idx" ON "session" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "verification_identifier_idx" ON "verification" USING btree ("identifier");--> statement-breakpoint
CREATE INDEX "kullanici_profil_son_aktif" ON "kullanici_profil" USING btree ("son_aktif");--> statement-breakpoint
CREATE INDEX "kullanici_profil_kademe" ON "kullanici_profil" USING btree ("kademe");--> statement-breakpoint
CREATE UNIQUE INDEX "baslik_slug_essiz" ON "baslik" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "baslik_son_hareket" ON "baslik" USING btree ("son_hareket_tarihi");--> statement-breakpoint
CREATE INDEX "baslik_takip_kullanici" ON "baslik_takip" USING btree ("kullanici_kimlik");--> statement-breakpoint
CREATE INDEX "bende_kullanici" ON "bende" USING btree ("kullanici_kimlik");--> statement-breakpoint
CREATE INDEX "gonderi_baslik" ON "gonderi" USING btree ("baslik_kimlik","olusturma_tarihi");--> statement-breakpoint
CREATE INDEX "gonderi_ust" ON "gonderi" USING btree ("ust_gonderi_kimlik");--> statement-breakpoint
CREATE INDEX "gonderi_yazar" ON "gonderi" USING btree ("yazar_kimlik");--> statement-breakpoint
CREATE INDEX "gonderi_yanitsiz" ON "gonderi" USING btree ("ilk_yanit_zamani","olusturma_tarihi");--> statement-breakpoint
CREATE INDEX "iyi_geldi_alan" ON "iyi_geldi" USING btree ("alan_kullanici_kimlik");--> statement-breakpoint
CREATE INDEX "engelleme_engellenen" ON "engelleme" USING btree ("engellenen_kimlik");--> statement-breakpoint
CREATE INDEX "moderasyon_kaydi_hedef" ON "moderasyon_kaydi" USING btree ("hedef_tur","hedef_kimlik");--> statement-breakpoint
CREATE INDEX "moderasyon_kaydi_moderator" ON "moderasyon_kaydi" USING btree ("moderator_kimlik","olusturma_tarihi");--> statement-breakpoint
CREATE UNIQUE INDEX "sikayet_essiz" ON "sikayet" USING btree ("gonderi_kimlik","sikayet_eden_kimlik");--> statement-breakpoint
CREATE INDEX "sikayet_gonderi" ON "sikayet" USING btree ("gonderi_kimlik");--> statement-breakpoint
CREATE INDEX "sikayet_durum" ON "sikayet" USING btree ("durum","olusturma_tarihi");