import { AbsoluteFill, Audio, Composition, staticFile, useCurrentFrame } from "remotion";

export const TINY_COMPOSITION_ID = "Tiny";

export type TinyProps = {
  label: string;
};

function Tiny({ label }: TinyProps) {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{ backgroundColor: "#111", color: "#c6f432", fontSize: 28, padding: 12 }}>
      {label} {frame}
      {/* 렌더 결과에 오디오 트랙이 실리는지 보려고 실제 배경음악 파일을 1초 넣는다 */}
      <Audio src={staticFile("music/calm.mp3")} volume={0.5} />
    </AbsoluteFill>
  );
}

export function TinyRoot() {
  return (
    <Composition
      id={TINY_COMPOSITION_ID}
      component={Tiny}
      width={160}
      height={284}
      fps={30}
      durationInFrames={30}
      defaultProps={{ label: "tiny" }}
    />
  );
}
