import { createNavigation } from "next-intl/navigation";

import { routing } from "./routing";

/**
 * Dil onekini otomatik ekleyen gezinme yardimcilari.
 * next/link yerine BUNLARI kullan — yoksa dil oneki kaybolur.
 */
export const { Link, redirect, usePathname, useRouter, getPathname } = createNavigation(routing);
