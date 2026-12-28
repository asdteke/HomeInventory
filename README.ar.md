<div dir="rtl">

<h1 align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="client/public/brand/logo-full-dark.svg" />
    <img src="client/public/brand/logo-full-light.svg" alt="HomeInventory" width="380" />
  </picture>
</h1>

<p align="center">
  <strong>اعرف دائماً مكان كل شيء في منزلك.</strong><br/>
  جرد منزلي خاص تستضيفه بنفسك، لشخص واحد أو لكل أفراد المنزل.
</p>

<p align="center">
  <a href="#الميزات">الميزات</a> ·
  <a href="#التثبيت">التثبيت</a> ·
  <a href="#الأمان">الأمان</a> ·
  <a href="#التوثيق">التوثيق</a>
</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/screenshot-inventory-dark.png" />
    <img src="docs/assets/screenshot-inventory.png" alt="الجرد مع صور العناصر" width="100%" />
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

**الجديد في 3.0:** واجهة أُعيد تصميمها على الويب والهاتف وتطبيق سطح المكتب، مع إضافة سريعة وتقرير للقيمة وإمكانية استعادة المحذوف خلال 30 يوماً. تبقى بياناتك الحالية كما هي. [اطّلع على التغييرات](CHANGELOG.md)

## الميزات

- **البحث:** ابحث بالاسم أو الغرفة، أو امسح الباركود، أو امسح ملصق QR الموجود على الصندوق أو الرف.
- **إضافة سريعة:** التقط صورة، أو الصق قائمة كاملة، أو اختر صوراً كثيرة وسمِّها واحدة تلو الأخرى.
- **الصناديق:** سجّل ما بداخل كل صندوق ومكان وجوده، واطبع له ملصق QR.
- **مشاركة المنزل:** يرى جميع أفراد المنزل العناصر المشتركة، وما تحدده كخاص يبقى لك وحدك.
- **الإعارة:** اعرف من لديه ماذا ومتى يجب أن يعيده.
- **التذكيرات:** انتهاء الضمان، وتاريخ الصلاحية، وانخفاض المخزون، والصيانة الدورية، مع قائمة تسوق.
- **تقرير القيمة:** مجموع الأسعار المسجلة حسب الغرف، جاهز للطباعة أو للتنزيل كجدول بيانات.
- **التراجع:** يمكن استعادة العناصر المحذوفة خلال 30 يوماً مع صورها وسجلها.
- **الخزنة الشخصية:** تُشفَّر سجلات الهويات وصكوك الملكية ورموز الدخول في متصفحك قبل إرسالها.
- **النسخ الاحتياطي:** نسخ يومية تلقائية لقاعدة البيانات على الخادم، وملفات تصدير يمكنك حمايتها بعبارة مرور.

يعمل في المتصفح، ويُثبَّت على الهاتف كتطبيق، وله مظهر فاتح وآخر داكن بأكثر من 100 لغة. الإنجليزية والتركية هما الأكثر مراجعة.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/screenshot-phone-dark.png" />
    <img src="docs/assets/screenshot-phone.png" alt="الصفحة الرئيسية والجرد وصفحة العنصر على الهاتف" width="86%" />
  </picture>
</p>

<p align="center">
  <img src="docs/assets/screenshot-report.png" alt="تقرير القيمة حسب الغرف" width="49%" />
  <img src="docs/assets/screenshot-box-detail.png" alt="محتويات أحد الصناديق" width="49%" />
</p>

<details>
<summary>لقطات إضافية</summary>

<br/>

<p align="center">
  <img src="docs/assets/screenshot-landing.png" alt="صفحة التعريف" width="82%" />
</p>
<p align="center">
  <img src="docs/assets/screenshot-boxes.png" alt="الصناديق" width="82%" />
</p>
<p align="center">
  <img src="docs/assets/screenshot-borrow.png" alt="مركز الإعارة" width="82%" />
</p>
<p align="center">
  <img src="docs/assets/screenshot-vault.png" alt="الخزنة الشخصية" width="82%" />
</p>
<p align="center">
  <img src="docs/assets/screenshot-categories.png" alt="الفئات" width="82%" />
</p>

</details>

## التثبيت

### تطبيق سطح المكتب

أسهل طريقة لتشغيله على جهازك.

1. نزّل الحزمة المناسبة لنظامك من صفحة [الإصدارات](https://github.com/asdteke/HomeInventory/releases): ‏`.dmg` لنظام macOS، و`.exe` أو `.msi` لنظام Windows، و`.AppImage` أو `.deb` أو `.rpm` لنظام Linux.
2. افتح التطبيق وثبّت HomeInventory. يحتاج التثبيت الأول إلى اتصال بالإنترنت.
3. شغّل HomeInventory. لاستخدامه على هاتفك، امسح رمز QR وأنت على الشبكة نفسها.

التفاصيل في [دليل تطبيق سطح المكتب](GUI_LAUNCHER.md).

### Docker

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

ثم افتح `http://localhost:3001`. تعمل الصورة على amd64 وarm64 وarmv7. لإعداد النطاق والوكيل العكسي والتحديثات، راجع [دليل Docker](DOCKER.md).

### من الكود المصدري

تحتاج إلى Node.js 22.24.0 أو أحدث، وnpm 9 أو أحدث، وGit.

<div dir="ltr">

```bash
git clone https://github.com/asdteke/HomeInventory.git
cd HomeInventory
npm run install-all
npm run setup
```

</div>

ينشئ الأمر `npm run setup` ملف `.env` ويملأ المفاتيح بقيم عشوائية قوية، ولا يستبدل القيم الموجودة.

لتشغيله على جهازك، اضبط ما يلي في `.env`:

<div dir="ltr">

```env
NODE_ENV=development
PORT=3001
SITE_URL=http://localhost:5173
```

</div>

ثم شغّل التطبيق. تفتح الواجهة على `http://localhost:5173` وواجهة API على `http://localhost:3001`.

<div dir="ltr">

```bash
npm run dev
```

</div>

للاستخدام الفعلي، ضع عنوانك في `SITE_URL` واضبط `NODE_ENV=production`، ثم ابنِ التطبيق وشغّله:

<div dir="ltr">

```bash
npm run build
npm start
```

</div>

> **احتفظ بنسخة احتياطية من مفتاح التشفير.** مع Docker تجده في مجلد `secrets/`. وعند التثبيت من الكود المصدري هو `APP_ENCRYPTION_KEY` و`APP_ENCRYPTION_KEY_ID` في `.env`. من دونه لا يمكن استعادة البيانات والصور المشفرة.

## الأمان

- تُشفَّر الحقول الحساسة في الجرد والحساب والملف الشخصي بـ AES-256-GCM قبل حفظها.
- تُشفَّر الصور أيضاً، وتُزال منها بيانات الموقع والكاميرا.
- لا يرى الأعضاء إلا المنازل التي ينتمون إليها.
- يدعم تسجيل الدخول مفاتيح المرور والتحقق بخطوتين والأجهزة الموثوقة ومفاتيح الاسترداد. الدخول عبر Google اختياري.

> **ما الذي يستطيع الخادم قراءته:** مفتاح الجرد الرئيسي محفوظ على الخادم، لذلك يستطيع من يديره فك تشفير الجرد. استخدم الخزنة الشخصية للسجلات التي يجب ألا يصل إليها.

للإبلاغ عن ثغرة، راجع [SECURITY.md](SECURITY.md). ولمعرفة كيفية التعامل مع البيانات، راجع [سياسة الخصوصية](PRIVACY.md).

## التوثيق

- [DOCKER.md](DOCKER.md): Docker والوكيل العكسي والنسخ الاحتياطي والتحديثات
- [GUI_LAUNCHER.md](GUI_LAUNCHER.md): تطبيق سطح المكتب
- [README_ENVIRONMENT_SETUP.md](README_ENVIRONMENT_SETUP.md): الإعدادات والأسرار
- [CHANGELOG.md](CHANGELOG.md): سجل الإصدارات
- [ROADMAP.md](ROADMAP.md): الخطوات القادمة
- [CONTRIBUTING.md](CONTRIBUTING.md): كيفية المساهمة
- [CODE_SIGNING.md](CODE_SIGNING.md): سياسة توقيع الكود

مبني باستخدام React وExpress وSQLite.

## المساهمة

نرحب بالـ issues وpull requests. للتغييرات الكبيرة، افتح issue أولاً.

## الرخصة

[MIT](LICENSE). HomeInventory مشروع مستقل مفتوح المصدر، ولا تربطه صلة بأي منتج أو شركة تحمل اسماً مشابهاً.

</div>
