import { buildCards, computeReading } from "@paseo/content";
import { describe, expect, it } from "vitest";
import { CARD_SERVICE_FOOTER, cardImageText, wrapText } from "@/lib/client/card-image";
import { TODAY } from "./fixtures";

describe("card image text", () => {
  const birth = {
    calendar: "solar" as const,
    year: 1995,
    month: 3,
    day: 15,
    isLeapMonth: false,
    hour: 10,
    minute: 30,
    gender: "female" as const,
  };
  const cards = buildCards(computeReading(birth, TODAY), { kind: "love", hasText: true });

  it("never contains the birth date or time, and the nickname only when chosen", () => {
    for (const [index, card] of cards.entries()) {
      const text = JSON.stringify(cardImageText(card, index, null));
      expect(text).not.toMatch(/1995|03-15|3월 15일|10:30|10시 30분/);
      expect(text).not.toContain("하루");
      expect(cardImageText(card, index, "하루").owner).toBe("하루 님의 카드");
      expect(cardImageText(card, index, null).owner).toBeNull();
      // 서비스 표시는 모든 카드에(6단계 리뷰 V1 — 공개 주소는 배포 뒤 이 문구 끝에)
      expect(cardImageText(card, index, null).footer).toBe(CARD_SERVICE_FOOTER);
    }
    expect(CARD_SERVICE_FOOTER).toBe("사주 · 내 기기에서 계산한 카드");
  });

  it("puts the character drawing only on card 1", () => {
    expect(cardImageText(cards[0] as (typeof cards)[number], 0, null).figure).toMatchObject({ name: "풀꽃" });
    for (const [index, card] of cards.entries())
      if (index > 0) expect(cardImageText(card, index, null).figure).toBeNull();
  });

  it("wraps by words and breaks long words by characters", () => {
    const measure = (s: string) => [...s].length * 10;
    expect(wrapText("가나 다라 마바사", 50, measure)).toEqual(["가나 다라", "마바사"]);
    expect(wrapText("가나다라마바사아자", 40, measure)).toEqual(["가나다라", "마바사아", "자"]);
  });
});
