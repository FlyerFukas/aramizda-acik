# Aramızda Kalsın

<p align="center">
  <img src=".github/kapak.gif" alt="Bu ay üçüncü ret cevabını alan birinin anonim paylaşımı ve altına gelen dört ben de" width="100%">
</p>

[English](README.md)

**Olmayan şeyleri anonim yazabildiğin ve "ben de" cevabını duyduğun bir yer.** Canlı: [aramizdakalsin.app](https://aramizdakalsin.app)

Özgeçmişe iyi giden şeyler yazılır. Burası kalanlar için: alınmadığın iş, kaldığın sınav, yürümeyen plan. Adını göstermeden yazabilirsin, okuyanlar "ben de" der ya da kendi hikâyesini anlatır.

## Çalıştırmak

Node 22, pnpm ve [Neon](https://neon.tech) üzerinde bir Postgres veritabanı gerekiyor.

```bash
git clone https://github.com/FlyerFukas/between-us-app.git
cd between-us-app
pnpm install
cp .env.example .env.local     # veritabanı ve oturum değerlerini doldur
pnpm db:migrate
pnpm tohum                     # örnek başlıklar ve hikâyeler
pnpm dev                       # http://localhost:3300
```

Geliştirme için ayrı bir veritabanı kullan. `pnpm tohum` eski örnek başlıkları, altlarına yazılanlarla birlikte siler.

## Bu kopya hakkında

Canlı projenin temizlenmiş kopyası. Kullanıcı verisi, iç notlar ve uyarlanmış bir hikâye dizisi burada yok. Birim testleri `pnpm test` ile çalışır (403 test). Güvenlik açığı bulursan issue açmak yerine [bana yaz](https://www.linkedin.com/in/furkanakduman/).

## Lisans

Kişisel kullanım, araştırma ve eğitim ücretsiz ([PolyForm Noncommercial 1.0.0](LICENSE)). Ticari kullanım için [COMMERCIAL.md](COMMERCIAL.md).
