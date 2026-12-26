/**
 * Server component for the privacy policy page route.
 * Renders the localized policy from the "Privacy" message namespace.
 */
import { Link } from "@/i18n/navigation";
import { Metadata } from "next";
import { getTranslations } from "next-intl/server";

// * Section order and the number of paragraphs each one has in the message files
const SECTIONS = [
  { key: "operator", paragraphs: 1 },
  { key: "collected", paragraphs: 2 },
  { key: "purpose", paragraphs: 2 },
  { key: "services", paragraphs: 2 },
  { key: "cookies", paragraphs: 2 },
  { key: "advertising", paragraphs: 3 },
  { key: "retention", paragraphs: 1 },
  { key: "rights", paragraphs: 2 },
  { key: "changes", paragraphs: 1 }
] as const;

// * Opt-out pages that AdSense requires the policy to point to
const ADS_SETTINGS_URL = "https://www.google.com/settings/ads";
const ABOUT_ADS_URL = "https://www.aboutads.info/choices/";

const LINK_CLASS = "text-[#0058c3] underline hover:opacity-80";

// * Generates metadata for the privacy policy page
export const generateMetadata = async (props: { params: Promise<{ locale: string }> }): Promise<Metadata> => {
  const { locale } = await props.params;
  const t = await getTranslations({ locale, namespace: "Metadata" });

  return {
    title: t("privacyTitle"),
    description: t("privacyDescription")
  };
};

// * Renders an external link inside a translated sentence
const externalLink = (href: string) =>
  function ExternalLink(chunks: React.ReactNode) {
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className={LINK_CLASS}>
        {chunks}
      </a>
    );
  };

/**
 * Renders the privacy policy.
 */
const Page = async () => {
  const t = await getTranslations("Privacy");

  const tags = {
    contact: (chunks: React.ReactNode) => (
      <Link
        href="/contact"
        className={LINK_CLASS}>
        {chunks}
      </Link>
    ),
    ads: externalLink(ADS_SETTINGS_URL),
    about: externalLink(ABOUT_ADS_URL)
  };

  return (
    <div className="py-16 md:py-24 px-4 sm:px-6 lg:px-8">
      <article className="max-w-2xl mx-auto">
        <header className="mb-10 md:mb-14">
          <h1 className="text-3xl md:text-4xl font-bold text-[#1b1c1c] tracking-tight">{t("title")}</h1>
          <p className="mt-3 text-sm text-[#727786]">{t("updated")}</p>
          <p className="mt-6 text-base text-[#414754] leading-relaxed">{t("intro")}</p>
        </header>

        {SECTIONS.map(({ key, paragraphs }) => (
          <section
            key={key}
            className="mb-8">
            <h2 className="text-xl font-bold text-[#1b1c1c] mb-3">{t(`sections.${key}.title`)}</h2>
            {Array.from({ length: paragraphs }, (_, index) => (
              <p
                key={index}
                className="mb-3 text-base text-[#414754] leading-relaxed">
                {t.rich(`sections.${key}.p${index + 1}`, tags)}
              </p>
            ))}
          </section>
        ))}
      </article>
    </div>
  );
};

export default Page;
