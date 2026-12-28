import { describe, expect, it } from "vitest";
import {
  HMAC_REPLAY_WINDOW_MS,
  HmacSignatureService,
  timingSafeEqual,
} from "./hmac";

const hmac = new HmacSignatureService();
const secret = "test-webhook-secret";
const body = JSON.stringify({ loanId: "loan_1", status: "pending" });

describe("HmacSignatureService", () => {
  it("builds the canonical timestamp.rawBody payload", () => {
    expect(hmac.canonicalPayload("1710000000000", body)).toBe(
      `1710000000000.${body}`,
    );
  });

  it("signs and verifies a fresh payload", async () => {
    const timestamp = "1710000000000";
    const signature = await hmac.sign(secret, timestamp, body);
    await expect(
      hmac.verify({
        secret,
        timestamp,
        rawBody: body,
        signature,
        nowMs: 1710000000000,
      }),
    ).resolves.toBe(true);
  });

  it("rejects a tampered body", async () => {
    const timestamp = "1710000000000";
    const signature = await hmac.sign(secret, timestamp, body);
    await expect(
      hmac.verify({
        secret,
        timestamp,
        rawBody: `${body} `,
        signature,
        nowMs: 1710000000000,
      }),
    ).resolves.toBe(false);
  });

  it("rejects a signature produced with a different secret", async () => {
    const timestamp = "1710000000000";
    const signature = await hmac.sign("other-secret", timestamp, body);
    await expect(
      hmac.verify({
        secret,
        timestamp,
        rawBody: body,
        signature,
        nowMs: 1710000000000,
      }),
    ).resolves.toBe(false);
  });

  it("rejects timestamps outside the five-minute replay window", async () => {
    const timestamp = "1710000000000";
    const signature = await hmac.sign(secret, timestamp, body);
    await expect(
      hmac.verify({
        secret,
        timestamp,
        rawBody: body,
        signature,
        nowMs: 1710000000000 + HMAC_REPLAY_WINDOW_MS + 1,
      }),
    ).resolves.toBe(false);
  });

  it("accepts timestamps at the edge of the replay window", async () => {
    const timestamp = "1710000000000";
    const signature = await hmac.sign(secret, timestamp, body);
    await expect(
      hmac.verify({
        secret,
        timestamp,
        rawBody: body,
        signature,
        nowMs: 1710000000000 + HMAC_REPLAY_WINDOW_MS,
      }),
    ).resolves.toBe(true);
  });

  it("fails closed on missing secret, timestamp, or signature", async () => {
    await expect(
      hmac.verify({
        secret: "",
        timestamp: "1710000000000",
        rawBody: body,
        signature: "abcd",
      }),
    ).resolves.toBe(false);
    expect(hmac.isTimestampFresh("not-a-timestamp")).toBe(false);
    await expect(hmac.sign("", "1710000000000", body)).rejects.toThrow(
      /secret is required/,
    );
  });

  it("compares equal and unequal buffers without leaking length via early return of content", () => {
    const left = new Uint8Array([1, 2, 3, 4]);
    const right = new Uint8Array([1, 2, 3, 4]);
    const different = new Uint8Array([1, 2, 3, 5]);
    const shorter = new Uint8Array([1, 2, 3]);
    expect(timingSafeEqual(left, right)).toBe(true);
    expect(timingSafeEqual(left, different)).toBe(false);
    expect(timingSafeEqual(left, shorter)).toBe(false);
  });
});
