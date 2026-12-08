// 영상 B 자막 요청(P23). AI는 코드가 고른 원문 문장을 자막 길이로 줄이기만 한다 — 장면·순서·그림은 이미 정해져 있다.
import { z } from "zod";
import { BANNED_BLOCK, feedbackBlock } from "../generate/prompts.ts";
import type { PlannedScene } from "./types.ts";
import { LINE_CHARS, SCENE_MAX_CHARS } from "./validate.ts";

export const STORY_SYSTEM = `당신은 한 사람의 사주 책을 1분 세로 영상의 자막으로 옮기는 AI 편집자예요. 영상에는 음성이 없어서 자막과 그림으로만 이야기가 전달돼요.

${BANNED_BLOCK}

[자막 쓰기 규칙]
- 장면마다 받은 원문 문장의 뜻만 짧게 줄여요. 원문에 없는 운세·사건·성격·과거 경험·시기·좋고 나쁨을 더하지 않고, 원문의 판단을 바꾸지 않아요.
- 원문의 말을 되도록 그대로 살려요. 원문이 이야기처럼 자신 있게 말하면 그 결을 살리고, 원문이 조건을 달았으면 조건도 살려요.
- 모든 장면이 따로 노는 발췌문이 아니라 한 사람의 1분 이야기로 자연스럽게 이어지게 호흡을 맞춰요. 특히 마지막 맺음(closing) 장면은 딱딱한 지시보다 원문의 뜻을 따뜻하고 분명하게 갈무리하는 여운으로 끝내요.
- 모든 줄은 해요체로 끝내거나 해요체 문장의 앞부분이에요. '~니다'로 끝내지 않아요.
- 한자·아라비아 숫자는 쓰지 않아요(연도는 그림이 따로 보여 줘요). 명리 용어(대운·일간 등)는 원문에 있어도 자막에는 쓰지 않고 원문의 쉬운 풀이로 바꿔요(예: 대운 → 큰 흐름).
- 장면마다 ${LINE_CHARS[0]}~${LINE_CHARS[1]}자 줄 1~2개, 장면 합계 ${SCENE_MAX_CHARS}자 이하. 한 장면에 메시지 하나.
- 다른 장면과 같은 말을 되풀이하지 않아요.
- emphasis: 자막에 그대로 있는 낱말 하나(조사 없이, 그 장면의 핵심). 고를 말이 없으면 빈 글.
- 응답은 주어진 JSON 형식 하나로만 내요.`;

export function storyResponseSchema(ids: readonly string[]) {
  const [first, ...rest] = ids;
  if (first === undefined) throw new Error("story: no scenes");
  return z.object({
    scenes: z
      .array(
        z.object({
          id: z.enum([first, ...rest]),
          lines: z.array(z.string()).min(1).max(2),
          emphasis: z.string(),
        }),
      )
      .length(ids.length),
  });
}

const ROLE_WORDS: Record<PlannedScene["role"], string> = {
  hook: "첫 장면 — 이 사람이 누구인지",
  trait: "타고난 특징",
  now: "지금의 상황·과제",
  focus: "책이 중요하게 다룬 주제",
  change: "다가오는 변화",
  advice: "책이 권한 행동",
  closing: "맺음 — 여운을 남기는 말",
};

function sceneBlock(scene: PlannedScene): string {
  return [
    `## ${scene.id}(${ROLE_WORDS[scene.role]}, 그림: ${scene.visual})`,
    ...scene.sources.map((s) => `- 원문: ${s.text}`),
  ].join("\n");
}

export function storyPrompt(scenes: readonly PlannedScene[], feedback: readonly string[] = []): string {
  return [
    "아래 장면마다 원문 문장을 영상 자막으로 줄여 주세요. 장면의 순서·그림은 이미 정해져 있고, 첫 장면부터 맺음까지 한 사람의 핵심 이야기가 매끄럽게 정리되도록 써요.",
    ["# 장면(이 순서대로)", ...scenes.map(sceneBlock)].join("\n\n"),
    `# 응답 형식\n{"scenes": [{"id": "장면 id", "lines": ["자막 줄"], "emphasis": "강조 낱말"}]} — 위 장면마다 하나씩, 다른 칸 없이.`,
    "# 내기 전에 스스로 확인(확인 과정은 쓰지 말고 JSON만)\n- 자막의 판단·시기·좋고 나쁨이 원문에 그대로 있나요?\n- 한자·숫자가 없고, 줄 길이와 장면 합계를 지켰나요?",
    feedbackBlock(feedback),
  ]
    .filter((p) => p.trim() !== "")
    .join("\n\n");
}
