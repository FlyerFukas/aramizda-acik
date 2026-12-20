import "server-only";
import { createSign } from "node:crypto";

/**
 * Google Search Console okuyucu (KARARLAR.md 73.7).
 *
 * Yonetim paneline "Google'da gorunurluk" verisi: tiklama, gosterim, marka
 * aramalari, en cok gosterilen sorgular ve sayfalar, site haritasi durumu.
 *
 * ⚠️ KULLANICIYI IZLEMIYOR. Veri Google'in kendi arama istatistigi; sitede
 * hicbir kod calismiyor, gizlilik metnindeki soz bozulmuyor.
 *
 * Kimlik: Google Cloud servis hesabi, YALNIZ OKUMA kapsami. Anahtar
 * `GSC_SERVIS_HESABI` ortam degiskeninde (indirilen JSON'in tamami ya da
 * base64'u). Sohbete, koda, depoya YAZILMAZ; Furkan Vercel'e kendisi ekler.
 * Paket yok: JWT `node:crypto` ile imzalaniyor (googleapis ~100 MB).
 */

const MULK = "sc-domain:aramizdakalsin.app";
const KAPSAM = "https://www.googleapis.com/auth/webmasters.readonly";
const API = `https://searchconsole.googleapis.com/webmasters/v3/sites/${encodeURIComponent(MULK)}`;

/** Marka aramasi: Turkce klavyeli ve klavyesiz yazilislar (73.3). */
export const MARKA_DESENI = "aram[ıi]zda ?kals[ıi]n|aramizdakalsin";

type ServisHesabi = { client_email: string; private_key: string };

/**
 * Ortam degiskenini cozer; JSON ya da base64 JSON kabul eder. Yoksa null.
 *
 * ⚠️ PANELE YAPISTIRMA HATALARINA DAYANIKLI (19 Kasim, canlida yasandi:
 * yerelde calisan anahtar Vercel'de "okunamadi" dedi). Bas/son bosluk ve
 * gorunmez BOM, degeri saran tirnak, metin olarak kacislanmis JSON
 * ("{\"type\":...}") ve `\\n` kalmis ozel anahtar duzeltiliyor. Cozulemezse
 * hata mesaji anahtarin ICERIGINI degil yalniz BICIMINI soyler.
 */
export function servisHesabiOku(ham = process.env.GSC_SERVIS_HESABI): ServisHesabi | null {
  let metin = (ham ?? "").replace(/^﻿/, "").trim();
  if (!metin) return null;

  // Tirnakla sarilmis ya da metin olarak kacislanmis JSON.
  if (/^["'][\s\S]*["']$/.test(metin)) {
    try {
      const ic = JSON.parse(metin.startsWith("'") ? `"${metin.slice(1, -1)}"` : metin);
      if (typeof ic === "string") metin = ic.trim();
    } catch {
      metin = metin.slice(1, -1).trim();
    }
  }

  if (!metin.startsWith("{")) metin = Buffer.from(metin, "base64").toString("utf8").trim();

  let j: Partial<ServisHesabi>;
  try {
    j = JSON.parse(metin) as Partial<ServisHesabi>;
  } catch {
    throw new Error(
      `JSON degil (uzunluk ${metin.length}, ilk karakter ${JSON.stringify(metin[0])})`,
    );
  }
  if (!j.client_email || !j.private_key) {
    throw new Error(
      `eksik alan: ${["client_email", "private_key"].filter((a) => !j[a as keyof ServisHesabi]).join(", ")}`,
    );
  }
  return { client_email: j.client_email, private_key: j.private_key.replace(/\\n/g, "\n") };
}

function b64url(veri: string | Buffer): string {
  return Buffer.from(veri).toString("base64url");
}

async function erisimJetonu(hesap: ServisHesabi): Promise<string> {
  const simdi = Math.floor(Date.now() / 1000);
  const govde = `${b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }))}.${b64url(
    JSON.stringify({
      iss: hesap.client_email,
      scope: KAPSAM,
      aud: "https://oauth2.googleapis.com/token",
      iat: simdi,
      exp: simdi + 3600,
    }),
  )}`;
  const imza = createSign("RSA-SHA256").update(govde).sign(hesap.private_key);
  const yanit = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: `${govde}.${b64url(imza)}`,
    }),
    cache: "no-store",
  });
  if (!yanit.ok) throw new Error(`jeton alinamadi (${yanit.status})`);
  return ((await yanit.json()) as { access_token: string }).access_token;
}

export type Toplam = { tiklama: number; gosterim: number; oran: number; sira: number };
export type Satir = Toplam & { anahtar: string };

type HamSatir = {
  keys?: string[];
  clicks: number;
  impressions: number;
  ctr: number;
  position: number;
};

function satira(h: HamSatir): Satir {
  return {
    anahtar: h.keys?.[0] ?? "",
    tiklama: h.clicks,
    gosterim: h.impressions,
    oran: h.ctr,
    sira: h.position,
  };
}

const BOS: Toplam = { tiklama: 0, gosterim: 0, oran: 0, sira: 0 };

/** YYYY-AA-GG, UTC. */
function gun(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/**
 * Donem: Search Console verisi ~2 gun gecikmeli; bitis bugunden 2 gun once,
 * 28 gunluk pencere, karsilastirma icin onceki 28 gun.
 */
export function donemler(bugun = new Date()) {
  const bitis = new Date(bugun.getTime() - 2 * 86_400_000);
  const baslangic = new Date(bitis.getTime() - 27 * 86_400_000);
  const oncekiBitis = new Date(baslangic.getTime() - 86_400_000);
  const oncekiBaslangic = new Date(oncekiBitis.getTime() - 27 * 86_400_000);
  return {
    simdi: { startDate: gun(baslangic), endDate: gun(bitis) },
    onceki: { startDate: gun(oncekiBaslangic), endDate: gun(oncekiBitis) },
  };
}

export type SiteHaritasi = {
  adres: string;
  sonOkuma: string | null;
  gonderilen: number;
  hata: number;
  uyari: number;
  bekliyor: boolean;
};

export type Gorunurluk =
  | { durum: "bagli-degil" }
  | { durum: "hata"; neden: "bozuk-anahtar" | "yetki" | "ulasilamadi" }
  | {
      durum: "tamam";
      donem: { startDate: string; endDate: string };
      simdi: Toplam;
      onceki: Toplam;
      marka: Toplam;
      sorgular: Satir[];
      sayfalar: Satir[];
      haritalar: SiteHaritasi[];
    };

/** Yonetim paneli icin tek cagri. Hata FIRLATMAZ: durum olarak doner. */
export async function aramaGorunurlugu(): Promise<Gorunurluk> {
  let hesap: ServisHesabi | null;
  try {
    hesap = servisHesabiOku();
  } catch (e) {
    // Yalniz bicim bilgisi; anahtarin icerigi gunluge yazilmaz.
    console.error(
      "[arama-konsolu] GSC_SERVIS_HESABI okunamadi:",
      e instanceof Error ? e.message : e,
    );
    return { durum: "hata", neden: "bozuk-anahtar" };
  }
  if (!hesap) return { durum: "bagli-degil" };

  try {
    const jeton = await erisimJetonu(hesap);
    const basliklar = { Authorization: `Bearer ${jeton}`, "Content-Type": "application/json" };
    const { simdi, onceki } = donemler();

    const sorgu = async (govde: object): Promise<Satir[]> => {
      const y = await fetch(`${API}/searchAnalytics/query`, {
        method: "POST",
        headers: basliklar,
        body: JSON.stringify(govde),
        cache: "no-store",
      });
      if (y.status === 403) throw new Error("yetki");
      if (!y.ok) throw new Error(`sorgu ${y.status}`);
      return (((await y.json()) as { rows?: HamSatir[] }).rows ?? []).map(satira);
    };

    const markaSuzgeci = {
      dimensionFilterGroups: [
        { filters: [{ dimension: "query", operator: "includingRegex", expression: MARKA_DESENI }] },
      ],
    };

    const [t1, t0, mk, sorgular, sayfalar, harita] = await Promise.all([
      sorgu({ ...simdi }),
      sorgu({ ...onceki }),
      sorgu({ ...simdi, ...markaSuzgeci }),
      sorgu({ ...simdi, dimensions: ["query"], rowLimit: 10 }),
      sorgu({ ...simdi, dimensions: ["page"], rowLimit: 10 }),
      fetch(`${API}/sitemaps`, { headers: basliklar, cache: "no-store" }).then((y) =>
        y.ok ? y.json() : { sitemap: [] },
      ) as Promise<{ sitemap?: HamHarita[] }>,
    ]);

    return {
      durum: "tamam",
      donem: simdi,
      simdi: t1[0] ?? BOS,
      onceki: t0[0] ?? BOS,
      marka: mk[0] ?? BOS,
      sorgular,
      sayfalar,
      haritalar: (harita.sitemap ?? []).map(haritaya),
    };
  } catch (e) {
    const yetki = e instanceof Error && e.message === "yetki";
    console.error("[arama-konsolu]", e);
    return { durum: "hata", neden: yetki ? "yetki" : "ulasilamadi" };
  }
}

type HamHarita = {
  path: string;
  lastDownloaded?: string;
  isPending?: boolean;
  errors?: string | number;
  warnings?: string | number;
  contents?: { submitted?: string | number }[];
};

function haritaya(h: HamHarita): SiteHaritasi {
  return {
    adres: h.path,
    sonOkuma: h.lastDownloaded ?? null,
    gonderilen: (h.contents ?? []).reduce((t, c) => t + Number(c.submitted ?? 0), 0),
    hata: Number(h.errors ?? 0),
    uyari: Number(h.warnings ?? 0),
    bekliyor: Boolean(h.isPending),
  };
}
