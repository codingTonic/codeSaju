"use client";

import { type VideoProps, videoPlayerProps } from "@paseo/video";
import { ShortVideo } from "@paseo/video/composition";
import { Player } from "@remotion/player";

/** 서버가 준 영상 재료(자막 포함)를 브라우저에서 바로 재생한다. 렌더(MP4)와 같은 길이·크기. */
export default function VideoPlayer({ props }: { props: VideoProps }) {
  const { compositionId: _id, ...player } = videoPlayerProps(props);
  return (
    <Player
      component={ShortVideo}
      {...player}
      style={{ width: "100%", aspectRatio: "9 / 16", borderRadius: 24, overflow: "hidden" }}
      controls
      // 0프레임은 서서히 밝아지기 직전이라 거의 검은 화면이다. 멈춰 있을 때 첫 장면 제목이 보이도록 2초 지점에서 시작한다.
      initialFrame={Math.min(60, player.durationInFrames - 1)}
      acknowledgeRemotionLicense
    />
  );
}
