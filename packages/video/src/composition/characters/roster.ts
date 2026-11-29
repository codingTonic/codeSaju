// 일간 10개 캐릭터 이름표(배역 규칙과 같음). 그림은 cast.tsx.
import type { Element } from "@paseo/saju-core";

export const CHARACTERS = [
  { stemKo: "갑", stem: "甲", name: "큰 나무", element: "목" },
  { stemKo: "을", stem: "乙", name: "풀꽃", element: "목" },
  { stemKo: "병", stem: "丙", name: "해", element: "화" },
  { stemKo: "정", stem: "丁", name: "등불", element: "화" },
  { stemKo: "무", stem: "戊", name: "산", element: "토" },
  { stemKo: "기", stem: "己", name: "밭", element: "토" },
  { stemKo: "경", stem: "庚", name: "쇳덩이", element: "금" },
  { stemKo: "신", stem: "辛", name: "보석", element: "금" },
  { stemKo: "임", stem: "壬", name: "큰 강", element: "수" },
  { stemKo: "계", stem: "癸", name: "이슬", element: "수" },
] as const satisfies readonly { stemKo: string; stem: string; name: string; element: Element }[];
