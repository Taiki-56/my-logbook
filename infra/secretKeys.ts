/**
 * Runtime environment variables that are kept in AWS Secrets Manager.
 */

const SECRET_NAME = "my-logbook/app";

const SECRET_KEYS = [
  "DATABASE_URL",
  "AUTH_SECRET",
  "GEMINI_API_KEY",
  "RESEND_API_KEY",
  "RESEND_FROM_EMAIL",
  "CONTACT_TO_EMAIL",
  "SUPABASE_SERVICE_ROLE_KEY",
  "SUPABASE_BUCKET_NAME"
] as const;

export { SECRET_KEYS, SECRET_NAME };
