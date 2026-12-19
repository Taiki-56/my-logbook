"use server";

/**
 * Server Actions for handling contact form submissions.
 */
import AdminNotification from "@/components/emails/AdminNotification";
import AutoReply from "@/components/emails/AutoReply";
import { checkSpam } from "@/libs/spamCheck";
import { contactSchema } from "@/libs/validations/contact";
import { ContactActionState } from "@/types/contact";
import { routing } from "@/i18n/routing";
import { getTranslations } from "next-intl/server";
import React from "react";
import { Resend } from "resend";

/**
 * Validates the contact form payload and triggers email sending via Resend.
 */
const submitContact = async (formData: FormData): Promise<ContactActionState> => {
  // * Extract raw data from FormData
  const rawData = {
    name: formData.get("name"),
    email: formData.get("email"),
    category: formData.get("category"),
    message: formData.get("message")
  };

  // * Locale of the visitor, used to localize the auto-reply (falls back to the default locale)
  const submittedLocale = formData.get("locale");
  const locale = routing.locales.find((l) => l === submittedLocale) ?? routing.defaultLocale;

  // * Anti-spam: honeypot + minimum fill-in time (see libs/spamCheck.ts)
  const spamResult = checkSpam(formData);

  // * Pretend success for bots so they get no signal to adapt to; nothing is sent
  if (spamResult === "honeypot") {
    return { success: true, message: "send_success" };
  }

  // * A human may legitimately be fast (e.g. autofill), so ask them to retry
  if (spamResult === "too_fast") {
    return { success: false, message: "too_fast" };
  }

  // * Validate against Zod schema
  const validatedFields = contactSchema.safeParse(rawData);

  if (!validatedFields.success) {
    // * Manually map Zod issues to avoid the deprecated flatten() method
    const fieldErrors: Record<string, string[]> = {};

    validatedFields.error.issues.forEach((issue) => {
      const field = issue.path[0];
      if (typeof field === "string") {
        if (!fieldErrors[field]) {
          fieldErrors[field] = [];
        }
        fieldErrors[field].push(issue.message);
      }
    });

    return {
      success: false,
      errors: fieldErrors
    };
  }

  const { name, email, category, message } = validatedFields.data;

  // ! Ensure critical environment variables are present before proceeding
  const apiKey = process.env.RESEND_API_KEY;
  const fromEmail = process.env.RESEND_FROM_EMAIL;
  // * Inbox that receives inquiries (separate from ADMIN_EMAIL, which is the admin login used by the seed script)
  const contactToEmail = process.env.CONTACT_TO_EMAIL;

  if (!apiKey || !fromEmail || !contactToEmail) {
    console.error("Missing Resend configuration environment variables.");
    return { success: false, message: "server_error" };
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

    // * Send emails simultaneously using Resend batch API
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
      return { success: false, message: "send_failed" };
    }

    return { success: true, message: "send_success" };
  } catch (error) {
    console.error("Failed to send contact emails:", error);
    return { success: false, message: "send_failed" };
  }
};

export { submitContact };
