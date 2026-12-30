# AI Quota Radar

تطبيق موبايل فعلي مبني بـ **React Native + Expo (SDK 58) + TypeScript** لمتابعة اشتراكات أدوات الذكاء الاصطناعي، **الكوتا (Quota)**، **أوقات التصفير**، **ومواعيد التجديد** — **بدون طلب باسورد الإيميل إطلاقًا** وبنظام **محلي 100% (Local-First)**.

---

## الأمان والخصوصية (Security Model)

1. **بدون باسورد (Passwordless OAuth 2.0 + PKCE)**: تسجيل الدخول يتم عبر شاشة Google الرسمية فقط بصلاحية قراءة فقط (`gmail.readonly`). التطبيق **لا يستطيع** إرسال أو حذف أو تعديل أي رسالة، ولا يرى باسورد حسابك إطلاقًا.
2. **تشفير على الجهاز (Keystore / Keychain)**: الـ OAuth Tokens ومفاتيح الـ API الاختيارية تُحفظ مشفّرة عبر `expo-secure-store` داخل **Android Keystore** أو **iOS Keychain**.
3. **لا يوجد سيرفر خارجي (Zero Backend)**: كل تحليل الفواتير وطلبات Gmail وAPI Keys تتم مباشرة من موبايلك عبر TLS. نصوص الإيميلات الخام تُحذف من الذاكرة فور استخراج بيانات الاشتراك.
4. **بحث ضيق ومحدود**: التطبيق يقرأ فقط الإيميلات المطابقة لنطاقات فواتير أدوات الـ AI المعروفة (`openai.com`, `anthropic.com`, `cursor.com`, `midjourney.com`, `openrouter.ai`, `elevenlabs.io`, ...).
5. **إلغاء الصلاحية بضغطة واحدة**: زر "إلغاء الصلاحية وفصل الحساب" يرسل طلب Revoke مباشر إلى `oauth2.googleapis.com/revoke` ويمسح التوكن من الجهاز.

---

## المزايا الرئيسية

- **الرادار (Dashboard)**: ملخص المصروف الشهري، عدد الأدوات النشطة، تنبيهات التجديد القريب والكوتا المرتفعة، وفلاتر سريعة.
- **النظام الهجين للكوتا (Hybrid Quota Tracking)**:
  - **Gmail OAuth**: يكتشف الأدوات المشترك فيها، نوع الباقة، السعر، العملة، دورة التجديد، ميعاد التجديد القادم، وتنبيهات تجاوز الكوتا (`80%`, `90%`, `100%`).
  - **مزامنة API مباشرة (اختيارية)**: تدعم `OpenRouter` و`ElevenLabs` و`OpenAI Admin API` و`Anthropic Admin API` لجلب الأرصدة والاستهلاك الفعلي.
  - **نوافذ وعدادات ذكية**: لأدوات المستهلكين التي لا توفر API عام (مثل `ChatGPT Plus` و`Claude Pro` و`Gemini AI Pro` و`Cursor` و`Midjourney`).
- **جدول التجديدات (Renewals)**: مقسم إلى (خلال 7 أيام، هذا الشهر، لاحقًا، PAYG) مع تقدير التكلفة السنوية وتنبيهات محلية (`expo-notifications`).
- **ثنائي اللغة (عربي RTL + إنجليزي LTR)**: زر تبديل فوري في الشاشة الرئيسية والإعدادات.
- **وضع التجربة + Demo Inbox Scan**: يمكنك اختبار كل شاشات التطبيق ومحلّل الإيميلات الحقيقي فورًا قبل إعداد Google Cloud.

---

## تشغيل التطبيق على موبايلك (Expo Go)

```bash
cd /home/antigravity/ai-quota-radar
npm install
npx expo start
```

افتح تطبيق **Expo Go** على Android أو iOS وامسح الـ QR Code.

---

## إعداد Google OAuth 2.0 (لربط Gmail الحقيقي)

1. ادخل إلى **Google Cloud Console** وأنشئ مشروعًا جديدًا.
2. فعّل **Gmail API** من `APIs & Services > Library`.
3. اضبط **OAuth consent screen** (اختر External، وأضف بريدك ضمن Test users، وأضف الصلاحية `https://www.googleapis.com/auth/gmail.readonly`).
4. من **Credentials > Create Credentials > OAuth client ID**:
   - أنشئ `Web application` أو `iOS` / `Android` client ID حسب طريقة التشغيل.
   - أضف الـ **Redirect URI** الظاهر لك داخل شاشة `Gmail` في التطبيق (مثل `aiquotaradar://oauth2redirect` أو رابط `exp://...` عند استخدام Expo Go).
5. الصق الـ **Client ID** داخل تبويب **Gmail** في التطبيق واضغط **ربط Gmail عبر Google OAuth**.

---

## بناء ملف APK حقيقي لأندرويد (EAS Build)

```bash
npm install -g eas-cli
eas login
eas build --platform android --profile preview
```

> ملاحظة: بالنسبة لاستخدام `aiquotaradar://oauth2redirect` على Android وiOS بشكل إنتاجي، يُفضّل البناء عبر `eas build` (أو Development Build) بدل Expo Go لأن الـ custom scheme يعمل بالكامل داخل التطبيق المبني.

---

## الاختبارات

```bash
npx tsc --noEmit
npx tsx scripts/parser.test.ts
```

## هيكل المشروع

```text
src/
├── components/        # QuotaRing (SVG), ToolCard, SourceBadge, LanguageToggle
├── context/           # AppContext (state + AsyncStorage + SecureStore + i18n)
├── data/              # aiCatalog.ts (16+ AI tools), sampleData.ts (demo + test inbox)
├── i18n/              # translations.ts (AR/EN + cycle formatters)
├── screens/           # Dashboard, Renewals, ConnectGmail, ApiKeys, Settings, Modals
├── services/          # secureStorage, gmailAuth, gmailScanner, emailParser, quotaAdapters, notifications, quotaMath
├── theme/             # colors.ts
└── types/             # index.ts
```
