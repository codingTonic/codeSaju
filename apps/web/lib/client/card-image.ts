// 카드 한 장을 4:5(1080×1350) PNG로 그린다. 외부 라이브러리 없이 Canvas로 그린다.
// 그림에 들어가는 글은 카드 칸(계산 결과의 쉬운 말)과, 고를 때만 별명뿐이다 — 생년월일·시각·고민 글은 넣지 않는다.
// 카드 1에는 캐릭터 그림(@paseo/video/character의 정지 그림)을 넣고, 모든 카드 바닥에 서비스 표시를 넣는다(6단계 리뷰 U2·V1).
// 카드는 AI 없이 계산값과 고정 문장으로 만들어서 AI 생성물 표시는 넣지 않는다.
import type { CardView } from "@paseo/content";
import type { Element } from "@paseo/saju-core";
import { CharacterArt } from "@paseo/video/character";
import { createElement } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";

export const CARD_IMAGE_WIDTH = 1080;
export const CARD_IMAGE_HEIGHT = 1350;

/**
 * 모든 카드 그림 바닥의 서비스 표시. 공개 주소가 정해지면(배포 뒤) 이 문구 끝에 " · 주소"를 붙인다 — 그림 맨 아래 한 줄이
 * 받은 사람이 서비스를 찾는 유일한 단서다.
 */
export const CARD_SERVICE_FOOTER = "사주 · 내 기기에서 계산한 카드";

export interface CardImageText {
  title: string;
  headline: string;
  body: string[];
  badges: { label: string; text: string }[];
  small: string[];
  evidence: string;
  /** 별명을 넣기로 했을 때만 "하루 님의 카드" */
  owner: string | null;
  footer: string;
  /** 카드 1의 캐릭터 그림 */
  figure: CardView["figure"];
}

/** 그림에 쓸 글만 고른다. 별명은 사용자가 '별명 넣기'를 골랐을 때만. */
export function cardImageText(card: CardView, index: number, nickname: string | null): CardImageText {
  return {
    title: `${index + 1} · ${card.title}`,
    headline: card.headline,
    body: card.body,
    badges: card.badges,
    small: [...card.terms.map((t) => `${t.term}: ${t.meaning}`), ...card.notes.map((n) => `※ ${n}`)],
    evidence: `근거 · ${card.evidence}`,
    owner: nickname ? `${nickname} 님의 카드` : null,
    footer: CARD_SERVICE_FOOTER,
    figure: card.figure,
  };
}

/** 캐릭터 정지 그림의 SVG 글(브라우저에서 한 번 그려 직렬화한다 — 화면 카드와 같은 컴포넌트). */
export function characterSvgMarkup(figure: NonNullable<CardView["figure"]>, size: number): string {
  const host = document.createElement("div");
  const root = createRoot(host);
  flushSync(() => root.render(createElement(CharacterArt, { ...figure, size })));
  const svg = host.querySelector("svg");
  const markup = svg ? new XMLSerializer().serializeToString(svg) : "";
  root.unmount();
  return markup;
}

function loadSvg(markup: string): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(new Blob([markup], { type: "image/svg+xml" }));
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("character image"));
    };
    image.src = url;
  });
}

/**
 * 폭에 맞춰 줄을 나눈다. 띄어쓰기 단위로 넣고, 한 낱말이 폭보다 길면 글자 단위로 자른다.
 * measure는 글 폭(px)을 돌려준다(Canvas measureText).
 */
export function wrapText(text: string, maxWidth: number, measure: (s: string) => number): string[] {
  const lines: string[] = [];
  let line = "";
  const pushWord = (word: string) => {
    const candidate = line === "" ? word : `${line} ${word}`;
    if (measure(candidate) <= maxWidth) {
      line = candidate;
      return;
    }
    if (line !== "") lines.push(line);
    line = "";
    if (measure(word) <= maxWidth) {
      line = word;
      return;
    }
    for (const char of word) {
      if (measure(line + char) > maxWidth && line !== "") {
        lines.push(line);
        line = "";
      }
      line += char;
    }
  };
  for (const word of text.split(/\s+/).filter(Boolean)) pushWord(word);
  if (line !== "") lines.push(line);
  return lines;
}

/** 카드 1 캐릭터 그림의 한 변(px): 빈자리가 이보다 작으면 넣지 않는다. */
const FIGURE_MAX = 460;
const FIGURE_MIN = 180;

const ORDER: Element[] = ["목", "화", "토", "금", "수"];
const ELEMENT_WORD: Record<Element, string> = { 목: "나무", 화: "불", 토: "흙", 금: "쇠", 수: "물" };
const ELEMENT_VAR: Record<Element, string> = {
  목: "--el-wood",
  화: "--el-fire",
  토: "--el-earth",
  금: "--el-metal",
  수: "--el-water",
};

interface Palette {
  bg: string;
  surface: string;
  line: string;
  text: string;
  muted: string;
  elements: Record<Element, string>;
}

function readPalette(): Palette {
  const style = getComputedStyle(document.documentElement);
  const v = (name: string, fallback: string) => style.getPropertyValue(name).trim() || fallback;
  return {
    bg: v("--bg", "#e8dcc6"),
    surface: v("--surface", "#f4ede0"),
    line: v("--line", "#b7a89a"),
    text: v("--text", "#131717"),
    muted: v("--text-muted", "#4a4540"),
    elements: Object.fromEntries(ORDER.map((e) => [e, v(ELEMENT_VAR[e], "#7a7a74")])) as Record<
      Element,
      string
    >,
  };
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

/** 화면 테마 색과 글꼴로 카드 그림을 만든다. */
export async function drawCardImage(
  text: CardImageText,
  elementCounts: Record<Element, number> | null,
): Promise<Blob> {
  await document.fonts.ready;
  const canvas = document.createElement("canvas");
  canvas.width = CARD_IMAGE_WIDTH;
  canvas.height = CARD_IMAGE_HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas");
  const palette = readPalette();
  const family = getComputedStyle(document.body).fontFamily || "sans-serif";
  const figure = text.figure ? await loadSvg(characterSvgMarkup(text.figure, FIGURE_MAX)) : null;

  const margin = 48;
  const pad = 96;
  const left = margin + pad;
  const width = CARD_IMAGE_WIDTH - 2 * left;

  ctx.fillStyle = palette.bg;
  ctx.fillRect(0, 0, CARD_IMAGE_WIDTH, CARD_IMAGE_HEIGHT);
  roundRect(ctx, margin, margin, CARD_IMAGE_WIDTH - 2 * margin, CARD_IMAGE_HEIGHT - 2 * margin, 72);
  ctx.fillStyle = palette.surface;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = palette.line;
  ctx.stroke();
  ctx.textBaseline = "top";

  const font = (size: number, weight = 400) => `${weight} ${size}px ${family}`;
  const lines = (s: string, size: number, weight = 400) => {
    ctx.font = font(size, weight);
    return wrapText(s, width, (t) => ctx.measureText(t).width);
  };

  // 아래 칸(용어·안내·근거·맺음)은 아래에서 위로 쌓는다
  const bottomItems: { text: string; size: number; color: string; weight: number }[] = [];
  for (const s of text.small)
    for (const l of lines(s, 28)) bottomItems.push({ text: l, size: 28, color: palette.muted, weight: 400 });
  for (const l of lines(text.evidence, 30))
    bottomItems.push({ text: l, size: 30, color: palette.muted, weight: 400 });
  const bottomHeight = bottomItems.reduce((h, item) => h + item.size * 1.5, 0);
  const footerY = CARD_IMAGE_HEIGHT - margin - pad + 10;
  const bottomTop = footerY - 36 - bottomHeight;

  // 위 칸: 글이 길면 글자 크기를 줄여 아래 칸과 겹치지 않게 한다
  for (const scale of [1, 0.9, 0.8, 0.7]) {
    let y = margin + pad;
    const drawn: (() => void)[] = [];
    const add = (s: string, size: number, color: string, weight = 400, gap = 1.5) => {
      for (const l of lines(s, size, weight)) {
        const lineY = y;
        drawn.push(() => {
          ctx.font = font(size, weight);
          ctx.fillStyle = color;
          ctx.fillText(l, left, lineY);
        });
        y += size * gap;
      }
    };
    add(text.title, 32 * scale, palette.muted);
    y += 24 * scale;
    add(text.headline, 72 * scale, palette.text, 700, 1.25);
    y += 28 * scale;
    for (const b of text.body) add(b, 40 * scale, palette.text, 400, 1.55);
    if (elementCounts) {
      y += 24 * scale;
      const barY = y;
      const total = ORDER.reduce((sum, e) => sum + elementCounts[e], 0) || 1;
      drawn.push(() => {
        let x = left;
        for (const e of ORDER) {
          const w = (elementCounts[e] / total) * width;
          if (w <= 0) continue;
          ctx.fillStyle = palette.elements[e];
          roundRect(ctx, x, barY, Math.max(w - 6, 4), 24, 12);
          ctx.fill();
          x += w;
        }
        ctx.font = font(30 * scale);
        let labelX = left;
        for (const e of ORDER) {
          const label = `${ELEMENT_WORD[e]} ${elementCounts[e]}`;
          ctx.fillStyle = palette.elements[e];
          ctx.beginPath();
          ctx.arc(labelX + 9, barY + 64 * scale, 9, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = palette.muted;
          ctx.fillText(label, labelX + 26, barY + 48 * scale);
          labelX += ctx.measureText(label).width + 64;
        }
      });
      y += 24 + 80 * scale;
    }
    if (text.badges.length > 0) {
      y += 20 * scale;
      for (const badge of text.badges) {
        const rowY = y;
        const size = 32 * scale;
        drawn.push(() => {
          ctx.font = font(size);
          ctx.fillStyle = palette.muted;
          ctx.fillText(badge.label, left, rowY + 10 * scale);
          ctx.font = font(size * 0.9, 700);
          const w = ctx.measureText(badge.text).width + 44 * scale;
          roundRect(ctx, left + width - w, rowY, w, size * 1.6, size * 0.8);
          ctx.strokeStyle = palette.line;
          ctx.lineWidth = 3;
          ctx.stroke();
          ctx.fillStyle = palette.text;
          ctx.fillText(badge.text, left + width - w + 22 * scale, rowY + 12 * scale);
        });
        y += size * 2;
      }
    }
    if (y <= bottomTop - 24 || scale === 0.7) {
      for (const draw of drawn) draw();
      // 캐릭터: 위 칸과 아래 칸 사이 빈자리 가운데에, 들어가는 만큼 크게
      const room = bottomTop - 24 - y;
      if (figure && room >= FIGURE_MIN) {
        const size = Math.min(FIGURE_MAX, room);
        ctx.drawImage(figure, (CARD_IMAGE_WIDTH - size) / 2, y + (room - size) / 2, size, size);
      }
      break;
    }
  }

  let y = bottomTop;
  for (const item of bottomItems) {
    ctx.font = font(item.size, item.weight);
    ctx.fillStyle = item.color;
    ctx.fillText(item.text, left, y);
    y += item.size * 1.5;
  }
  if (text.owner) {
    ctx.font = font(30, 600);
    ctx.fillStyle = palette.text;
    ctx.fillText(text.owner, left, footerY);
  }
  ctx.font = font(26, 500);
  ctx.fillStyle = palette.muted;
  ctx.textAlign = "right";
  ctx.fillText(text.footer, left + width, footerY + 4);
  ctx.textAlign = "left";

  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("toBlob"))), "image/png"),
  );
}

/** 휴대폰에서는 공유 시트로, 아니면 파일로 내려받는다. */
export async function shareOrDownload(
  blob: Blob,
  filename: string,
  title: string,
): Promise<"shared" | "saved"> {
  const file = new File([blob], filename, { type: blob.type });
  if (typeof navigator.canShare === "function" && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title });
      return "shared";
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return "shared";
    }
  }
  downloadBlob(blob, filename);
  return "saved";
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.rel = "noopener";
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
