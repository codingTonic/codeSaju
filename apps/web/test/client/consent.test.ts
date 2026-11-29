import { MESSAGES } from "@paseo/contract";
import { describe, expect, it } from "vitest";
import { canConfirm, consentedBody, NO_CONSENT, needsConsent } from "@/lib/client/consent";
import { BODY, TODAY } from "./fixtures";

describe("consent sheet gating", () => {
  it("needs both boxes before confirming", () => {
    expect(canConfirm(NO_CONSENT)).toBe(false);
    expect(canConfirm({ aiConsent: true, adult: false })).toBe(false);
    expect(canConfirm({ aiConsent: false, adult: true })).toBe(false);
    expect(canConfirm({ aiConsent: true, adult: true })).toBe(true);
  });

  it("asks only once per reading (when no server reading exists in this tab)", () => {
    expect(needsConsent(null)).toBe(true);
    expect(needsConsent({ id: "r1", token: "t", expiresAt: "2099-01-01T00:00:00Z" })).toBe(false);
  });

  it("builds the API body with consent and adult set and validates it with the contract", () => {
    const result = consentedBody(BODY, { aiConsent: true, adult: true }, TODAY);
    expect(result).toEqual({ ok: true, body: { ...BODY, consent: true, adult: true } });
  });

  it("rejects without consent and for people under 18 by birth date", () => {
    expect(consentedBody(BODY, { aiConsent: false, adult: true }, TODAY)).toEqual({
      ok: false,
      message: MESSAGES.consent,
    });
    expect(
      consentedBody({ ...BODY, birthDate: "2010-05-01" }, { aiConsent: true, adult: true }, TODAY),
    ).toEqual({
      ok: false,
      message: MESSAGES.adult,
    });
    // 만 18세 생일 하루 전
    expect(
      consentedBody({ ...BODY, birthDate: "2008-11-30" }, { aiConsent: true, adult: true }, TODAY).ok,
    ).toBe(false);
    expect(
      consentedBody({ ...BODY, birthDate: "2008-11-29" }, { aiConsent: true, adult: true }, TODAY).ok,
    ).toBe(true);
  });
});
