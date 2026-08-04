import { prisma } from "@/lib/prisma";
import {
  errorResponse,
  serverErrorResponse,
  successResponse,
} from "@/lib/api-response";
import { verifyOtpSchema } from "@/lib/validation/auth";
import { normalizeIndianMobile } from "@/lib/mobile";
import { verifyMsg91Otp } from "@/lib/msg91";
import { createRegistrationToken } from "@/lib/registration-token";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_FAILED_ATTEMPTS = 5;

export async function POST(request: Request) {
  try {
    const body: unknown = await request.json();

    const validation = verifyOtpSchema.safeParse(body);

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
      return errorResponse(
        "An account already exists with this mobile number. Please log in.",
        409,
        {
          userExists: true,
        },
      );
    }

    const otpRecord = await prisma.userOtp.findUnique({
      where: {
        mobile,
      },
    });

    if (!otpRecord) {
      return errorResponse("Please request an OTP first", 400);
    }

    if (otpRecord.expiresAt.getTime() < Date.now()) {
      return errorResponse("OTP has expired. Please request a new OTP.", 400);
    }

    if (otpRecord.failedAttempts >= MAX_FAILED_ATTEMPTS) {
      return errorResponse(
        "Maximum OTP verification attempts reached. Request a new OTP.",
        429,
      );
    }

    try {
      await verifyMsg91Otp(internationalMobile, validation.data.otp);
    } catch (error) {
      await prisma.userOtp.update({
        where: {
          mobile,
        },
        data: {
          failedAttempts: {
            increment: 1,
          },
        },
      });

      return errorResponse(
        error instanceof Error ? error.message : "Invalid or expired OTP",
        400,
      );
    }

    const registrationToken = await createRegistrationToken({
      mobile,
      mobilePrefix,
      purpose: "registration",
    });

    /*
     * Delete the local tracking row after successful verification.
     * MSG91 remains the actual OTP verification authority.
     */
    await prisma.userOtp.delete({
      where: {
        mobile,
      },
    });

    return successResponse("OTP verified successfully", {
      verified: true,
      registrationToken,
      registrationTokenExpiresInSeconds: 600,
    });
  } catch (error) {
    return serverErrorResponse(error);
  }
}
