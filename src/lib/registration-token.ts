import { SignJWT, jwtVerify } from "jose";
import { env } from "@/lib/env";

const secret = new TextEncoder().encode(env.REGISTRATION_TOKEN_SECRET);

export interface RegistrationTokenPayload {
  mobile: string;
  mobilePrefix: string;
  purpose: "registration";
}

export async function createRegistrationToken(
  payload: RegistrationTokenPayload,
): Promise<string> {
  return new SignJWT({
    mobile: payload.mobile,
    mobilePrefix: payload.mobilePrefix,
    purpose: payload.purpose,
  })
    .setProtectedHeader({
      alg: "HS256",
      typ: "JWT",
    })
    .setIssuedAt()
    .setIssuer("eduverse-registration")
    .setAudience("eduverse-registration-form")
    .setExpirationTime(env.REGISTRATION_TOKEN_EXPIRY)
    .sign(secret);
}

export async function verifyRegistrationToken(
  token: string,
): Promise<RegistrationTokenPayload> {
  const { payload } = await jwtVerify(token, secret, {
    issuer: "eduverse-registration",
    audience: "eduverse-registration-form",
  });

  if (
    payload.purpose !== "registration" ||
    typeof payload.mobile !== "string" ||
    typeof payload.mobilePrefix !== "string"
  ) {
    throw new Error("Invalid registration token");
  }

  return {
    mobile: payload.mobile,
    mobilePrefix: payload.mobilePrefix,
    purpose: "registration",
  };
}
