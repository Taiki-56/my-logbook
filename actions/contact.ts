"use server";

/**
 * Server Actions for handling contact form submissions.
 */
import { routing } from "@/i18n/routing";
import { checkSpam } from "@/libs/spamCheck";
import { contactSchema } from "@/schemas/contactSchema";
import { sendContactEmails } from "@/services/contact";
import { ContactActionState } from "@/types/contact";

/**
 * Validates the contact form payload and delegates email sending to the contact service.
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
    // ! Logged so that false positives can be noticed; never include the submitted values
    console.warn("Contact form submission dropped by the honeypot check.");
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

  const result = await sendContactEmails({ name, email, category, message, locale });

  if (!result.ok) {
    return { success: false, message: result.reason };
  }

  return { success: true, message: "send_success" };
};

export { submitContact };
