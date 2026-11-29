"use client";
// 서버 풀이 상태를 들고 있고, 끝나지 않은 작업이 있으면 백오프로 다시 묻는 훅.
import type { ReadingStateResponse } from "@paseo/contract";
import { useEffect, useRef, useState } from "react";
import type { ApiClient } from "./api";
import { hasActiveJob, pollReading } from "./polling";
import type { ReadingSession } from "./storage";

export interface ReadingStateHook {
  state: ReadingStateResponse | null;
  /** 시작 요청(202)이 돌려준 상태처럼 새로 받은 상태를 넣는다 */
  setState: (state: ReadingStateResponse) => void;
  /** 상태 확인이 멈춘 이유(404·잇단 실패) */
  pollError: unknown;
  /** 멈춘 확인을 다시 시작 */
  retry: () => void;
}

export function useReadingState(client: ApiClient, session: ReadingSession | null): ReadingStateHook {
  const [state, setState] = useState<ReadingStateResponse | null>(null);
  const [pollError, setPollError] = useState<unknown>(null);
  const [round, setRound] = useState(0);
  const stateRef = useRef(state);
  stateRef.current = state;

  // 풀이가 있는데 상태를 아직 모르면(새로고침 뒤) 한 번 묻고, 작업이 돌고 있으면 계속 묻는다.
  const needsPoll = session !== null && pollError === null && (state === null || hasActiveJob(state));

  // biome-ignore lint/correctness/useExhaustiveDependencies: round는 '다시 확인'으로 같은 조건에서 다시 시작하게 한다
  useEffect(() => {
    if (!session || !needsPoll) return;
    const controller = new AbortController();
    void pollReading({
      load: (signal) => client.getState(session.id, session.token, signal),
      onState: setState,
      signal: controller.signal,
      initial: stateRef.current,
    }).then((outcome) => {
      if (outcome.kind === "error") setPollError(outcome.error);
    });
    return () => controller.abort();
  }, [client, session, needsPoll, round]);

  useEffect(() => {
    if (session === null) {
      setState(null);
      setPollError(null);
    }
  }, [session]);

  return {
    state,
    setState: (next) => {
      setPollError(null);
      setState(next);
    },
    pollError,
    retry: () => {
      setPollError(null);
      setRound((r) => r + 1);
    },
  };
}
