import { MESSAGES } from "@paseo/contract";
import { describe, expect, it } from "vitest";
import {
  canConfirm,
  concernShape,
  consentCopy,
  consentedBody,
  NO_CONSENT,
  needsConsent,
} from "@/lib/client/consent";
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

describe("consent sheet wording matches what is actually sent", () => {
  it("tells the video consent that its AI gets only the calculation and the concern kind", () => {
    const copy = consentCopy("video", "text");
    expect(copy.word).toBe("영상");
    expect(copy.ai).toBe(
      "영상의 AI에는 계산 결과(쉬운 말로 바꾼 것), 고민 종류만 보내요. 별명·고민 글·생년월일·태어난 시각은 보내지 않아요.",
    );
    expect(copy.checkbox.startsWith("계산 결과(쉬운 말로 바꾼 것), 고민 종류를 AI에 보내 영상의")).toBe(true);
    // 같은 동의가 책에도 쓰인다는 것과 책 AI가 받는 것
    expect(copy.other).toContain(
      "책의 AI에는 계산 결과(쉬운 말로 바꾼 것), 별명, 고민 종류, 고민 글을 보내요",
    );
    // 서버는 입력 전부를 받는다
    expect(copy.server).toContain("별명, 생년월일·태어난 시각·성별, 고민 종류, 고민 글.");
  });

  it("tells the book consent that its AI gets the nickname and the concern text", () => {
    const copy = consentCopy("basic", "text");
    expect(copy.word).toBe("책");
    expect(copy.ai).toContain("별명, 고민 종류, 고민 글");
    expect(copy.ai).toContain("생년월일과 태어난 시각은 보내지 않아요");
    expect(copy.other).toContain("영상의 AI에는 계산 결과(쉬운 말로 바꾼 것), 고민 종류만 보내요");
  });

  it("uses the right object particle after the last item", () => {
    expect(consentCopy("basic", "none").ai).toContain("별명을 보내요");
    expect(consentCopy("basic", "kind").ai).toContain("고민 종류를 보내요");
    expect(consentCopy("video", "none").checkbox.startsWith("계산 결과(쉬운 말로 바꾼 것)를 AI에")).toBe(
      true,
    );
  });

  it("does not mention a concern that was not written", () => {
    for (const intent of ["video", "basic"] as const) {
      const copy = consentCopy(intent, "none");
      expect(Object.values(copy).join(" ")).not.toContain("고민");
    }
    expect(consentCopy("basic", "kind").ai).not.toContain("고민 글");
    expect(concernShape({ concernKind: null, concernText: null })).toBe("none");
    expect(concernShape({ concernKind: "money", concernText: "  " })).toBe("kind");
    expect(concernShape({ concernKind: "money", concernText: "생활비가 걱정이에요" })).toBe("text");
  });
});
