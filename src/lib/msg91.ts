import { env } from "@/lib/env";

interface Msg91Response {
  type?: string;
  message?: string;
  request_id?: string;
  [key: string]: unknown;
}

function isSuccessfulMsg91Response(response: Msg91Response): boolean {
  const type = String(response.type ?? "").toLowerCase();
  const message = String(response.message ?? "").toLowerCase();

  return (
    type === "success" ||
    message.includes("success") ||
    message.includes("verified") ||
    Boolean(response.request_id)
  );
}

export async function sendMsg91Otp(
  internationalMobile: string,
): Promise<Msg91Response> {
  const url = new URL("https://control.msg91.com/api/v5/otp");

  url.searchParams.set("template_id", env.MSG91_OTP_TEMPLATE_ID);

  url.searchParams.set("mobile", internationalMobile);
  url.searchParams.set("authkey", env.MSG91_AUTH_KEY);

  const response = await fetch(url.toString(), {
    method: "POST",
    headers: {
      accept: "application/json",
      "content-type": "application/json",
    },
    body: JSON.stringify({}),
    cache: "no-store",
  });

  const result = (await response.json()) as Msg91Response;

  if (!response.ok || !isSuccessfulMsg91Response(result)) {
    console.error("MSG91 send OTP error:", result);

    throw new Error(String(result.message ?? "Unable to send OTP"));
  }

  return result;
}

export async function verifyMsg91Otp(
  internationalMobile: string,
  otp: string,
): Promise<Msg91Response> {
  const url = new URL("https://control.msg91.com/api/v5/otp/verify");

  url.searchParams.set("mobile", internationalMobile);
  url.searchParams.set("otp", otp);

  const response = await fetch(url.toString(), {
    method: "GET",
    headers: {
      accept: "application/json",
      authkey: env.MSG91_AUTH_KEY,
    },
    cache: "no-store",
  });

  const result = (await response.json()) as Msg91Response;

  if (!response.ok || !isSuccessfulMsg91Response(result)) {
    console.error("MSG91 verify OTP error:", result);

    throw new Error(String(result.message ?? "Invalid or expired OTP"));
  }

  return result;
}

export async function resendMsg91Otp(
  internationalMobile: string,
): Promise<Msg91Response> {
  const url = new URL("https://control.msg91.com/api/v5/otp/retry");

  url.searchParams.set("mobile", internationalMobile);
  url.searchParams.set("authkey", env.MSG91_AUTH_KEY);

  // Official classic MSG91 OTP retry API supports text or voice.
  url.searchParams.set("retrytype", "text");

  const response = await fetch(url.toString(), {
    method: "GET",
    headers: {
      accept: "application/json",
    },
    cache: "no-store",
  });

  const result = (await response.json()) as Msg91Response;

  if (!response.ok || !isSuccessfulMsg91Response(result)) {
    console.error("MSG91 resend OTP error:", result);

    throw new Error(String(result.message ?? "Unable to resend OTP"));
  }

  return result;
}
