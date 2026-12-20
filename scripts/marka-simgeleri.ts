/**
 * Marka simgelerini VEKTORDEN uretir (KARARLAR.md 39).
 *
 * Calistir:  pnpm marka:simgeler
 *
 *   src/app/apple-icon.png   180x180 — iPhone ana ekrani
 *   src/app/favicon.ico      16 + 32 + 48 — `/favicon.ico` isteyen her sey
 *   marka/uygulama-ikonu-1024.png  1024 — magaza ve pazarlama kaynagi (78)
 *
 * ⚠️ NEDEN TASARIMCININ PNG'SI KUCULTULMUYOR. `marka/uygulama-ikonu-1024.png`
 * 1024'ten 16'ya inerken iki cubuk bulaniklasip tek lekeye donusuyor.
 * Vektorden her boyut ayri cizilince kenarlar piksele oturuyor. Geometri
 * TEK KAYNAKTAN geliyor: `MARKA_YOLLARI` (Marka.tsx).
 *
 * ⚠️ `apple-icon` KOSESIZ VE OPAK. iOS koseleri kendisi yuvarliyor; saydam
 * piksel birakilirsa onlari SIYAHA boyuyor.
 *
 * Cizici olarak Playwright'in Chromium'u kullaniliyor — projede zaten var
 * (e2e), ek bir resim kutuphanesi getirmemek icin.
 */
import { writeFileSync } from "node:fs";

import { chromium } from "@playwright/test";

import { MARKA_YOLLARI } from "../src/bilesenler/Marka";

const ZEMIN = "#AE2A30"; // nar ici, KARARLAR.md 72.6
const KAGIT = "#EFECE6"; // isaret kagit renginde (78)

/**
 * Isaretin kutusu (78, tek kabuk) 32 birimlik karede 23.2 x 28.2;
 * merkezi (16, 16.3): tac 2.2'den, kabuk 30.4'e iniyor.
 * `oran`: isaretin UZUN kenarinin kanvasa orani.
 *   0.60 — uygulama ikonu: iOS/Android maskesinin guvenli alani
 *   0.78 — sekme simgesi: 16 pikselde her piksel lazim
 */
function simgeSvg(boyut: number, oran: number, koseOrani: number): string {
  const kanvas = 28.2 / oran;
  const ox = 16 - kanvas / 2;
  const oy = 16.3 - kanvas / 2;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${boyut}" height="${boyut}" ` +
    `viewBox="${ox} ${oy} ${kanvas} ${kanvas}">` +
    `<rect x="${ox}" y="${oy}" width="${kanvas}" height="${kanvas}" ` +
    `rx="${koseOrani * kanvas}" fill="${ZEMIN}"/>` +
    MARKA_YOLLARI.map((d) => `<path d="${d}" fill="${KAGIT}"/>`).join("") +
    `</svg>`
  );
}

/**
 * ICO kabi: 6 baytlik baslik + her goruntu icin 16 baytlik dizin girdisi +
 * PNG verileri. Modern tarayicilarin hepsi ICO icinde PNG okuyor.
 */
function icoPaketle(pngler: Array<{ boyut: number; veri: Buffer }>): Buffer {
  const baslik = Buffer.alloc(6);
  baslik.writeUInt16LE(0, 0); // ayrilmis
  baslik.writeUInt16LE(1, 2); // tur: simge
  baslik.writeUInt16LE(pngler.length, 4);

  let konum = 6 + pngler.length * 16;
  const dizin = pngler.map(({ boyut, veri }) => {
    const g = Buffer.alloc(16);
    g.writeUInt8(boyut >= 256 ? 0 : boyut, 0);
    g.writeUInt8(boyut >= 256 ? 0 : boyut, 1);
    g.writeUInt8(0, 2); // renk sayisi
    g.writeUInt8(0, 3); // ayrilmis
    g.writeUInt16LE(1, 4); // duzlem
    g.writeUInt16LE(32, 6); // bit derinligi
    g.writeUInt32LE(veri.length, 8);
    g.writeUInt32LE(konum, 12);
    konum += veri.length;
    return g;
  });

  return Buffer.concat([baslik, ...dizin, ...pngler.map((p) => p.veri)]);
}

async function ana() {
  const tarayici = await chromium.launch();
  const sayfa = await tarayici.newPage({ deviceScaleFactor: 1 });

  async function ciz(svg: string, boyut: number, saydam: boolean): Promise<Buffer> {
    await sayfa.setViewportSize({ width: boyut, height: boyut });
    await sayfa.setContent(
      `<html><body style="margin:0;background:transparent">${svg}</body></html>`,
    );
    return sayfa.locator("svg").screenshot({ omitBackground: saydam });
  }

  const apple = await ciz(simgeSvg(180, 0.6, 0), 180, false);
  writeFileSync("src/app/apple-icon.png", apple);
  console.log(`  ✓ src/app/apple-icon.png (180, ${apple.length} bayt)`);

  const buyuk = await ciz(simgeSvg(1024, 0.6, 0), 1024, false);
  writeFileSync("marka/uygulama-ikonu-1024.png", buyuk);
  console.log(`  ✓ marka/uygulama-ikonu-1024.png (1024, ${buyuk.length} bayt)`);

  const pngler = [];
  for (const boyut of [16, 32, 48]) {
    pngler.push({ boyut, veri: await ciz(simgeSvg(boyut, 0.78, 0.22), boyut, true) });
  }
  const ico = icoPaketle(pngler);
  writeFileSync("src/app/favicon.ico", ico);
  console.log(`  ✓ src/app/favicon.ico (16/32/48, ${ico.length} bayt)`);

  await tarayici.close();
}

void ana();
