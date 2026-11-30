"use client";

import { type StoryVideoProps, storyPlayerProps } from "@paseo/video";
import { BookStory } from "@paseo/video/composition";
import { Player } from "@remotion/player";

/** 영상 B(내 인생 이야기) 미리보기. 서버가 준 판(MP4와 같은 판)을 브라우저에서 바로 재생한다. 전체 화면 버튼 포함. */
export default function StoryPlayer({ props }: { props: StoryVideoProps }) {
  const { compositionId: _id, ...player } = storyPlayerProps(props);
  return (
    <Player
      component={BookStory}
      {...player}
      style={{ width: "100%", aspectRatio: "9 / 16", borderRadius: 24, overflow: "hidden" }}
      controls
      allowFullscreen
      // 첫 장면 제목이 다 떠오른 1초 지점에서 멈춰 보여 준다(썸네일)
      initialFrame={Math.min(30, player.durationInFrames - 1)}
      acknowledgeRemotionLicense
    />
  );
}
