import { defineRouting } from "next-intl/routing";

export const routing = defineRouting({
  // A list of all locales that are supported
  locales: ["ja", "en", "fr", "es"],

  // Used when no locale matches
  defaultLocale: "ja",

  // ! The automatic Link header assumes the same slug in every locale, which is wrong for posts.
  // * hreflang alternates are declared in app/sitemap.ts instead.
  alternateLinks: false
});
