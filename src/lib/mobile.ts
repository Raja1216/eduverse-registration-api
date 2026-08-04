export interface NormalizedMobile {
  mobilePrefix: string;
  mobile: string;
  internationalMobile: string;
}

export function normalizeIndianMobile(
  mobilePrefix: string,
  mobile: string,
): NormalizedMobile {
  const cleanedPrefix = mobilePrefix.trim().replace(/[^\d+]/g, "");
  let cleanedMobile = mobile.trim().replace(/\D/g, "");

  const prefixDigits = cleanedPrefix.replace(/\D/g, "");

  if (!prefixDigits) {
    throw new Error("Invalid mobile prefix");
  }

  // Remove +91 or 91 when the user entered the full Indian number.
  if (prefixDigits === "91" && cleanedMobile.length === 12) {
    if (cleanedMobile.startsWith("91")) {
      cleanedMobile = cleanedMobile.slice(2);
    }
  }

  if (prefixDigits === "91" && cleanedMobile.length !== 10) {
    throw new Error("Indian mobile number must contain 10 digits");
  }

  return {
    mobilePrefix: `+${prefixDigits}`,
    mobile: cleanedMobile,
    internationalMobile: `${prefixDigits}${cleanedMobile}`,
  };
}
