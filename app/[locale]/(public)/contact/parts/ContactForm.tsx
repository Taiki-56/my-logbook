"use client";

/**
 * Client component for the contact inquiry form.
 */
import { submitContact } from "@/actions/contact";
import { contactSchema, type ContactFormData } from "@/schemas/contactSchema";
import { zodResolver } from "@hookform/resolvers/zod";
import { useLocale, useTranslations } from "next-intl";
import { HONEYPOT_FIELD, STARTED_AT_FIELD } from "@/libs/spamCheck";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";

/**
 * Renders the interactive contact form with client-side validation.
 */
const ContactForm = () => {
  const t = useTranslations("Contact.ContactForm");
  const locale = useLocale();
  const [isPending, startTransition] = useTransition();
  // * Anti-spam: honeypot input and the time at which the form was displayed
  const [honeypot, setHoneypot] = useState("");
  // * Lazy initializer runs once on the client when the form mounts; it is never rendered
  const [startedAt] = useState(() => Date.now());
  const [serverState, setServerState] = useState<{ success?: boolean; message?: string } | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors }
  } = useForm<ContactFormData>({
    resolver: zodResolver(contactSchema)
  });

  const onSubmit = (data: ContactFormData) => {
    startTransition(async () => {
      // * Convert structured data back to FormData for the Server Action
      const formData = new FormData();
      formData.append("name", data.name);
      formData.append("email", data.email);
      formData.append("category", data.category);
      formData.append("message", data.message);
      formData.append("locale", locale);
      formData.append(HONEYPOT_FIELD, honeypot);
      formData.append(STARTED_AT_FIELD, String(startedAt));

      const result = await submitContact(formData);
      setServerState({ success: result.success, message: result.message });

      if (result.success) {
        reset();
        return;
      }

      // * Surface server-side field errors next to the matching inputs
      if (result.errors) {
        for (const [field, messages] of Object.entries(result.errors)) {
          if (field in data) {
            setError(field as keyof ContactFormData, { message: messages[0] });
          }
        }
      }
    });
  };

  return (
    <div className="p-6 md:p-8 bg-white border border-[#c1c6d7] border-solid rounded">
      {serverState?.success ? (
        <div role="status" className="p-4 mb-6 text-green-700 bg-green-50 rounded">{t("messages.send_success")}</div>
      ) : serverState?.message ? (
        <div role="alert" className="p-4 mb-6 text-red-700 bg-red-50 rounded">{t(`messages.${serverState.message}`)}</div>
      ) : null}

      <form
        onSubmit={handleSubmit(onSubmit)}
        className="space-y-6">
        {/* Honeypot: invisible to humans and assistive tech, bots tend to fill it in */}
        <div
          aria-hidden="true"
          className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
          {/* No label and a neutral name so that autofill and password managers leave it empty */}
          <input
            value={honeypot}
            onChange={(e) => setHoneypot(e.target.value)}
            name={HONEYPOT_FIELD}
            type="text"
            tabIndex={-1}
            autoComplete="off"
            data-1p-ignore
            data-bwignore
            data-lpignore="true"
          />
        </div>

        <div>
          <label
            htmlFor="name"
            className="block text-sm font-medium text-[#414754] mb-1">
            {t("fields.name")}
          </label>
          <input
            id="name"
            type="text"
            {...register("name")}
            aria-invalid={!!errors.name}
            aria-describedby={errors.name ? "name-error" : undefined}
            className="w-full px-4 py-2 bg-[#f5f3f3] border border-[#c1c6d7] border-solid rounded text-[#1b1c1c] focus:border-[#0058c3] focus:outline-none"
            disabled={isPending}
          />
          {errors.name && <p id="name-error" className="mt-1 text-sm text-red-600">{t(`errors.${errors.name.message}`)}</p>}
        </div>

        <div>
          <label
            htmlFor="email"
            className="block text-sm font-medium text-[#414754] mb-1">
            {t("fields.email")}
          </label>
          <input
            id="email"
            type="email"
            {...register("email")}
            aria-invalid={!!errors.email}
            aria-describedby={errors.email ? "email-error" : undefined}
            className="w-full px-4 py-2 bg-[#f5f3f3] border border-[#c1c6d7] border-solid rounded text-[#1b1c1c] focus:border-[#0058c3] focus:outline-none"
            disabled={isPending}
          />
          {errors.email && <p id="email-error" className="mt-1 text-sm text-red-600">{t(`errors.${errors.email.message}`)}</p>}
        </div>

        {/* Select element for the category field */}
        <div>
          <label
            htmlFor="category"
            className="block text-sm font-medium text-[#414754] mb-1">
            {t("fields.category")}
          </label>
          <select
            id="category"
            {...register("category")}
            aria-invalid={!!errors.category}
            aria-describedby={errors.category ? "category-error" : undefined}
            className="w-full px-4 py-2 bg-[#f5f3f3] border border-[#c1c6d7] border-solid rounded text-[#1b1c1c] focus:border-[#0058c3] focus:outline-none"
            disabled={isPending}>
            <option value="">{t("categories.placeholder")}</option>
            <option value="work">{t("categories.work")}</option>
            <option value="feedback">{t("categories.feedback")}</option>
            <option value="other">{t("categories.other")}</option>
          </select>
          {errors.category && <p id="category-error" className="mt-1 text-sm text-red-600">{t(`errors.${errors.category.message}`)}</p>}
        </div>

        <div>
          <label
            htmlFor="message"
            className="block text-sm font-medium text-[#414754] mb-1">
            {t("fields.message")}
          </label>
          <textarea
            id="message"
            rows={5}
            {...register("message")}
            aria-invalid={!!errors.message}
            aria-describedby={errors.message ? "message-error" : undefined}
            className="w-full px-4 py-2 bg-[#f5f3f3] border border-[#c1c6d7] border-solid rounded text-[#1b1c1c] focus:border-[#0058c3] focus:outline-none"
            disabled={isPending}
          />
          {errors.message && <p id="message-error" className="mt-1 text-sm text-red-600">{t(`errors.${errors.message.message}`)}</p>}
        </div>

        <button
          type="submit"
          disabled={isPending}
          className="w-full px-4 py-2 text-white bg-[#0058c3] rounded hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed transition-colors">
          {isPending ? t("buttons.sending") : t("buttons.submit")}
        </button>
      </form>
    </div>
  );
};

export default ContactForm;
