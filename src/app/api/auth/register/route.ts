import bcrypt from "bcryptjs";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { env } from "@/lib/env";
import {
  errorResponse,
  serverErrorResponse,
  successResponse,
} from "@/lib/api-response";
import { registerSchema } from "@/lib/validation/auth";
import { verifyRegistrationToken } from "@/lib/registration-token";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body: unknown = await request.json();

    const validation = registerSchema.safeParse(body);

    if (!validation.success) {
      return errorResponse(
        "Validation failed",
        422,
        validation.error.flatten().fieldErrors,
      );
    }

    let verifiedMobile: {
      mobile: string;
      mobilePrefix: string;
    };

    try {
      verifiedMobile = await verifyRegistrationToken(
        validation.data.registrationToken,
      );
    } catch {
      return errorResponse(
        "Mobile verification has expired. Please verify your mobile number again.",
        401,
      );
    }

    const institutionId = env.REGISTRATION_INSTITUTION_ID;

    const result = await prisma.$transaction(
      async (tx) => {
        /*
         * Recheck inside the transaction to protect against
         * duplicate registration requests.
         */
        const existingUser = await tx.user.findUnique({
          where: {
            mobile: verifiedMobile.mobile,
          },
          select: {
            id: true,
          },
        });

        if (existingUser) {
          throw new RegistrationError(
            "This mobile number is already registered",
            409,
          );
        }

        const institution = await tx.institution.findFirst({
          where: {
            id: institutionId,
            status: true,
          },
          select: {
            id: true,
            name: true,
          },
        });

        if (!institution) {
          throw new RegistrationError("Institution is unavailable", 503);
        }

        const studentRole = await tx.role.findFirst({
          where: {
            slug: env.STUDENT_ROLE_SLUG,
            status: true,
          },
          select: {
            id: true,
            name: true,
            slug: true,
          },
        });

        if (!studentRole) {
          throw new RegistrationError(
            `Student role '${env.STUDENT_ROLE_SLUG}' was not found`,
            500,
          );
        }

        /*
         * IMPORTANT:
         * This password hashing algorithm and cost must match
         * the old application's login implementation.
         */
        const passwordHash = await bcrypt.hash(validation.data.password, 12);

        const user = await tx.user.create({
          data: {
            name: validation.data.name,
            mobilePrefix: verifiedMobile.mobilePrefix,

            mobile: verifiedMobile.mobile,

            classGrade: validation.data.classGrade,

            section: validation.data.section,
            rollNo: validation.data.rollNo,

            password: passwordHash,
            userType: "STUDENT",
            status: true,

            roles: {
              connect: {
                id: studentRole.id,
              },
            },
          },
          select: {
            id: true,
            uuid: true,
            name: true,
            mobilePrefix: true,
            mobile: true,
            classGrade: true,
            section: true,
            rollNo: true,
            userType: true,
            status: true,
          },
        });

        const membership = await tx.institutionMember.create({
          data: {
            institutionId,
            userId: user.id,
            status: true,
          },
          select: {
            id: true,
            institutionId: true,
            userId: true,
            joinedAt: true,
          },
        });

        return {
          user,
          membership,
          institution,
          role: studentRole,
        };
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      },
    );

    return successResponse(
      "Registration completed successfully. You can now log in to EduVerse.",
      {
        user: {
          id: result.user.id,
          uuid: result.user.uuid,
          name: result.user.name,
          mobilePrefix: result.user.mobilePrefix,
          mobile: maskMobile(result.user.mobile ?? ""),
          classGrade: result.user.classGrade,
          section: result.user.section,
          rollNo: result.user.rollNo,
          userType: result.user.userType,
        },

        institution: {
          id: result.institution.id,
          name: result.institution.name,
        },

        role: {
          id: result.role.id,
          name: result.role.name,
          slug: result.role.slug,
        },

        login: {
          identifier: result.user.mobile,
          message:
            "Use your mobile number and password to log in to the existing EduVerse application.",
        },
      },
      201,
    );
  } catch (error) {
    if (error instanceof RegistrationError) {
      return errorResponse(error.message, error.status);
    }

    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2002") {
        return errorResponse(
          "This mobile number or account already exists",
          409,
        );
      }

      if (error.code === "P2003") {
        return errorResponse("Invalid institution or role reference", 422);
      }
    }

    return serverErrorResponse(error);
  }
}

class RegistrationError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = "RegistrationError";
  }
}

function maskMobile(mobile: string): string {
  if (mobile.length < 4) {
    return mobile;
  }

  return `${"*".repeat(mobile.length - 4)}${mobile.slice(-4)}`;
}
