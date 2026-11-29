"use client";

import { CONCERN_LABELS } from "@paseo/content";
import { type VideoProps, videoPlayerProps } from "@paseo/video";
import { ShortVideo } from "@paseo/video/composition";
import { Player } from "@remotion/player";
import { useState } from "react";

export function VideoPreview({ samples }: { samples: Record<string, VideoProps> }) {
  const keys = Object.keys(samples);
  const [selected, setSelected] = useState(keys[0] ?? "");
  const props = samples[selected];
  if (!props) return <p className="text-sm text-muted">견본이 없어요.</p>;
  const player = videoPlayerProps(props);

  return (
    <div className="grid gap-8 md:grid-cols-[390px_1fr]">
      <div className="mx-auto w-full max-w-[390px]">
        <Player
          key={selected}
          component={ShortVideo}
          inputProps={player.inputProps}
          durationInFrames={player.durationInFrames}
          fps={player.fps}
          compositionWidth={player.compositionWidth}
          compositionHeight={player.compositionHeight}
          style={{ width: "100%", aspectRatio: "9 / 16", borderRadius: 24, overflow: "hidden" }}
          controls
          acknowledgeRemotionLicense
        />
      </div>
      <div>
        <h1 className="text-xl font-semibold">견본 {keys.length}편</h1>
        <p className="mt-1 text-sm text-muted">
          실제 계산 결과로 만든 배역에 검사를 통과하는 손글씨 자막을 얹었어요. 재생 버튼을 누르면 소리가
          나와요.
        </p>
        <ul className="mt-4 grid gap-2">
          {keys.map((key) => {
            const sample = samples[key];
            if (!sample) return null;
            return (
              <li key={key}>
                <button
                  type="button"
                  onClick={() => setSelected(key)}
                  className={`w-full rounded-2xl border px-4 py-3 text-left text-sm ${
                    key === selected ? "border-fg font-semibold" : "border-line text-muted"
                  }`}
                >
                  {sample.character.name} · {sample.seasonLabel} ·{" "}
                  {sample.concernKind ? `고민: ${CONCERN_LABELS[sample.concernKind]}` : "고민 없음"} ·{" "}
                  {sample.scenes.length}
                  장면
                </button>
              </li>
            );
          })}
        </ul>
        <ol className="mt-6 space-y-1 text-sm">
          {props.scenes.map((scene, index) => (
            <li key={scene.id} className="flex gap-3">
              <span className="w-24 shrink-0 text-muted">
                {index + 1}. {scene.name}
              </span>
              <span>{scene.lines.join(" / ")}</span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
