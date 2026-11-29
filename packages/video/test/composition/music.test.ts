// 배경음악 구간 계획: 분위기별 구간이 영상 전체를 빈틈없이 덮고, 경계에서만 크로스페이드로 겹친다.
import type { Mood } from "@paseo/content";
import { describe, expect, it } from "vitest";
import {
  MUSIC_CROSSFADE_SECONDS,
  MUSIC_FADE_OUT_SECONDS,
  MUSIC_TRACKS,
  MUSIC_VOLUME,
  musicSegments,
  segmentVolume,
} from "../../src/composition/music.ts";
import { allSampleProps } from "../../src/composition/sample-props.ts";
import { sceneTimeline } from "../../src/composition/timeline.ts";
import { totalFrames, VIDEO_FPS, type VideoProps } from "../../src/props.ts";

const crossfade = Math.round(MUSIC_CROSSFADE_SECONDS * VIDEO_FPS);

function plan(props: VideoProps) {
  const duration = totalFrames(props);
  return { duration, segments: musicSegments(sceneTimeline(props), duration) };
}

describe("music segments", () => {
  const samples = Object.values(allSampleProps());

  it("groups consecutive scenes of the same mood and maps moods to tracks", () => {
    for (const props of samples) {
      const { segments } = plan(props);
      const moods = props.scenes.map((s) => s.mood).filter((m, i, all) => i === 0 || all[i - 1] !== m);
      expect(segments.map((s) => s.mood)).toEqual(moods);
      for (const s of segments) expect(s.track).toBe(MUSIC_TRACKS[s.mood]);
    }
    expect(MUSIC_TRACKS).toEqual({
      시작: "music/theme.mp3",
      고비: "music/tense.mp3",
      평안: "music/calm.mp3",
    });
  });

  it("covers every frame with no gaps; neighbours overlap by exactly one crossfade", () => {
    for (const props of samples) {
      const { duration, segments } = plan(props);
      expect(segments[0]?.from).toBe(0);
      expect(segments.at(-1)?.to).toBe(duration);
      segments.forEach((s, i) => {
        const next = segments[i + 1];
        if (!next) return;
        expect(s.to - next.from).toBe(crossfade);
        expect(s.fadeOut).toBe(crossfade);
        expect(next.fadeIn).toBe(crossfade);
      });
      for (let frame = 0; frame < duration; frame += 1) {
        const playing = segments.filter((s) => frame >= s.from && frame < s.to);
        expect(playing.length, `frame ${frame}`).toBeGreaterThanOrEqual(1);
        expect(playing.length).toBeLessThanOrEqual(2);
      }
    }
  });

  it("fades in at the start, crossfades at moods and fades out over 1.5s at the end", () => {
    const props = samples[0] as VideoProps;
    const { duration, segments } = plan(props);
    const first = segments[0];
    const last = segments.at(-1);
    if (!first || !last) throw new Error("segments");
    expect(segmentVolume(first, 0)).toBe(0);
    expect(segmentVolume(first, first.fadeIn)).toBeCloseTo(MUSIC_VOLUME);
    expect(last.fadeOut).toBe(Math.round(MUSIC_FADE_OUT_SECONDS * VIDEO_FPS));
    expect(segmentVolume(last, last.to - last.from)).toBe(0);
    expect(segmentVolume(last, last.to - last.from - last.fadeOut)).toBeCloseTo(MUSIC_VOLUME);
    for (let frame = 0; frame < duration; frame += 1) {
      const total = segments
        .filter((s) => frame >= s.from && frame < s.to)
        .reduce((sum, s) => sum + segmentVolume(s, frame - s.from), 0);
      expect(total).toBeLessThanOrEqual(MUSIC_VOLUME + 1e-9);
    }
  });

  it("plays one track for a single-mood video", () => {
    const base = samples[0] as VideoProps;
    const mood: Mood = "평안";
    const props = { ...base, scenes: base.scenes.map((s) => ({ ...s, mood })) };
    const { duration, segments } = plan(props);
    expect(segments).toHaveLength(1);
    expect(segments[0]).toMatchObject({ mood, from: 0, to: duration });
  });
});
