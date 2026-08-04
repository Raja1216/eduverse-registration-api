import { z } from "zod";

export const sendOtpSchema = z.object({
  mobilePrefix: z
    .string()
    .trim()
    .min(1)
    .max(5)
    .default("+91"),

  mobile: z
    .string()
    .trim()
    .regex(/^\d{10}$/, "Enter a valid 10-digit mobile number"),
});

export const verifyOtpSchema = z.object({
  mobilePrefix: z
    .string()
    .trim()
    .min(1)
    .max(5)
    .default("+91"),

  mobile: z
    .string()
    .trim()
    .regex(/^\d{10}$/, "Enter a valid 10-digit mobile number"),

  otp: z
    .string()
    .trim()
    .regex(/^\d{4,8}$/, "Enter a valid OTP"),
});

export const registerSchema = z
  .object({
    registrationToken: z.string().min(1),

    name: z.string().trim().min(2).max(100),

    classGrade: z.string().trim().min(1).max(50),

    section: z.string().trim().min(1).max(20),

    rollNo: z.string().trim().min(1).max(50),

    password: z
      .string()
      .min(8, "Password must contain at least 8 characters")
      .max(72),

    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Password and confirm password do not match",
    path: ["confirmPassword"],
  });