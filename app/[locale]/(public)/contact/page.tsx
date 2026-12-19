/**
 * Server component for the contact page route.
 * Integrates the contact form with the blog's design system and i18n support.
 */
import { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import ContactForm from "./parts/ContactForm";
import { Locale } from "next-intl";

// * Generates metadata for the contact page to ensure SEO compliance
export const generateMetadata = async (props: { params: Promise<{ locale: string }> }): Promise<Metadata> => {
  const { locale } = await props.params;
  const t = await getTranslations({ locale, namespace: "Metadata" });

  return {
    title: t("contactTitle"),
    description: t("contactDescription")
  };
};

/**
 * Renders the contact page UI, maintaining the clean and minimal aesthetic of the blog.
 */
const Page = async () => {
  const locale = (await getLocale()) as Locale;

  // * Fetch translations for the Contact namespace
  const t = await getTranslations({ locale, namespace: "Contact" });

  return (
    <main className="min-h-screen py-16 md:py-24 px-4 sm:px-6 lg:px-8">
      <div className="max-w-2xl mx-auto">
        {/* Header section matching the blog's typography and spacing style */}
        <header className="text-center mb-10 md:mb-14">
          <h1 className="text-3xl md:text-4xl font-bold text-gray-900 tracking-tight">{t("title")}</h1>
          <p className="mt-4 text-base md:text-lg text-gray-600">{t("description")}</p>
        </header>

        {/* Contact form component which contains its own card styling */}
        <ContactForm />
      </div>
    </main>
  );
};

export default Page;
