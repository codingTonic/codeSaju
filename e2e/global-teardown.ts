// 검사가 끝나면 임시 렌더 폴더를 지운다(풀이 DB 줄은 지우기 검사와 worker의 24시간 정리가 맡는다).
import { rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";

export default function globalTeardown(): void {
  const dir = process.env.E2E_RENDER_DIR;
  // 임시 폴더 아래 우리가 만든 폴더만 지운다.
  if (dir && resolve(dir).startsWith(resolve(tmpdir())) && dir.includes("paseo-e2e-renders-")) {
    rmSync(dir, { recursive: true, force: true });
  }
}
