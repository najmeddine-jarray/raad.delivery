# رعد للتوصيل — Angular + PWA

    npm install
    npm start            # (Angular 17) تطوير على http://localhost:4200
    npm run build        # الإنتاج في dist/raad-delivery/browser (يشمل Service Worker)

- الروابط (انستغرام، فيسبوك، التطبيق): `links` في `src/app/app.ts`
- الخدمات: `services` في `src/app/app.ts`
- الشكل (CSS): `src/styles.css`
- الصور والأيقونات و manifest: مجلد `public/`
- الـ Service Worker لا يعمل إلا في build الإنتاج.
- الموقع في مجلد فرعي؟ `ng build --base-href /مسارك/`
