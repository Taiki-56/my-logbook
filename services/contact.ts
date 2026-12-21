/**
 * Contact email service.
 *
 * Sends the admin notification and the localized auto-reply for a contact
 * inquiry through Resend. Keeps all external API details out of the Server Action.
 */

import AdminNotification from "@/components/emails/AdminNotification";
import AutoReply from "@/components/emails/AutoReply";
import { ContactFormData } from "@/schemas/contactSchema";
import { Locale } from "@/types/config";
import { getTranslations } from "next-intl/server";
import React from "react";
import { Resend } from "resend";

type SendContactEmailsInput = ContactFormData & { locale: Locale };

// * "server_error": misconfiguration on our side. "send_failed": Resend rejected or failed to deliver.
type SendContactEmailsResult = { ok: true } | { ok: false; reason: "server_error" | "send_failed" };

// * Sends both emails at once via the Resend batch API and reports the outcome without throwing.
const sendContactEmails = async ({
  name,
  email,
  category,
  message,
  locale
}: SendContactEmailsInput): Promise<SendContactEmailsResult> => {
  // ! Ensure critical environment variables are present before proceeding
  const apiKey = process.env.RESEND_API_KEY;
  const fromEmail = process.env.RESEND_FROM_EMAIL;
  // * Inbox that receives inquiries (separate from ADMIN_EMAIL, which is the admin login used by the seed script)
  const contactToEmail = process.env.CONTACT_TO_EMAIL;

  if (!apiKey || !fromEmail || !contactToEmail) {
    console.error("Missing Resend configuration environment variables.");
    return { ok: false, reason: "server_error" };
  }

  try {
    // * Localized copy for the auto-reply email
    const t = await getTranslations({ locale, namespace: "Contact" });
    const autoReplyCopy = {
      preview: t("AutoReply.preview", { name }),
      heading: t("AutoReply.heading"),
      greeting: t("AutoReply.greeting", { name }),
      body: t("AutoReply.body"),
      categoryLabel: t("AutoReply.categoryLabel"),
      category: t(`ContactForm.categories.${category}`),
      yourMessage: t("AutoReply.yourMessage"),
      noReplyNotice: t("AutoReply.noReplyNotice")
    };

    // * Created lazily so a missing key never breaks module import or the build
    const resend = new Resend(apiKey);

    const { error } = await resend.batch.send([
      {
        from: `My Logbook <${fromEmail}>`,
        to: [contactToEmail],
        // * Lets the admin reply straight to the inquirer
        replyTo: email,
        subject: `New Inquiry [${category.toUpperCase()}]: from ${name}`,
        react: React.createElement(AdminNotification, { name, email, category, message })
      },
      {
        from: `My Logbook <${fromEmail}>`,
        to: [email],
        subject: t("AutoReply.subject"),
        react: React.createElement(AutoReply, { locale, message, copy: autoReplyCopy })
      }
    ]);

    // ! The Resend SDK resolves with { error } instead of throwing
    if (error) {
      console.error("Resend rejected the contact emails:", error);
      return { ok: false, reason: "send_failed" };
    }

    return { ok: true };
  } catch (error) {
    console.error("Failed to send contact emails:", error);
    return { ok: false, reason: "send_failed" };
  }
};

export { sendContactEmails, type SendContactEmailsInput, type SendContactEmailsResult };
