"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

import type { Duygu, Konu, KunyeDeneme, KunyeSure, KunyeYer } from "@/lib/yapilandirma";

/**
 * Kompozor durumu (KARARLAR.md 6.4 + KANCA-DONGUSU.md 5.4).
 *
 * AYRI SAYFA DEGIL KATMAN: kompozor her ekrandan acilabiliyor ve acilinca
 * kullaniciyi okudugu yerden koparmiyor. Durumu global tutmamizin sebebi bu —
 * akistan da, baslik sayfasindan da ayni katman aciliyor.
 *
 * TASLAK KAYBOLMUYOR: yazilanlar tarayicida saklaniyor. Kullanici sekmeyi
 * kapatip geri gelse bile metni duruyor. Utanc aninda yazilmis bir metni
 * kaybettirmek, bu urunde en pahali hatalardan biri.
 *
 * `acikMi` KALICI DEGIL: sayfa yenilendiginde kompozor kendiliginden acilmaz —
 * kullanicinin istemedigi bir anda yazma ekraniyla karsilasmasi baski yaratir.
 */

/** Tek kaynak `DUYGULAR` (KARARLAR.md 44.4). */
export type DuyguEtiketi = Duygu;

/** Bir hikayede en fazla bu kadar duygu (KARARLAR.md 47.4). */
export const EN_FAZLA_DUYGU = 3;

type Taslak = {
  baslikMetni: string;
  /**
   * Oneri panelinden VAR OLAN bir baslik secildiyse onun kimligi
   * (KARARLAR.md 14.1 · B1).
   *
   * ⚠️ BASLIK METNI ELLE DEGISTIRILDIGINDE NULL'A DUSMEK ZORUNDA.
   * Yoksa kullanici "Mülakattan elendim"i secip sonra metni "Staj
   * bulamiyorum" yapsa gonderi hala mulakat basligina duserdi — ekranda
   * yazan seyle kaydedilen sey ayrisirdi. Temizleme `taslakGuncelle`
   * icinde, tek yerde yapiliyor.
   */
  secilenBaslikKimlik: string | null;
  /**
   * Secilen duygular, secim sirasiyla (KARARLAR.md 47.4). En fazla
   * `EN_FAZLA_DUYGU`; ilki gonderinin ana duygusu olarak yaziliyor.
   */
  duygular: DuyguEtiketi[];
  /**
   * YENI BASLIK acilirken secilen konu (KARARLAR.md 32.1).
   *
   * ⚠️ `secilenBaslikKimlik` DOLUYKEN ANLAMSIZ ve kompozor o durumda alani
   * hic gostermiyor: konu BASLIGIN ozelligi, gonderinin degil. Mevcut bir
   * basliga yazan kisi onun konusunu miras aliyor ve kendisine hicbir yeni
   * soru sorulmuyor.
   *
   * Sunucu da ayni kurali uyguluyor: baslik zaten varsa bu deger GOZ ARDI
   * ediliyor (`eylemler/gonderi.ts`). Yani taslakta kalmis eski bir secim
   * mevcut bir basligin konusunu degistiremiyor.
   */
  konu: Konu | null;
  tekCumle: string;
  govde: string;
  /** KARARLAR.md 9.4: VARSAYILAN ACIK. */
  anonimMi: boolean;
  /** 67.1: yaziya ozel imza; bos = "anonim". Yalniz anonimde gonderiliyor. */
  rumuz: string;
  /** 67.2: kunye, sabit listeden; bos dize = secilmedi. */
  kunyeSure: KunyeSure | "";
  kunyeYer: KunyeYer | "";
  kunyeYil: string;
  /** 76: kacinci denemeydi; bos dize = secilmedi. */
  kunyeDeneme: KunyeDeneme | "";
};

const BOS_TASLAK: Taslak = {
  baslikMetni: "",
  secilenBaslikKimlik: null,
  duygular: [],
  konu: null,
  tekCumle: "",
  govde: "",
  anonimMi: true,
  rumuz: "",
  kunyeSure: "",
  kunyeYer: "",
  kunyeYil: "",
  kunyeDeneme: "",
};

type KompozorDurumu = {
  acikMi: boolean;
  taslak: Taslak;
  ac: (baslikMetni?: string, baslikKimlik?: string) => void;
  kapat: () => void;
  taslakGuncelle: (parca: Partial<Taslak>) => void;
  taslakTemizle: () => void;
};

export const useKompozor = create<KompozorDurumu>()(
  persist(
    (set) => ({
      acikMi: false,
      taslak: BOS_TASLAK,

      /**
       * ⚠️ BASLIK SAYFASINDAN ACILIRKEN KIMLIK DE TASINIYOR.
       *
       * Once yalnizca METIN veriliyordu ve `gonderi.ts` onu `slugYap` ile
       * sluga cevirip esliyordu. Bu `slug === slugYap(metin)` varsayimina
       * dayaniyor ve o varsayim garantili DEGIL (KARARLAR.md 23.5).
       *
       * Bozuldugunda sonuc olculdu: kullanici "Bölümümü sevmiyorum"
       * sayfasindan yaziyor, gonderisi AYNI ADI TASIYAN YENI bir basliga
       * dusuyor. Iki baslik da dusuk sayaçta kaliyor, "Bunu yasayan N kisi"
       * cumlesi ikiye bolunuyor — urunun tek isi.
       *
       * Kullanici o basligin sayfasinda; hangi basliga yazdigi tartismasiz.
       */
      ac: (baslikMetni, baslikKimlik) =>
        set((durum) => ({
          acikMi: true,
          taslak: baslikMetni
            ? { ...durum.taslak, baslikMetni, secilenBaslikKimlik: baslikKimlik ?? null }
            : durum.taslak,
        })),

      kapat: () => set({ acikMi: false }),

      /**
       * ⚠️ BASLIK METNI DEGISINCE SECIM DUSUYOR — tek istisna, secimin
       * kendisinin de kimligi birlikte gondermesi.
       *
       * Kural burada, cagri yerlerinde degil: kompozorde baslik alanina her
       * dokunusta `secilenBaslikKimlik: null` yazmayi hatirlamak gerekseydi,
       * ileride eklenecek ikinci bir cagri yerinde unutulur ve hata SESSIZ
       * olurdu (ekranda bir baslik, veritabaninda baskasi).
       */
      taslakGuncelle: (parca) =>
        set((durum) => {
          const baslikDegisti =
            parca.baslikMetni !== undefined && parca.baslikMetni !== durum.taslak.baslikMetni;
          const secimGeldi = parca.secilenBaslikKimlik !== undefined;

          return {
            taslak: {
              ...durum.taslak,
              ...parca,
              secilenBaslikKimlik: secimGeldi
                ? parca.secilenBaslikKimlik!
                : baslikDegisti
                  ? null
                  : durum.taslak.secilenBaslikKimlik,
            },
          };
        }),

      /**
       * YALNIZCA taslagi temizler; acik/kapali durumuna DOKUNMAZ.
       *
       * Once ikisini birden yapiyordu ve kompozor kapanmiyordu: paylasimdan
       * sonra `acikMi` false oluyor ama "Paylasildi" ekrani goruntulendigi
       * icin katman acik kaliyordu — iki ayri kaynak ayni seyi kontrol
       * ediyordu. Acik/kapali tek yerden yonetiliyor artik.
       */
      taslakTemizle: () => set({ taslak: BOS_TASLAK }),
    }),
    {
      name: "aramizda-taslak",
      // Yalnizca taslak saklaniyor; `acikMi` bilerek disarida.
      partialize: (durum) => ({ taslak: durum.taslak }),
      /**
       * 47.4: tek duygudan (`duygu`) coklu duyguya (`duygular`). Tarayicida
       * kalmis eski taslak KAYBOLMASIN: secilmis duygu dizinin ilk elemani
       * oluyor. Utanc aninda yazilmis bir taslagi silmek bu urunde en pahali
       * hatalardan biri (bu dosyanin ust yorumu).
       */
      version: 2,
      migrate: (kalici, surum) => {
        const eski = kalici as { taslak?: Partial<Taslak> & { duygu?: DuyguEtiketi | null } };
        if (surum < 1 && eski?.taslak) {
          const { duygu, ...kalan } = eski.taslak;
          return { taslak: { ...BOS_TASLAK, ...kalan, duygular: duygu ? [duygu] : [] } };
        }
        // 67: rumuz ve kunye alanlari eklendi; eski taslak bos degerlerle tamamlaniyor.
        if (surum < 2 && eski?.taslak) {
          return { taslak: { ...BOS_TASLAK, ...eski.taslak } };
        }
        return kalici as { taslak: Taslak };
      },
    },
  ),
);
