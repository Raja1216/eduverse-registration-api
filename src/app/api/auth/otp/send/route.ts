import { prisma } from "@/lib/prisma";
import {
  errorResponse,
  serverErrorResponse,
  successResponse,
} from "@/lib/api-response";
import { sendOtpSchema } from "@/lib/validation/auth";
import { normalizeIndianMobile } from "@/lib/mobile";
import { sendMsg91Otp } from "@/lib/msg91";
import { env } from "@/lib/env";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const OTP_EXPIRY_MINUTES = 2;
const RESEND_COOLDOWN_SECONDS = 30;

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

    /*
     * User.mobile is globally unique in your existing schema.
     * Therefore mobile alone is sufficient for this lookup.
     */
    const existingUser = await prisma.user.findUnique({
      where: {
        mobile,
      },
      select: {
        id: true,
        name: true,
        status: true,
        mobile: true,
        institutionMembers: {
          select: {
            institutionId: true,
          },
        },
      },
    });

    if (existingUser) {
      return errorResponse(
        "An account already exists with this mobile number. Please log in to EduVerse.",
        409,
        {
          userExists: true,
          status: existingUser.status,
          institutionIds: existingUser.institutionMembers.map(
            (member) => member.institutionId,
          ),
        },
      );
    }

    const institution = await prisma.institution.findFirst({
      where: {
        id: env.REGISTRATION_INSTITUTION_ID,
        status: true,
      },
      select: {
        id: true,
        name: true,
      },
    });

    if (!institution) {
      return errorResponse("Registration institution is unavailable", 503);
    }

    /*
     * UserOtp is used here for resend/cooldown tracking.
     * MSG91 generates and validates the actual OTP.
     */
    const otpRecord = await prisma.userOtp.findUnique({
      where: {
        mobile,
      },
      select: {
        id: true,
        updatedAt: true,
        expiresAt: true,
        resend: true,
      },
    });

    if (otpRecord) {
      const secondsSinceLastRequest =
        (Date.now() - otpRecord.updatedAt.getTime()) / 1000;

      if (secondsSinceLastRequest < RESEND_COOLDOWN_SECONDS) {
        const retryAfter = Math.ceil(
          RESEND_COOLDOWN_SECONDS - secondsSinceLastRequest,
        );

        return errorResponse(
          `Please wait ${retryAfter} seconds before requesting another OTP.`,
          429,
          {
            retryAfter,
          },
        );
      }
    }

    const msg91Result = await sendMsg91Otp(internationalMobile);

    const expiresAt = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000);

    await prisma.userOtp.upsert({
      where: {
        mobile,
      },
      update: {
        type: "mobile",
        mobilePrefix,
        code: "MSG91_MANAGED",
        expiresAt,
        resend: {
          increment: 1,
        },
        failedAttempts: 0,
      },
      create: {
        type: "mobile",
        mobilePrefix,
        mobile,
        code: "MSG91_MANAGED",
        expiresAt,
        resend: 0,
        failedAttempts: 0,
      },
    });

    return successResponse("OTP sent successfully", {
      userExists: false,
      mobile: maskMobile(mobile),
      mobilePrefix,
      expiresInSeconds: OTP_EXPIRY_MINUTES * 60,
      requestId:
        typeof msg91Result.request_id === "string"
          ? msg91Result.request_id
          : null,
      institution: {
        id: institution.id,
        name: institution.name,
      },
    });
  } catch (error) {
    if (error instanceof Error) {
      return errorResponse(error.message, 502);
    }

    return serverErrorResponse(error);
  }
}

function maskMobile(mobile: string): string {
  if (mobile.length < 4) {
    return mobile;
  }

  return `${"*".repeat(mobile.length - 4)}${mobile.slice(-4)}`;
}
