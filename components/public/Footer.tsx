import { Link } from "@/i18n/navigation";
import { getTranslations } from "next-intl/server";

/** Site-wide footer with the logo, privacy policy link, and copyright notice. */
const Footer = async () => {
  const t = await getTranslations("Footer");

  return (
    <footer className="bg-[#f5f3f3] border-t border-[#c1c6d7] border-solid w-full py-8 px-6 md:px-10">
      <div className="w-full mx-auto flex flex-col md:flex-row items-center justify-between gap-4 md:gap-0 lg:px-8">
        <Link
          href={"/home"}
          className="font-mono text-[22px] font-bold text-[#1b1c1c] group tracking-tight transition-colors flex items-center">
          <span className="text-[#c1c6d7] group-hover:text-[#0058c3] transition-colors">&lt;</span>
          <span>MyLogbook</span>
          <span className="text-[#c1c6d7] ml-1 group-hover:text-[#0058c3] transition-colors">/&gt;</span>
        </Link>

        <div className="flex flex-col md:flex-row items-center gap-2 md:gap-6 text-[#727786] text-xs sm:text-sm md:text-base tracking-wide">
          <Link
            href={"/privacy"}
            className="hover:text-[#0058c3] transition-colors">
            {t("privacy")}
          </Link>
          <p className="font-normal text-center md:text-left">© 2026 MyLogbook. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
