import crypto from "crypto";

export function createQrToken(prefix: "take" | "return") {
  return `${prefix}_${crypto.randomBytes(18).toString("base64url")}`;
}

