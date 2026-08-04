import { z } from "zod";

const envSchema = z.object({
  DATABASE_HOST: z.string().min(1),
  DATABASE_PORT: z.coerce.number().int().positive().default(3306),
  DATABASE_USER: z.string().min(1),
  DATABASE_PASSWORD: z.string(),
  DATABASE_NAME: z.string().min(1),

  REGISTRATION_INSTITUTION_ID: z.coerce.number().int().positive(),
  STUDENT_ROLE_SLUG: z.string().min(1).default("student"),

  MSG91_AUTH_KEY: z.string().min(1),
  MSG91_OTP_TEMPLATE_ID: z.string().min(1),

  REGISTRATION_TOKEN_SECRET: z.string().min(32),
  REGISTRATION_TOKEN_EXPIRY: z.string().default("10m"),

  FRONTEND_URL: z.string().url().optional(),
});

const parsed = envSchema.safeParse({
  DATABASE_HOST: process.env.DATABASE_HOST,
  DATABASE_PORT: process.env.DATABASE_PORT,
  DATABASE_USER: process.env.DATABASE_USER,
  DATABASE_PASSWORD: process.env.DATABASE_PASSWORD,
  DATABASE_NAME: process.env.DATABASE_NAME,

  REGISTRATION_INSTITUTION_ID: process.env.REGISTRATION_INSTITUTION_ID,
  STUDENT_ROLE_SLUG: process.env.STUDENT_ROLE_SLUG,

  MSG91_AUTH_KEY: process.env.MSG91_AUTH_KEY,
  MSG91_OTP_TEMPLATE_ID: process.env.MSG91_OTP_TEMPLATE_ID,

  REGISTRATION_TOKEN_SECRET: process.env.REGISTRATION_TOKEN_SECRET,
  REGISTRATION_TOKEN_EXPIRY: process.env.REGISTRATION_TOKEN_EXPIRY,

  FRONTEND_URL: process.env.FRONTEND_URL,
});

if (!parsed.success) {
  console.error(
    "Invalid environment variables:",
    parsed.error.flatten().fieldErrors,
  );

  throw new Error("Invalid environment configuration");
}

export const env = parsed.data;
