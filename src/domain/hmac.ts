const encoder = new TextEncoder();

export const HMAC_TIMESTAMP_HEADER = "x-lendloop-timestamp";
export const HMAC_SIGNATURE_HEADER = "x-lendloop-signature";
export const HMAC_REPLAY_WINDOW_MS = 5 * 60 * 1000;

export class HmacSignatureError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "HmacSignatureError";
  }
}

function bytesToHex(bytes: ArrayBuffer): string {
  return Array.from(new Uint8Array(bytes))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

function hexToBytes(hex: string): Uint8Array | null {
  if (hex.length === 0 || hex.length % 2 !== 0 || !/^[0-9a-f]+$/i.test(hex)) {
    return null;
  }

  const bytes = new Uint8Array(hex.length / 2);
  for (let index = 0; index < hex.length; index += 2) {
    bytes[index / 2] = Number.parseInt(hex.slice(index, index + 2), 16);
  }
  return bytes;
}

export function timingSafeEqual(left: Uint8Array, right: Uint8Array): boolean {
  const length = Math.max(left.length, right.length);
  let mismatch = left.length === right.length ? 0 : 1;

  for (let index = 0; index < length; index += 1) {
    const leftByte = index < left.length ? (left[index] ?? 0) : 0;
    const rightByte = index < right.length ? (right[index] ?? 0) : 0;
    mismatch |= leftByte ^ rightByte;
  }

  return mismatch === 0;
}

async function importHmacKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
}

export class HmacSignatureService {
  canonicalPayload(timestamp: string, rawBody: string): string {
    return `${timestamp}.${rawBody}`;
  }

  async sign(
    secret: string,
    timestamp: string,
    rawBody: string,
  ): Promise<string> {
    if (!secret) {
      throw new HmacSignatureError("HMAC secret is required.");
    }
    if (!timestamp) {
      throw new HmacSignatureError("Timestamp is required.");
    }

    const key = await importHmacKey(secret);
    const signature = await crypto.subtle.sign(
      "HMAC",
      key,
      encoder.encode(this.canonicalPayload(timestamp, rawBody)),
    );
    return bytesToHex(signature);
  }

  isTimestampFresh(
    timestamp: string,
    nowMs: number = Date.now(),
    windowMs: number = HMAC_REPLAY_WINDOW_MS,
  ): boolean {
    if (!/^\d+$/.test(timestamp)) {
      return false;
    }

    const timestampMs = Number(timestamp);
    if (!Number.isFinite(timestampMs)) {
      return false;
    }

    return Math.abs(nowMs - timestampMs) <= windowMs;
  }

  async verify(options: {
    secret: string;
    timestamp: string;
    rawBody: string;
    signature: string;
    nowMs?: number;
    windowMs?: number;
  }): Promise<boolean> {
    const {
      secret,
      timestamp,
      rawBody,
      signature,
      nowMs = Date.now(),
      windowMs = HMAC_REPLAY_WINDOW_MS,
    } = options;

    if (!secret || !timestamp || !signature) {
      return false;
    }

    if (!this.isTimestampFresh(timestamp, nowMs, windowMs)) {
      return false;
    }

    const expectedHex = await this.sign(secret, timestamp, rawBody);
    const expected = hexToBytes(expectedHex);
    const provided = hexToBytes(signature.trim().toLowerCase());

    if (!expected || !provided) {
      return false;
    }

    return timingSafeEqual(expected, provided);
  }
}
