// 테스트용 공급자: 정해 둔 응답을 차례로 돌려주고, 받은 요청을 모두 기록한다. 네트워크를 쓰지 않는다.
import {
  type GenerateJsonRequest,
  type GenerateJsonResult,
  type Provider,
  ProviderError,
  type ProviderErrorKind,
  parseJsonText,
} from "./provider.ts";

/**
 * 응답 한 칸:
 * - { json }: 이미 읽힌 JSON 값
 * - { text }: 응답 텍스트(JSON이 아니면 bad-output)
 * - { error }: 공급자 오류
 * - 함수: 요청을 보고 위 셋 중 하나를 만든다(장 id에 맞춘 응답 등)
 */
export type FakeReply =
  | { json: unknown }
  | { text: string }
  | { error: ProviderErrorKind; message?: string }
  | ((request: GenerateJsonRequest, index: number) => FakeReply);

export class FakeProvider implements Provider {
  readonly name = "fake";
  readonly requests: GenerateJsonRequest[] = [];
  private readonly replies: FakeReply[];
  private readonly model: string;

  constructor(replies: readonly FakeReply[], model = "fake-model") {
    this.replies = [...replies];
    this.model = model;
  }

  /** 아직 쓰지 않은 응답 수 */
  get remaining(): number {
    return this.replies.length;
  }

  async generateJson(request: GenerateJsonRequest): Promise<GenerateJsonResult> {
    const index = this.requests.length;
    this.requests.push(request);
    let reply = this.replies.shift();
    if (reply === undefined) throw new Error(`FakeProvider: no scripted reply for request ${index + 1}`);
    while (typeof reply === "function") reply = reply(request, index);
    const model = request.model ?? this.model;
    if ("error" in reply)
      throw new ProviderError(reply.error, reply.message ?? `fake ${reply.error}`, { model });
    const json = "json" in reply ? reply.json : parseJsonText(reply.text, model);
    return { json, model, usage: { inputTokens: request.prompt.length, outputTokens: 0, thinkingTokens: 0 } };
  }
}
