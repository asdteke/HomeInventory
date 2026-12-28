<h1 align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="client/public/brand/logo-full-dark.svg" />
    <img src="client/public/brand/logo-full-light.svg" alt="HomeInventory" width="380" />
  </picture>
</h1>

<p align="center">
  <strong>Evde ne nerede, hep bil.</strong><br/>
  Kendi bilgisayarında ya da sunucunda çalışan, sana özel ev envanteri. Tek başına da kullanılır, ev halkıyla da.
</p>

<p align="center">
  <a href="#özellikler">Özellikler</a> ·
  <a href="#kurulum">Kurulum</a> ·
  <a href="#güvenlik">Güvenlik</a> ·
  <a href="#belgeler">Belgeler</a>
</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/screenshot-inventory-dark.png" />
    <img src="docs/assets/screenshot-inventory.png" alt="Eşyaların fotoğraflarıyla envanter" width="100%" />
  </picture>
</p>

<p align="center">
  <a href="https://github.com/asdteke/HomeInventory/releases"><img src="https://img.shields.io/github/v/release/asdteke/HomeInventory?color=111827" alt="Latest release" /></a>
  <a href="https://github.com/asdteke/HomeInventory/actions/workflows/ci.yml"><img src="https://github.com/asdteke/HomeInventory/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-111827" alt="MIT license" /></a>
</p>

<p align="center">
  <a href="README.md">English</a> ·
  <a href="README.tr.md">Türkçe</a> ·
  <a href="README.de.md">Deutsch</a> ·
  <a href="README.es.md">Español</a> ·
  <a href="README.ar.md">العربية</a>
</p>

**3.0 ile gelenler:** webde, telefonda ve masaüstünde baştan tasarlanan arayüz, hızlı ekleme, değer raporu ve silinen eşyayı 30 gün içinde geri alma. Mevcut verilerin olduğu gibi kalır. [Değişikliklere bak](CHANGELOG.md)

## Özellikler

- **Bul:** Adına ya da odasına göre ara, barkodu okut ya da kutunun, rafın üstündeki QR etiketini tara.
- **Hızlı ekle:** Fotoğrafını çek, bütün listeyi yapıştır ya da çok sayıda fotoğraf seçip sırayla adlandır.
- **Kutular:** Hangi kutuda ne var, kutu nerede duruyor kaydet; üstüne QR etiketi bas.
- **Evini paylaş:** Ortak eşyaları evdeki herkes görür. Özel olarak işaretlediğin yalnız sende kalır.
- **Ödünç:** Neyin kimde olduğunu ve ne zaman döneceğini gör.
- **Hatırlatmalar:** Garanti bitişi, son kullanma tarihi, azalan stok ve düzenli bakım. Alışveriş listesi de var.
- **Değer raporu:** Kayıtlı fiyatları odalara göre toplar. Yazdırabilir ya da tablo olarak indirebilirsin.
- **Geri al:** Silinen eşya, fotoğrafları ve geçmişiyle birlikte 30 gün içinde geri gelir.
- **Kişisel Kasa:** Kimlik, tapu ve erişim kodu gibi kayıtlar gönderilmeden önce tarayıcında şifrelenir.
- **Yedekler:** Sunucu veritabanını her gün kendiliğinden yedekler. Dışa aktardığın dosyayı parolayla koruyabilirsin.

Tarayıcıda çalışır, telefona uygulama gibi kurulur. Açık ve koyu teması, 100'den fazla dili var. En çok gözden geçirilenler İngilizce ve Türkçe.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/screenshot-phone-dark.png" />
    <img src="docs/assets/screenshot-phone.png" alt="Telefonda ana sayfa, envanter ve eşya ekranı" width="86%" />
  </picture>
</p>

<p align="center">
  <img src="docs/assets/screenshot-report.png" alt="Odalara göre değer raporu" width="49%" />
  <img src="docs/assets/screenshot-box-detail.png" alt="Bir kutunun içindekiler" width="49%" />
</p>

<details>
<summary>Diğer ekran görüntüleri</summary>

<br/>

<p align="center">
  <img src="docs/assets/screenshot-landing.png" alt="Tanıtım sayfası" width="82%" />
</p>
<p align="center">
  <img src="docs/assets/screenshot-boxes.png" alt="Kutular" width="82%" />
</p>
<p align="center">
  <img src="docs/assets/screenshot-borrow.png" alt="Ödünç Merkezi" width="82%" />
</p>
<p align="center">
  <img src="docs/assets/screenshot-vault.png" alt="Kişisel Kasa" width="82%" />
</p>
<p align="center">
  <img src="docs/assets/screenshot-categories.png" alt="Kategoriler" width="82%" />
</p>

</details>

## Kurulum

### Masaüstü uygulaması

Kendi bilgisayarında çalıştırmanın en kolay yolu.

1. [Sürümler](https://github.com/asdteke/HomeInventory/releases) sayfasından sistemine uygun paketi indir: macOS için `.dmg`, Windows için `.exe` ya da `.msi`, Linux için `.AppImage`, `.deb` ya da `.rpm`.
2. Uygulamayı aç ve HomeInventory'yi kur. İlk kurulum internet bağlantısı ister.
3. HomeInventory'yi başlat. Telefonunda kullanmak için aynı ağdayken QR kodunu tara.

Ayrıntılar [masaüstü uygulaması kılavuzunda](GUI_LAUNCHER.tr.md).

### Docker

```bash
curl -O https://raw.githubusercontent.com/asdteke/HomeInventory/main/docker-compose.yml
touch .env  # isteğe bağlı ayarlar, bkz. .env.example
mkdir -p secrets
docker run --rm --user "$(id -u):$(id -g)" -v "$PWD/secrets:/secrets" \
  ghcr.io/asdteke/homeinventory:latest node scripts/setup.mjs --docker --out /secrets
docker compose up -d
```

Ardından `http://localhost:3001` adresini aç. İmaj amd64, arm64 ve armv7 üzerinde çalışır. Alan adı, ters vekil sunucu ve güncelleme için [Docker kılavuzuna](DOCKER.md) bak.

### Kaynak koddan

Node.js 22.24.0 veya üstü, npm 9 veya üstü ve Git gerekir.

```bash
git clone https://github.com/asdteke/HomeInventory.git
cd HomeInventory
npm run install-all
npm run setup
```

`npm run setup`, `.env` dosyasını oluşturur ve anahtarları güçlü rastgele değerlerle doldurur. Var olanların üzerine yazmaz.

Kendi bilgisayarında çalıştırmak için `.env` içinde şunları ayarla:

```env
NODE_ENV=development
PORT=3001
SITE_URL=http://localhost:5173
```

Sonra uygulamayı başlat. Arayüz `http://localhost:5173`, API `http://localhost:3001` adresinde açılır.

```bash
npm run dev
```

Canlı kullanım için `SITE_URL` değerine kendi adresini, `NODE_ENV` değerine `production` yaz; sonra derleyip başlat:

```bash
npm run build
npm start
```

> **Şifreleme anahtarını yedekle.** Docker'da `secrets/` klasöründedir. Kaynak koddan kurulumda `.env` içindeki `APP_ENCRYPTION_KEY` ve `APP_ENCRYPTION_KEY_ID` değerleridir. Anahtar olmadan şifreli veriler ve fotoğraflar kurtarılamaz.

## Güvenlik

- Hassas envanter, hesap ve profil alanları kaydedilmeden önce AES-256-GCM ile şifrelenir.
- Fotoğraflar da şifrelenir; içlerindeki konum ve kamera bilgileri silinir.
- Üyeler yalnız üyesi oldukları evleri görür.
- Girişte geçiş anahtarı, iki adımlı doğrulama, güvenilen cihazlar ve kurtarma anahtarı kullanılabilir. Google ile giriş isteğe bağlıdır.

> **Sunucu neyi okuyabilir:** ana envanter anahtarı sunucuda durur, yani sunucuyu işleten kişi envanteri çözebilir. Onun da erişmemesi gereken kayıtlar için Kişisel Kasa'yı kullan.

Güvenlik açığı bildirmek için [SECURITY.md](SECURITY.md), verilerin nasıl işlendiği için [gizlilik politikası](PRIVACY.md).

## Belgeler

- [DOCKER.md](DOCKER.md): Docker, ters vekil sunucu, yedekleme ve güncelleme
- [GUI_LAUNCHER.tr.md](GUI_LAUNCHER.tr.md): masaüstü uygulaması
- [README_ENVIRONMENT_SETUP.md](README_ENVIRONMENT_SETUP.md): ayarlar ve gizli anahtarlar
- [CHANGELOG.md](CHANGELOG.md): sürüm geçmişi
- [ROADMAP.md](ROADMAP.md): sırada ne var
- [CONTRIBUTING.md](CONTRIBUTING.md): nasıl katkı verilir
- [CODE_SIGNING.md](CODE_SIGNING.md): kod imzalama politikası

React, Express ve SQLite ile yazıldı.

## Katkı

Issue ve pull request'ler açık. Büyük bir değişiklik için önce issue aç.

## Lisans

[MIT](LICENSE). HomeInventory bağımsız bir açık kaynak projesidir; benzer adlı hiçbir ürün ya da şirketle bağlantısı yoktur.
