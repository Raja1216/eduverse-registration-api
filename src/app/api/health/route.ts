import { prisma } from "@/lib/prisma";
import { serverErrorResponse, successResponse } from "@/lib/api-response";
import { env } from "@/lib/env";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {

  console.log({
  passwordLength: process.env.DATABASE_PASSWORD?.length,
  hasDollar: process.env.DATABASE_PASSWORD?.includes("$"),
  passwordStart: process.env.DATABASE_PASSWORD?.slice(0, 3),
  passwordEnd: process.env.DATABASE_PASSWORD?.slice(-2),
});

  try {
    const institution = await prisma.institution.findUnique({
      where: {
        id: env.REGISTRATION_INSTITUTION_ID,
      },
      select: {
        id: true,
        name: true,
        status: true,
      },
    });

    return successResponse("API is working", {
      databaseConnected: true,
      registrationInstitution: institution,
    });
  } catch (error) {
    return serverErrorResponse(error);
  }
}
