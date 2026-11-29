// Noto Sans KR(구글 폰트)을 영상에 실제로 쓰는 글자와 굵기만 골라 불러온다.
// 한글 폰트는 유니코드 구간마다 파일이 나뉘어(약 120개) 있어, 화면 글자가 든 구간만 받는다.
import { getInfo, loadFont } from "@remotion/google-fonts/NotoSansKR";
import type { VideoProps } from "../props.ts";
import {
  calmerNextLabel,
  DECADE_LABELS,
  decadeTitleLabel,
  doorDateLabel,
  SERVICE_LABELS,
  STATIC_LABELS,
} from "./labels.ts";
import { ELEMENT_WORDS } from "./theme.ts";

export type FontWeight = "500" | "700" | "900";

function parseRanges(spec: string): [number, number][] {
  return spec.split(",").map((part) => {
    const [start, end] = part.trim().replace(/^U\+/i, "").split("-");
    const from = Number.parseInt(start ?? "0", 16);
    return [from, end === undefined ? from : Number.parseInt(end, 16)];
  });
}

let rangeTable: { subset: string; ranges: [number, number][] }[] | null = null;

function subsetRanges() {
  rangeTable ??= Object.entries(getInfo().unicodeRanges as Record<string, string>).map(([subset, spec]) => ({
    subset,
    ranges: parseRanges(spec),
  }));
  return rangeTable;
}

/** 글에 든 글자를 덮는 폰트 구간 이름들(늘 latin 포함: 숫자·문장부호·공백). */
export function subsetsFor(text: string): string[] {
  const needed = new Set<string>(["latin"]);
  const table = subsetRanges();
  for (const char of new Set(text)) {
    const code = char.codePointAt(0) ?? 0;
    const hit = table.find((entry) => entry.ranges.some(([a, b]) => code >= a && code <= b));
    if (hit) needed.add(hit.subset);
  }
  return [...needed].sort();
}

/** 굵기별로 화면에 나오는 글. 900은 첫 장면 제목·맺음 카드의 서비스 이름, 500은 머리글·작은 라벨, 700은 자막과 나머지. */
export function textByWeight(props: VideoProps): Record<FontWeight, string> {
  const hook = props.scenes.find((s) => s.id === "hook");
  const captions = props.scenes.filter((s) => s.id !== "hook").flatMap((s) => s.lines);
  const card = props.helpCard;
  const identity = `${props.seasonLabel}의 ${props.character.name}`;
  const cardText = card ? [card.word, card.months, card.zodiac.join(" · "), card.years.join(" · ")] : [];
  const { meanings, decade } = props;
  const drawn = [
    decadeTitleLabel(decade),
    calmerNextLabel(decade) ?? "",
    ...props.doors.flatMap((d) => [doorDateLabel(d.startDate), d.action]),
  ];
  const meaningText = [...meanings.companions, meanings.burden, meanings.meeting, meanings.burdenNote];
  const labels = [
    ...Object.values(ELEMENT_WORDS),
    ...Object.values(STATIC_LABELS),
    ...Object.values(DECADE_LABELS),
    identity,
  ];
  return {
    "900": [...(hook?.lines ?? []), SERVICE_LABELS.name].join(""),
    "700": [...captions, ...drawn, ...cardText, ...labels, meanings.verdict].join(""),
    "500": [
      ...props.scenes.map((s) => s.name),
      ...props.doors.map((d) => d.name),
      ...meaningText,
      ...labels,
      SERVICE_LABELS.tagline,
      SERVICE_LABELS.aiNote,
    ].join(""),
  };
}

type DeclaredSubset = "korean" | "latin";

/**
 * 선언 타입은 큰 이름(korean)만 받지만, 런타임은 구간 이름("[12]")을 그대로 받는다
 * (@remotion/google-fonts resolveFontSubsetKeys: 있는 키면 그 키만 받음).
 */
function asDeclaredSubsets(subsets: string[]): DeclaredSubset[] {
  return subsets as DeclaredSubset[];
}

/** 렌더 전에 한 번 부른다(같은 문서에서 같은 파일은 다시 받지 않는다). 브라우저가 아니면 아무것도 하지 않는다. */
export function loadVideoFonts(props: VideoProps): void {
  if (typeof FontFace === "undefined") return;
  const texts = textByWeight(props);
  for (const weight of Object.keys(texts) as FontWeight[]) {
    loadFont("normal", { weights: [weight], subsets: asDeclaredSubsets(subsetsFor(texts[weight])) });
  }
}
