import { describe, expect, it } from "vitest";

import { slugYap, slugYolu, yoldanKimlik } from "@/lib/slug";

describe("slugYap", () => {
  it("Turkce harfleri ASCII'ye cevirir", () => {
    expect(slugYap("Yazılım Mühendisliği")).toBe("yazilim-muhendisligi");
  });

  it("buyuk I ve noktali i'yi ayirt eder", () => {
    expect(slugYap("İstanbul Işık")).toBe("istanbul-isik");
  });

  it("noktalama ve fazla bosluklari temizler", () => {
    expect(slugYap("  Şirket: 2026 raporu!  ")).toBe("sirket-2026-raporu");
  });

  it("sembolleri Turkce karsiligiyla degistirir", () => {
    expect(slugYap("Kâr & Zarar")).toBe("kar-ve-zarar");
    expect(slugYap("%20 zam")).toBe("yuzde-20-zam");
  });

  it("Kiril, Arap ve Yunan alfabesini cevirir", () => {
    expect(slugYap("Привет мир")).toBe("privet-mir");
    expect(slugYap("Γειά σου κόσμε")).toBe("geia-soy-kosme");
  });

  it("cevrilemeyen alfabede bos doner", () => {
    expect(slugYap("你好世界")).toBe("");
    expect(slugYap("こんにちは")).toBe("");
  });
});

describe("slugYolu", () => {
  it("slug ve kimligi birlestirir", () => {
    expect(slugYolu("Yazılım Mühendisliği", "k1a2b3c")).toBe("yazilim-muhendisligi--k1a2b3c");
  });

  it("cevrilemeyen alfabede yalnizca kimlik doner", () => {
    expect(slugYolu("你好世界", "k1a2b3c")).toBe("k1a2b3c");
  });

  it("bos baslikta yalnizca kimlik doner", () => {
    expect(slugYolu("   ", "k1a2b3c")).toBe("k1a2b3c");
  });

  it("cok uzun basligi kirpar ve sondaki tireyi birakmaz", () => {
    const yol = slugYolu("a".repeat(200), "k1");
    expect(yol).toBe(`${"a".repeat(80)}--k1`);
  });
});

describe("yoldanKimlik", () => {
  it("kimligi cikarir", () => {
    expect(yoldanKimlik("yazilim-muhendisligi--k1a2b3c")).toBe("k1a2b3c");
  });

  it("slugsuz yolda kimligin kendisini doner", () => {
    expect(yoldanKimlik("k1a2b3c")).toBe("k1a2b3c");
  });

  it("slug icinde tire varsa sonuncuyu esas alir", () => {
    expect(yoldanKimlik("cok-uzun-baslik-metni--k1a2b3c")).toBe("k1a2b3c");
  });
});
