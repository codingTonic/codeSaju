// 만든 MP4를 읽어 길이·프레임 수를 확인한다(브라우저 없이, mediabunny).
import { ALL_FORMATS, FilePathSource, Input } from "mediabunny";

export interface VideoProbe {
  durationSeconds: number;
  frames: number;
  fps: number;
  width: number;
  height: number;
  codec: string | null;
  /** 오디오 트랙이 있는지 */
  hasAudio: boolean;
}

export async function probeVideo(path: string): Promise<VideoProbe> {
  const input = new Input({ source: new FilePathSource(path), formats: ALL_FORMATS });
  try {
    const track = await input.getPrimaryVideoTrack();
    if (!track) throw new Error("영상 트랙이 없는 파일이에요");
    const durationSeconds = await input.computeDuration();
    const stats = await track.computePacketStats();
    const audio = await input.getPrimaryAudioTrack();
    return {
      durationSeconds,
      frames: stats.packetCount,
      fps: stats.averagePacketRate,
      width: track.displayWidth,
      height: track.displayHeight,
      codec: track.codec,
      hasAudio: audio !== null,
    };
  } finally {
    input.dispose();
  }
}
