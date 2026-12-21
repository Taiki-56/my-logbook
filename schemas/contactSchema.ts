/**
 * Validation schema for the contact form.
 */
import { z } from "zod";

// * Single source of truth for the inquiry categories
const CONTACT_CATEGORIES = ["work", "feedback", "other"] as const;

// * English labels used in email templates (the site UI uses i18n messages instead)
const CONTACT_CATEGORY_LABELS: Record<(typeof CONTACT_CATEGORIES)[number], string> = {
  work: "Work Inquiry / Consultation",
  feedback: "Website Feedback",
  other: "Other"
};

/**
 * Zod schema defining the structure and validation rules for contact form submissions.
 */
const contactSchema = z.object({
  // ! Line breaks are rejected because the name is embedded in the email subject (header injection)
  name: z
    .string()
    .trim()
    .min(1, { message: "name_required" })
    .max(100, { message: "name_too_long" })
    .refine((value) => !/[\r\n]/.test(value), { message: "name_required" }),
  email: z.email({ message: "email_invalid" }),
  category: z.enum(CONTACT_CATEGORIES, {
    message: "category_required"
  }),
  message: z.string().min(10, { message: "message_min_length" }).max(5000, { message: "message_too_long" })
});

type ContactFormData = z.infer<typeof contactSchema>;

export { CONTACT_CATEGORIES, CONTACT_CATEGORY_LABELS, contactSchema, type ContactFormData };
