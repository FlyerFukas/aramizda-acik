import { gununSorusunuYaz } from "@/lib/gunun-sorusu";

/**
 * Gunun sorusu — Vercel Cron ucu (KARARLAR.md 42.2, `vercel.json`).
 *
 * ⚠️ YALNIZCA CRON. Vercel, `CRON_SECRET` tanimliysa cron isteklerine
 * `Authorization: Bearer <CRON_SECRET>` basligini kendisi ekliyor. Baslik
 * tutmuyorsa 401; degisken hic yoksa 500 — acik bir uc birakmak yerine
 * calismamak.
 */
export const dynamic = "force-dynamic";

export async function GET(istek: Request) {
  const gizli = process.env.CRON_SECRET;
  if (!gizli) return Response.json({ hata: "CRON_SECRET tanimli degil" }, { status: 500 });
  if (istek.headers.get("authorization") !== `Bearer ${gizli}`) {
    return Response.json({ hata: "yetkisiz" }, { status: 401 });
  }

  const sonuc = await gununSorusunuYaz();
  return Response.json(sonuc);
}
