import { prisma } from "@/lib/prisma";
import {
  errorResponse,
  serverErrorResponse,
  successResponse,
} from "@/lib/api-response";
import { sendOtpSchema } from "@/lib/validation/auth";
import { normalizeIndianMobile } from "@/lib/mobile";
import { resendMsg91Otp } from "@/lib/msg91";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const OTP_EXPIRY_MINUTES = 2;
const RESEND_COOLDOWN_SECONDS = 30;
const MAX_RESENDS = 5;

export async function POST(request: Request) {
  try {
    const body: unknown = await request.json();

    const validation = sendOtpSchema.safeParse(body);

    if (!validation.success) {
      return errorResponse(
        "Validation failed",
        422,
        validation.error.flatten().fieldErrors,
      );
    }

    const { mobilePrefix, mobile, internationalMobile } = normalizeIndianMobile(
      validation.data.mobilePrefix,
      validation.data.mobile,
    );

    const existingUser = await prisma.user.findUnique({
      where: {
        mobile,
      },
      select: {
        id: true,
      },
    });

    if (existingUser) {
      return errorResponse("This mobile number is already registered", 409, {
        userExists: true,
      });
    }

    const otpRecord = await prisma.userOtp.findUnique({
      where: {
        mobile,
      },
    });

    if (!otpRecord) {
      return errorResponse("Please request an OTP first", 400);
    }

    if (otpRecord.resend >= MAX_RESENDS) {
      return errorResponse("Maximum resend attempts reached", 429);
    }

    const secondsSinceLastRequest =
      (Date.now() - otpRecord.updatedAt.getTime()) / 1000;

    if (secondsSinceLastRequest < RESEND_COOLDOWN_SECONDS) {
      const retryAfter = Math.ceil(
        RESEND_COOLDOWN_SECONDS - secondsSinceLastRequest,
      );

      return errorResponse(
        `Please wait ${retryAfter} seconds before resending OTP.`,
        429,
        {
          retryAfter,
        },
      );
    }

    await resendMsg91Otp(internationalMobile);

    const expiresAt = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000);

    await prisma.userOtp.update({
      where: {
        mobile,
      },
      data: {
        mobilePrefix,
        expiresAt,
        resend: {
          increment: 1,
        },
        failedAttempts: 0,
      },
    });

    return successResponse("OTP resent successfully", {
      mobile: maskMobile(mobile),
      expiresInSeconds: OTP_EXPIRY_MINUTES * 60,
    });
  } catch (error) {
    if (error instanceof Error) {
      return errorResponse(error.message, 502);
    }

    return serverErrorResponse(error);
  }
}

function maskMobile(mobile: string): string {
  return `${"*".repeat(Math.max(mobile.length - 4, 0))}${mobile.slice(-4)}`;
}
