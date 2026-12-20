"use server";

import { headers } from "next/headers";

import { auth } from "@/lib/auth";
import { okumaSiniriTamamMi } from "@/lib/hiz-siniri-anahtar";
import { kisiAra, yaziAra, type KisiSonucu, type YaziSonucu } from "@/lib/sorgular/arama";
import { baslikAra, type BaslikArananSonuc } from "@/lib/sorgular/baslik";

export type AkisAramaSonucu = {
  kisiler: KisiSonucu[];
  basliklar: BaslikArananSonuc[];
  yazilar: YaziSonucu[];
};

const BOS: AkisAramaSonucu = { kisiler: [], basliklar: [], yazilar: [] };

/**
 * ANA SAYFA ARAMA SERIDI (KARARLAR.md 47.1) — yazdikca uc grup sonuc.
 *
 * Okuma ucu ama sinirli: kullanici YAZARKEN kosuyor (istemci 250 ms
 * bekliyor). Oturumluda kisi basina, oturumsuzda IP basina (paylasimli)
 * kova; `okumaSiniriTamamMi` ikisini de yapiyor.
 *
 * Girdi guvenilmez: kirpiliyor, 2-60 karakter disi bos donuyor.
 */
export async function akisAra(hamTerim: string): Promise<AkisAramaSonucu> {
  if (typeof hamTerim !== "string") return BOS;
  const terim = hamTerim.trim().slice(0, 60);
  if (terim.length < 2) return BOS;

  if (!(await okumaSiniriTamamMi())) return BOS;

  const oturum = await auth.api.getSession({ headers: await headers() });
  const izleyen = oturum?.user?.id ?? null;

  const [kisiler, basliklar, yazilar] = await Promise.all([
    kisiAra(terim, izleyen),
    baslikAra(terim, 5),
    yaziAra(terim, izleyen),
  ]);
  return { kisiler, basliklar, yazilar };
}
