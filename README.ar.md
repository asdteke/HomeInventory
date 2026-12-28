<div dir="rtl">

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="client/public/brand/logo-full-dark.svg" />
    <img src="client/public/brand/logo-full-light.svg" alt="HomeInventory Logo" width="420" />
  </picture>
</p>

<h1 align="center">HomeInventory</h1>

<!-- Release status: v3.0.0 release line. -->

<p align="center">
  <strong>جرد منزلي خاص وقابل للاستضافة الذاتية للمنازل المشتركة.</strong><br/>
  إدارة العناصر والضمانات والمستندات والإعارات والسجلات الشخصية الحساسة من تطبيق React هادئ.
</p>

<p align="center">
  <a href="README.md">English</a> ·
  <a href="README.tr.md">Türkçe</a> ·
  <a href="README.de.md">Deutsch</a> ·
  <a href="README.es.md">Español</a> ·
  <a href="README.ar.md">العربية</a>
</p>

<p align="center">
  <img src="https://img.shields.io/github/stars/asdteke/HomeInventory?style=for-the-badge&logo=github&color=f4c542" alt="GitHub stars" />
  <img src="https://img.shields.io/github/last-commit/asdteke/HomeInventory?style=for-the-badge&color=2f6f55" alt="Last commit" />
  <img src="https://github.com/asdteke/HomeInventory/actions/workflows/ci.yml/badge.svg" alt="CI status" />
  <img src="https://img.shields.io/badge/security-AES--256--GCM-2f6f55?style=for-the-badge" alt="AES-256-GCM encryption" />
  <img src="https://img.shields.io/badge/PWA-ready-334155?style=for-the-badge" alt="PWA ready" />
  <img src="https://img.shields.io/badge/Docker-supported-2496ED?style=for-the-badge&logo=docker&logoColor=white" alt="Docker supported" />
  <img src="https://img.shields.io/badge/license-MIT-111827?style=for-the-badge" alt="MIT license" />
</p>

<p align="center">
  <a href="#المعاينة">المعاينة</a> ·
  <a href="#لماذا-homeinventory">لماذا</a> ·
  <a href="#الميزات">الميزات</a> ·
  <a href="#الأمان--الخصوصية">الأمان</a> ·
  <a href="#البدء-السريع">البدء السريع</a> ·
  <a href="#التوثيق">التوثيق</a> ·
  <a href="CHANGELOG.md">Changelog</a> ·
  <a href="ROADMAP.md">Roadmap</a>
</p>

---

## المعاينة

<p align="center">
  <img src="docs/assets/screenshot-landing.png" alt="معاينة صفحة HomeInventory الرئيسية" width="82%" />
</p>

<details>
<summary><strong>لقطات إضافية: المخزون، الصناديق، محتويات الصندوق، مركز الإعارة، الخزنة الشخصية، الفئات</strong></summary>

<br/>

<p align="center">
  <img src="docs/assets/screenshot-inventory.png" alt="شاشة الجرد" width="82%" />
</p>
<p align="center">
  <img src="docs/assets/screenshot-boxes.png" alt="شاشة الصناديق" width="82%" />
</p>
<p align="center">
  <img src="docs/assets/screenshot-box-detail.png" alt="شاشة محتويات الصندوق" width="82%" />
</p>
<p align="center">
  <img src="docs/assets/screenshot-borrow.png" alt="شاشة مركز الإعارة" width="82%" />
</p>
<p align="center">
  <img src="docs/assets/screenshot-vault.png" alt="شاشة الخزنة الشخصية" width="82%" />
</p>
<p align="center">
  <img src="docs/assets/screenshot-categories.png" alt="شاشة الفئات" width="82%" />
</p>

</details>

HomeInventory صُمم للعائلات وزملاء السكن والمنازل الصغيرة التي تحتاج إلى جرد عملي من دون تحويل السجلات الخاصة إلى جدول مشترك.

> [!NOTE]
> **الإصدار v3.0.0 هو خط الإصدار الحالي.** الواجهة جديدة بالكامل على الويب والهاتف وتطبيق سطح المكتب. يمكن استعادة العناصر المحذوفة خلال 30 يوماً، وتقبل الإضافة السريعة قائمة ملصقة أو مجموعة صور، ويجمع تقرير القيمة ممتلكاتك حسب الغرف. تبقى بياناتك الحالية كما هي.

## لماذا HomeInventory

- **منزل واحد وعدة أشخاص:** أنشئ منزلاً أو انضم إلى منزل، بدّل المنزل النشط، واجعل الجرد المشترك محصوراً بالأعضاء الصحيحين.
- **سجلات عناصر حقيقية:** الصور، الغرف، المواقع، الفئات، الكميات، تواريخ الضمان، بيانات الفواتير، الملاحظات والمرفقات.
- **عميل مدعوم بـ TypeScript:** تعمل واجهة React الآن على قاعدة TypeScript/Vite لتحسين ملاحظات المحرر، وثقة refactor، وفحوصات وقت البناء.
- **مكان أفضل للبيانات الحساسة:** يحافظ Personal Vault على السجلات الخاصة جداً بعيداً عن البحث والتعاون العادي داخل المنزل.
- **عثور سريع في الحياة اليومية:** البحث، مسح الباركود، ملصقات QR، وشاشات مناسبة للجوال عندما تكون أمام الرف مباشرة.
- **جاهز للاستضافة الذاتية:** يتضمن Express وSQLite ودعم Docker وتوثيق البيئة وتدفقات تحميل الأسرار للإنتاج.

## الميزات

| المجال | ما يغطيه |
| --- | --- |
| الجرد | العناصر، الصور، الغرف، الفئات، المواقع، الكميات، وبيانات الضمان والفواتير |
| الصناديق | صناديق مشتركة أو شخصية، إسناد عنصر واحد أو عدة عناصر، صور بالكاميرا أو المعرض، اختيار الغرفة وإنشاء الموقع ضمن التدفق نفسه، نقل وحذف محميان، وطباعة ملصقات QR |
| المنازل المشتركة | إنشاء المنازل، الانضمام عبر تدفقات الوصول، تبديل المنزل النشط، وحصر البيانات حسب العضوية |
| Borrow Center | سجلات الإعارة الواردة والصادرة والنشطة مع حالات طلب واضحة |
| Personal Vault | تدفق vault مشفر من جهة العميل للهويات ومستندات الملكية ورموز الوصول والملاحظات الحساسة |
| قائمة التسوق | عناصر يدوية ومرتبطة بالجرد، سجل للعناصر المكتملة، واقتراحات عند انخفاض المخزون |
| الصيانة الذكية | مهام عناية متكررة، مؤشرات تأخر، وحساب تلقائي لتاريخ الاستحقاق التالي |
| الملصقات والمسح | مسح الباركود، ملصقات QR للعناصر، والوصول السريع من الجوال |
| النسخ الاحتياطي والاستعادة | تصدير واستيراد قياسي أو كامل للمالك فقط مع تشفير بعبارة مرور، وبيانات الصناديق وإسناد العناصر وحالة الأرشفة، وتغطية اختيارية للوسائط والمرفقات |
| النسخ الاحتياطي التلقائي للخادم | لقطات SQLite مجدولة للمسؤول فقط (يوميًا افتراضيًا مع الاحتفاظ بآخر 7) مع التنزيل والرفع واستعادة موثّقة تُطبَّق عند إعادة التشغيل التالية بعد أخذ نسخة أمان؛ راجع [DOCKER.md](DOCKER.md#backup) |
| المصادقة والاسترداد | JWT وGoogle OAuth والتحقق بالبريد وTOTP 2FA والأجهزة الموثوقة ومفاتيح الاسترداد |
| Desktop Launcher | واجهة Tauri اختيارية للإعداد المحلي، فحص الاعتماديات، تشغيل/إيقاف الملفات الشخصية، النسخ الاحتياطي، السجلات، منافذ ثابتة أو عشوائية، الوصول عبر QR/LAN، و[HTTPS محلي اختياري لكاميرا الجوال](docs/offline-mobile-https.md) |
| التدويل | أكثر من 100 حزمة لغة للواجهة مع fallback وفحوصات تحقق آلية |

## الأمان & الخصوصية

- **تشفير AES-256-GCM** يحمي بيانات الجرد والمصادقة والملف الشخصي الحساسة قبل كتابتها إلى القرص أو SQLite.
- **معالجة وسائط مشفرة** تزيل بيانات الصور الوصفية وتخزن blobs محمية بدلاً من الرفعات الخام.
- **تفويض محصور بالمنزل** يحد الغرف والفئات والعناصر والوسائط والنسخ الاحتياطية بعضوية المنزل النشط.
- **خصوصية مستقلة للصناديق والعناصر** تسمح للصندوق المشترك باحتواء عناصر خاصة لكل عضو من دون كشفها في عروض الجرد العادية، بينما تبقى الصناديق الشخصية ومواقعها الدقيقة مرئية لمنشئها فقط.
- **فصل Personal Vault** يبقي السجلات الأكثر حساسية خارج تدفقات الجرد المشتركة المعتادة.
- **تحديد المعدل وتحصين مسارات المصادقة** يقللان مخاطر القوة الغاشمة وإساءة الاستخدام في تسجيل الدخول والنسخ الاحتياطي والنقاط التفاعلية.

> [!IMPORTANT]
> يستخدم HomeInventory تشفيراً قوياً من جهة الخادم، لكن مفتاح تشفير الجرد الرئيسي ما يزال يُدار بواسطة الخادم. يمكن للمشغّل الذي يملك وصولاً إلى قاعدة البيانات وأسرار التشغيل فك بيانات الجرد المحمية. استخدم Personal Vault للسجلات التي تحتاج إلى فصل أقوى عن تدفقات المنزل المشتركة.

## المعمارية

<div dir="ltr">

```text
React SPA (Vite, PWA, Tailwind)
        |
        v
Express API (JWT, OAuth, rate limiting)
        |
        v
SQLite storage + encrypted media
```

</div>

## التقنيات

| الخلفية | الواجهة الأمامية |
| --- | --- |
| Node.js, Express, better-sqlite3 | React 19, Vite, Tailwind CSS |
| JWT, bcrypt, Passport Google OAuth 2.0 | React Router v8, react-i18next |
| Helmet, express-rate-limit, i18next | Lucide React, html5-qrcode |
| Sharp وتخزين وسائط مشفر | واجهة متجاوبة وجاهزة PWA |

## البدء السريع

اختر طريقة الإعداد الأنسب لتدفق عملك:

### الخيار A: Desktop GUI Launcher

للاستخدام المحلي أو الاستضافة الذاتية، يستطيع Desktop GUI Launcher التحقق من الاعتماديات، إعداد بيئة محلية، عزل قاعدة البيانات والرفعات لكل ملف شخصي، وتشغيل خدمات الواجهة والخلفية من نافذة واحدة.

1. **تنزيل:** انتقل إلى [GitHub Releases](https://github.com/asdteke/HomeInventory/releases) ونزّل حزمة launcher المناسبة لنظامك (`.dmg` لـ macOS، و`.exe`/`.msi` لـ Windows، و`.AppImage`/`.deb`/`.rpm` لـ Linux).
2. **تثبيت وفتح:** ثبّت التطبيق وشغّله.
3. **تشغيل:** اضغط **Launch HomeInventory**. يتحقق launcher من المنافذ، ويشغّل API والواجهة، ثم يعرض الرابط المحلي ورمز QR للأجهزة على نفس الشبكة.

لتفاصيل العزل والإعدادات المتقدمة، راجع [GUI_LAUNCHER.md](GUI_LAUNCHER.md).

---

### الخيار B: إعداد الطرفية

#### المتطلبات

- Node.js 22.24.0+
- npm 9+
- Git

#### 1. تثبيت الاعتماديات

<div dir="ltr">

```bash
git clone https://github.com/asdteke/HomeInventory.git
cd HomeInventory
npm run install-all
```

</div>

#### 2. إنشاء ملف البيئة المحلي

<div dir="ltr">

```bash
npm run setup
```

</div>

ينشئ هذا الأمر الملف `.env` من `.env.example` (إن لم يكن موجوداً) ويملأ `JWT_SECRET` و`APP_ENCRYPTION_KEY` و`APP_ENCRYPTION_KEY_ID` بقيم عشوائية قوية، ولا يستبدل أي قيمة موجودة. للتطوير المحلي، اضبط أيضاً:

<div dir="ltr">

```env
NODE_ENV=development
PORT=3001
SITE_URL=http://localhost:5173
```

</div>

> [!WARNING]
> احتفظ بنسخة احتياطية من `APP_ENCRYPTION_KEY` و`APP_ENCRYPTION_KEY_ID`: لا يمكن استعادة البيانات المشفرة، بما فيها الصور، من دونهما.
>
> تفضّل الطريقة اليدوية؟ استخدم `openssl rand -hex 32` لقيمة `JWT_SECRET` و`openssl rand -base64 32` لقيمة `APP_ENCRYPTION_KEY`.

#### 3. تشغيل التطبيق

<div dir="ltr">

```bash
npm run dev
```

</div>

- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:3001`

#### 4. بناء الإنتاج

<div dir="ltr">

```bash
npm run build
npm start
```

</div>

---

### الخيار C: إعداد Docker

انشر HomeInventory من الصورة الجاهزة، دون الحاجة إلى نسخ الكود المصدري أو البناء محلياً:

<div dir="ltr">

```bash
curl -O https://raw.githubusercontent.com/asdteke/HomeInventory/main/docker-compose.yml
touch .env  # optional settings, see .env.example
mkdir -p secrets
docker run --rm --user "$(id -u):$(id -g)" -v "$PWD/secrets:/secrets" \
  ghcr.io/asdteke/homeinventory:latest node scripts/setup.mjs --docker --out /secrets
docker compose up -d
```

</div>

يسحب Compose الصورة `ghcr.io/asdteke/homeinventory:latest` وهي أحدث إصدار (لمعماريات amd64 وarm64 وarmv7). ينشئ سطر `docker run` ملفات الأسرار الثلاثة في `secrets/` دون استبدال الملفات الموجودة. احتفظ بنسخة احتياطية منها، إذ لا يمكن استعادة البيانات المشفرة من دون مفتاح التشفير.

للتكوين المتقدم، reverse proxy، ونشر الإنتاج، راجع [DOCKER.md](DOCKER.md).

## التوثيق

- [DOCKER.md](DOCKER.md): Docker وreverse proxy والاستضافة الذاتية
- [GUI_LAUNCHER.md](GUI_LAUNCHER.md): إعداد Desktop GUI Launcher، تفاصيل العزل، ودليل التطوير
- [README_ENVIRONMENT_SETUP.md](README_ENVIRONMENT_SETUP.md): متغيرات البيئة وإدارة الأسرار
- [CONTRIBUTING.md](CONTRIBUTING.md): إرشادات المساهمة
- [SECURITY.md](SECURITY.md): عملية الإبلاغ عن الثغرات
- [CHANGELOG.md](CHANGELOG.md): تاريخ الإصدارات وملاحظات الترقية
- [ROADMAP.md](ROADMAP.md): اتجاه المشروع قصير المدى

Topics المقترحة على GitHub للمشرفين: `home-inventory`, `self-hosted`, `inventory-management`, `household`, `pwa`, `sqlite`, `express`, `react`, `docker`, `privacy`, `qr-code`, `barcode`, `2fa`.

## ملاحظة حول اللغات

يأتي المنتج مع **أكثر من 100 حزمة لغة قابلة للاختيار للواجهة**. الإنجليزية والتركية هما أكثر لغات المنتج مراجعة؛ ويمكن للغات الأخرى استخدام fallback لكل مفتاح عند نقص الترجمة.

## المساهمة

نرحب بالـ issues وpull requests. للتغييرات الكبيرة، افتح issue أولاً حتى تبقى الإضافة متوافقة مع نموذج الأمان، ونطاق المنزل، وبنية الترجمة.

## ملاحظة قانونية

HomeInventory مشروع مفتوح المصدر ومستقل. لا يرتبط بأي منتج تجاري أو شركة تستخدم اسماً مشابهاً، ولا يمثلها أو يحصل على دعم منها.

## الرخصة

MIT. راجع [LICENSE](LICENSE).

</div>
