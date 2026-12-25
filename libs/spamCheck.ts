/**
 * Lightweight, CAPTCHA-free spam detection for form submissions.
 * Combines a honeypot field and a minimum fill-in time check.
 */

// * Name of the hidden field that humans never see (bots tend to fill every input)
// ! Avoid names that browser autofill recognizes (website, url, company, ...): real messages get dropped
const HONEYPOT_FIELD = "botcheck";
// * Name of the field carrying the timestamp (ms) at which the form was displayed
const STARTED_AT_FIELD = "startedAt";
// * Humans need more than this to read, type 10+ characters, and submit
const MIN_FILL_TIME_MS = 3000;

type SpamCheckResult = "ok" | "honeypot" | "too_fast";

/**
 * Inspects the spam-related fields of a submission.
 * - "honeypot": the hidden field was filled, or the timestamp is missing/invalid (not our form)
 * - "too_fast": submitted sooner than a human plausibly could
 */
const checkSpam = (formData: FormData, now: number = Date.now()): SpamCheckResult => {
  const honeypot = formData.get(HONEYPOT_FIELD);
  if (typeof honeypot === "string" && honeypot.trim() !== "") {
    return "honeypot";
  }

  const startedAt = Number(formData.get(STARTED_AT_FIELD));
  // * A missing or invalid timestamp means the request did not come from our form
  if (!Number.isFinite(startedAt) || startedAt <= 0) {
    return "honeypot";
  }

  // * A client clock ahead of the server yields a negative elapsed time, which safely surfaces as "too_fast" (retryable)
  return now - startedAt < MIN_FILL_TIME_MS ? "too_fast" : "ok";
};

export { checkSpam, HONEYPOT_FIELD, STARTED_AT_FIELD, MIN_FILL_TIME_MS, type SpamCheckResult };
