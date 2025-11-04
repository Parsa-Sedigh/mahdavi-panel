import type { StrapiApp } from '@strapi/strapi/admin';

export default {
  config: {
    locales: ['fa', 'en'],
    defaultLocale: 'fa',
  },
  bootstrap(app: StrapiApp) {
    // no-op
  },
  // Use registerTrads for Strapi Admin to detect available interface languages
  async registerTrads({ locales }: { locales: string[] }) {
    const importedTrads = await Promise.all(
      locales.map(async (locale) => {
        try {
          const data = await import(/* webpackChunkName: "translation-[request]" */ `./translations/${locale}.json`);
          return { data: data.default || data, locale };
        } catch (e) {
          return { data: {}, locale };
        }
      })
    );

    // Inject minimal overrides for phone login label
    const extras: Record<string, Record<string, string>> = {
      en: {
        'Auth.form.email.label': 'Phone number',
        'Auth.form.email.placeholder': 'e.g. 0912xxxxxxx',
      },
      fa: {
        'Auth.form.email.label': 'شماره موبایل',
        'Auth.form.email.placeholder': 'مثلاً 0912xxxxxxx',
      },
    };

    return importedTrads.map((trad) => {
      const extra = extras[trad.locale] || {};
      return { ...trad, data: { ...trad.data, ...extra } };
    });
  },
};


