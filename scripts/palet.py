"""
Renk paleti ve kontrast olcer — "Pul ve Mektup" kimligi (KARARLAR.md 66).

Calistir:
    py scripts/palet.py          # iki kip, tum ciftler; esik altini isaretler
    py scripts/palet.py --css    # globals.css'e yapistirilacak token bloklarini basar

⚠️ TEK KAYNAK BURASI. Bir degeri elle degistireceksen ONCE burada degistir,
`--css` ile yeniden bas, sonra olc. Zemine dokunan her karar o zemindeki TUM
ciftleri yeniden olcmeli (41.1 dersi).

Dort rol (arastirma Yon 1):
    kagit    85  gri kagit zemin, bej degil
    murekkep 53  metin VE birincil eylem
    nar      32  YALNIZCA "Ben de", serit izi, marka isareti; yuzeyin %10'u alti (72)
    pul     256  pul mavisi: baglanti, odak, ikinci renk

Olcum WCAG 2 bagil parlaklik; sRGB disi degerler kanal kanal kirpilir
(tarayicinin yaptigi gibi), olculen oran ekrandakiyle ayni.
"""
import math
import sys


def dogrusal(L, C, H):
    h = math.radians(H)
    a, b = C * math.cos(h), C * math.sin(h)
    l_ = L + 0.3963377774 * a + 0.2158037573 * b
    m_ = L - 0.1055613458 * a - 0.0638541728 * b
    s_ = L - 0.0894841775 * a - 1.2914855480 * b
    l, m, s = l_**3, m_**3, s_**3
    return (
        4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
        -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
        -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s,
    )


def Y(c):
    r, g, b = [max(0.0, min(1.0, v)) for v in dogrusal(*c)]
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def oran(a, b):
    y1, y2 = Y(a), Y(b)
    return (max(y1, y2) + 0.05) / (min(y1, y2) + 0.05)


def gamut_disi(c):
    return any(v < -0.002 or v > 1.002 for v in dogrusal(*c))


def fmt(c):
    L, C, H = c
    return f"oklch({L:g} {C:g} {H:g})"


KIREMIT, PUL, KAGIT = 24, 256, 85  # KIREMIT = nar ici (72.6)

# ── KAGIT (acik, VARSAYILAN) — 66 ───────────────────────────────────────────
# Arastirma Yon 1 "Pul ve Mektup": gri kagit, murekkep, kiremit tek rolde,
# pul mavisi ikinci renk. Hex kaynaklari referans/tasarim-arastirmasi-2026-11.md.
ACIK = {
    "background": (0.944, 0.009, KAGIT),  # #EFECE6 gri kagit, bej degil
    "foreground": (0.223, 0.01, 53),  # #1F1A17 murekkep
    "card": (0.962, 0.007, KAGIT),  # levha: zeminden yalniz bir ton acik
    "popover": (0.975, 0.006, KAGIT),
    # Birincil eylem MUREKKEP, turuncu degil: kiremit yuzeyin %10'unu gecmesin.
    "primary": (0.223, 0.01, 53),
    "primary-foreground": (0.962, 0.007, KAGIT),
    "secondary": (0.905, 0.01, KAGIT),
    "secondary-foreground": (0.27, 0.012, 53),
    "muted": (0.905, 0.01, KAGIT),
    "muted-foreground": (0.49, 0.016, 60),  # #6B625B'den bir ton koyu: soluk zeminde 4.5
    "accent": (0.9, 0.018, PUL),
    "accent-foreground": (0.33, 0.06, PUL),
    "destructive": (0.40, 0.13, 15),  # koyu bordo: nar icinden ayrik (72.6)
    "border": (0.86, 0.01, KAGIT),
    "input": (0.6, 0.012, 60),
    "ring": (0.386, 0.065, PUL),
    "renk-baglanti": (0.386, 0.065, PUL),  # #2C4566 pul mavisi
    "renk-bende": (0.498, 0.168, KIREMIT),  # #AE2A30 nar ici (72.6)
    "renk-bende-zemin": (0.93, 0.03, 26),
    "renk-muhur": (0.498, 0.168, KIREMIT),  # basili "Ben de" murekkebi
    "renk-muhur-metin": (0.99, 0.004, KAGIT),
    "renk-pul": (0.386, 0.065, PUL),
    "renk-pembe-yuzey": (0.903, 0.028, 34),  # #F1D9D3 toz pembe (72.2)
}

# ── GECE KIPI (koyu, istege bagli) — kagit gece lambasi altinda ─────────────
KOYU = {
    "background": (0.205, 0.008, 60),
    "foreground": (0.93, 0.009, KAGIT),
    "card": (0.235, 0.009, 60),
    "popover": (0.25, 0.01, 60),
    "primary": (0.93, 0.009, KAGIT),
    "primary-foreground": (0.205, 0.008, 60),
    "secondary": (0.285, 0.01, 60),
    "secondary-foreground": (0.93, 0.009, KAGIT),
    "muted": (0.285, 0.01, 60),
    "muted-foreground": (0.74, 0.014, 70),
    "accent": (0.32, 0.04, PUL),
    "accent-foreground": (0.93, 0.009, KAGIT),
    "destructive": (0.80, 0.10, 18),  # acik mercan: gece narindan ayrik (72.6)
    "border": (0.32, 0.01, 60),
    "input": (0.56, 0.012, 60),
    "ring": (0.78, 0.07, PUL),
    "renk-baglanti": (0.8, 0.07, PUL),
    "renk-bende": (0.666, 0.152, 28),  # #E26A5E gece nari (72.6)
    "renk-bende-zemin": (0.26, 0.045, 28),
    "renk-muhur": (0.666, 0.152, 28),
    "renk-muhur-metin": (0.18, 0.02, 40),
    "renk-pul": (0.8, 0.07, PUL),
    "renk-pembe-yuzey": (0.272, 0.027, 30),  # #33221F (72.2)
}

# Duygu yayi (33.2): ayni L/C, yalnizca hue. 63: ofke 25->15 (kordan uzak),
# minnettar 85->105 (isiktan uzak). Kroma acikta 0.155->0.13: turuncu
# dunyada duygular "bagirmasin", bilgi olarak kalsin.
DUYGU_HUE = {
    "ofkeli": 15, "utanmis": 355, "pismanlik": 320, "hayal-kirikligi": 290,
    "yalniz": 260, "yorgun": 230, "kaygili": 195, "minnettar": 105,
    "umutlu": 140, "rahatlamis": 165, "kararsiz": 260,
}


def duygular(mod):
    t = {}
    for ad, h in DUYGU_HUE.items():
        k = 0.2 if ad == "kararsiz" else 1.0
        if mod == "acik":
            t[f"duygu-{ad}"] = (0.45, round(0.13 * k, 3), h)
            t[f"duygu-{ad}-zemin"] = (0.94, round(0.035 * k, 3), h)
        else:
            t[f"duygu-{ad}"] = (0.86, round(0.1 * k, 3), h)
            t[f"duygu-{ad}-zemin"] = (0.27, round(0.045 * k, 3), h)
    return t


CIFTLER = [
    # (on, arka, esik, aciklama)
    ("foreground", "background", 4.5, "metin / zemin"),
    ("foreground", "card", 4.5, "metin / kart"),
    ("muted-foreground", "background", 4.5, "soluk metin / zemin"),
    ("muted-foreground", "card", 4.5, "soluk metin / kart"),
    ("muted-foreground", "muted", 4.5, "soluk metin / soluk zemin"),
    ("primary-foreground", "primary", 4.5, "birincil dugme"),
    ("primary", "background", 3.0, "birincil dugme / zemin (1.4.11)"),
    ("secondary-foreground", "secondary", 4.5, "ikincil"),
    ("accent-foreground", "accent", 4.5, "vurgu"),
    ("renk-baglanti", "background", 4.5, "baglanti / zemin"),
    ("renk-baglanti", "card", 4.5, "baglanti / kart"),
    ("renk-bende", "renk-bende-zemin", 4.5, "ben de / kendi zemini"),
    ("renk-bende", "background", 4.5, "ben de / zemin"),
    ("renk-muhur-metin", "renk-muhur", 4.5, "basili ben de (muhur)"),
    ("renk-muhur", "background", 3.0, "muhur / zemin (1.4.11)"),
    ("renk-pul", "background", 4.5, "pul mavisi / zemin"),
    ("foreground", "renk-pembe-yuzey", 4.5, "metin / toz pembe"),
    ("renk-bende", "renk-pembe-yuzey", 4.5, "nar / toz pembe"),
    # 72.7: "Ben de" dedigin yazinin zemini toz pembe; kartin butun metni bunun ustunde.
    ("muted-foreground", "renk-pembe-yuzey", 4.5, "soluk metin / toz pembe"),
    ("renk-pul", "renk-pembe-yuzey", 4.5, "kunye / toz pembe"),
    ("renk-baglanti", "renk-pembe-yuzey", 4.5, "baglanti / toz pembe"),
    ("renk-muhur", "renk-pembe-yuzey", 3.0, "muhur / toz pembe (1.4.11)"),
    ("input", "background", 3.0, "girdi siniri (1.4.11)"),
    ("input", "card", 3.0, "girdi siniri / kart"),
    ("ring", "background", 3.0, "odak halkasi"),
    ("destructive", "background", 4.5, "yikici metin"),
]


def olc():
    hata = 0
    for mod, t in (("acik", ACIK), ("koyu", KOYU)):
        t = {**t, **duygular(mod)}
        print(f"\n== {mod} ==")
        for on, arka, esik, ad in CIFTLER:
            r = oran(t[on], t[arka])
            isaret = "  " if r >= esik else "XX"
            hata += r < esik
            print(f"{isaret} {r:5.2f} (>= {esik})  {ad}")
        for ad in DUYGU_HUE:
            r = oran(t[f"duygu-{ad}"], t[f"duygu-{ad}-zemin"])
            isaret = "  " if r >= 4.5 else "XX"
            hata += r < 4.5
            print(f"{isaret} {r:5.2f} (>= 4.5)  duygu {ad}")
            # 65.5: rozet artik zeminsiz, sozcuk dogrudan zemin/kartta.
            # 72.7: "Ben de" denen yazinin zemini toz pembe; duygu sozcugu onun da ustunde.
            for yuzey in ("background", "card", "renk-pembe-yuzey"):
                r = oran(t[f"duygu-{ad}"], t[yuzey])
                hata += r < 4.5
                if r < 4.5:
                    print(f"XX {r:5.2f} (>= 4.5)  duygu {ad} / {yuzey}")
        disarida = [k for k, v in t.items() if gamut_disi(v)]
        if disarida:
            print("   sRGB disi (bilgi):", ", ".join(disarida))
    print(f"\nEsik alti cift: {hata}")
    return hata


def css():
    for sec, mod, t in ((":root", "acik", ACIK), (".dark", "koyu", KOYU)):
        t = {**t, **duygular(mod)}
        print(f"{sec} {{")
        for k, v in t.items():
            print(f"  --{k}: {fmt(v)};")
        print("}")


if __name__ == "__main__":
    if "--css" in sys.argv:
        css()
    else:
        sys.exit(1 if olc() else 0)
