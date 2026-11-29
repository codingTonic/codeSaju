import { MESSAGES } from "@paseo/contract";
import { describe, expect, it } from "vitest";
import {
  birthDateOf,
  checkForm,
  concernLength,
  fieldOfMessage,
  toFormState,
  toRequestBody,
} from "@/lib/client/form";
import { BODY, FORM, TODAY } from "./fixtures";

describe("form → contract body", () => {
  it("maps fields to the contract shape with consent off", () => {
    expect(toRequestBody(FORM)).toEqual(BODY);
  });

  it("pads month and day and leaves partial dates empty", () => {
    expect(birthDateOf({ year: "1995", month: "3", day: "5" })).toBe("1995-03-05");
    expect(birthDateOf({ year: "1995", month: "", day: "5" })).toBe("");
  });

  it("drops the time when unknown and the leap flag when solar", () => {
    const body = toRequestBody({ ...FORM, timeUnknown: true, isLeapMonth: true });
    expect(body.birthTime).toBeNull();
    expect(body.birthTimeUnknown).toBe(true);
    expect(body.isLeapMonth).toBe(false);
    expect(toRequestBody({ ...FORM, calendar: "lunar", isLeapMonth: true }).isLeapMonth).toBe(true);
  });

  it("sends concern text only with a kind, and empty text as null (kind only)", () => {
    expect(toRequestBody({ ...FORM, concernText: "아무 종류 없이 쓴 글이에요" }).concernText).toBeNull();
    expect(toRequestBody({ ...FORM, concernKind: "work", concernText: "   " })).toMatchObject({
      concernKind: "work",
      concernText: null,
    });
    expect(
      toRequestBody({ ...FORM, concernKind: "work", concernText: " 이직을 할지 고민이에요 " }).concernText,
    ).toBe("이직을 할지 고민이에요");
  });

  it("fills consent and adult only when asked", () => {
    expect(toRequestBody(FORM, { consent: true, adult: true })).toMatchObject({ consent: true, adult: true });
  });

  it("round-trips through the saved body", () => {
    const back = toFormState(BODY);
    expect(toRequestBody(back)).toEqual(BODY);
  });
});

describe("checkForm (contract, requireConsent false)", () => {
  it("accepts a valid form without consent or adult confirmation", () => {
    const result = checkForm(FORM, TODAY);
    expect(result.ok).toBe(true);
  });

  it("points each contract message at its field", () => {
    expect(checkForm({ ...FORM, name: "" }, TODAY)).toMatchObject({
      ok: false,
      message: MESSAGES.name,
      field: "name",
    });
    expect(checkForm({ ...FORM, day: "" }, TODAY)).toMatchObject({
      field: "birthDate",
      message: MESSAGES.dateMissing,
    });
    expect(checkForm({ ...FORM, month: "2", day: "30" }, TODAY)).toMatchObject({
      field: "birthDate",
      message: MESSAGES.dateInvalid,
    });
    expect(checkForm({ ...FORM, year: "2027" }, TODAY)).toMatchObject({
      field: "birthDate",
      message: MESSAGES.dateRange,
    });
    expect(checkForm({ ...FORM, time: "" }, TODAY)).toMatchObject({
      field: "time",
      message: MESSAGES.timeMissing,
    });
    expect(checkForm({ ...FORM, gender: "" }, TODAY)).toMatchObject({
      field: "gender",
      message: MESSAGES.gender,
    });
    expect(checkForm({ ...FORM, concernKind: "love", concernText: "짧아요" }, TODAY)).toMatchObject({
      field: "concernText",
      message: MESSAGES.concernShort,
    });
    expect(checkForm({ ...FORM, concernKind: "love", concernText: "가".repeat(601) }, TODAY)).toMatchObject({
      field: "concernText",
      message: MESSAGES.concernLong,
    });
  });

  it("accepts a lunar day 30 that does not exist in the solar calendar (2/30)", () => {
    // 음력 2023년 2월 30일은 없는 날이라 변환 문구, 음력 1995년 2월 30일은 있는 날
    const ok = checkForm({ ...FORM, calendar: "lunar", year: "1995", month: "2", day: "30" }, TODAY);
    const bad = checkForm({ ...FORM, calendar: "lunar", year: "1995", month: "5", day: "31" }, TODAY);
    expect(ok.ok).toBe(true);
    expect(bad).toMatchObject({ ok: false, field: "birthDate" });
  });

  it("lets a minor see cards (adult is checked only for AI features)", () => {
    expect(checkForm({ ...FORM, year: "2015" }, TODAY).ok).toBe(true);
  });

  it("counts concern text in code points after trimming", () => {
    expect(concernLength("  😀😀 ")).toBe(2);
    expect(fieldOfMessage("모르는 문구")).toBeNull();
  });
});
