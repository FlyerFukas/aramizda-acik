import { toNextJsHandler } from "better-auth/next-js";

import { auth } from "@/lib/auth";

/**
 * better-auth HTTP uc noktasi.
 *
 * Kayit, giris, cikis, e-posta dogrulama, parola sifirlama — hepsi buradan
 * geciyor. Yol `/api/auth/*`.
 *
 * DIL ONEKI YOK: `next.config.ts` yeniden yazma kurallari `api` ile baslayan
 * yollari disarida birakiyor (KARARLAR.md 50.3), yoksa istekler
 * `/tr/api/auth/...` adresine yazilir ve auth hicbir zaman calismaz.
 */
export const { GET, POST } = toNextJsHandler(auth.handler);
