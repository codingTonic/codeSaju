// 렌더용 Chrome Headless Shell. @remotion/renderer의 ensureBrowser()는 현재 작업 폴더에서 가장 가까운
// package.json 옆 node_modules/.remotion에 내려받으므로, 부르는 쪽(worker·테스트)마다 따로 받지 않도록
// 항상 packages/video를 작업 폴더로 한 자식 프로세스에서 부른다.
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { VIDEO_PACKAGE_DIR } from "./bundle.ts";

const run = promisify(execFile);

const ENSURE_SCRIPT = `
import { ensureBrowser } from "@remotion/renderer";
const status = await ensureBrowser({ logLevel: "error" });
process.stdout.write(JSON.stringify(status));
`;

let ensured: Promise<string> | null = null;

/**
 * 브라우저가 없으면 내려받고(약 140MB, 한 번만) 실행 파일 경로를 돌려준다. 프로세스마다 한 번만 확인한다.
 * 저장소에서는 `pnpm --filter @paseo/video browser:ensure`로 미리 받아 둘 수 있다.
 */
export function ensureRenderBrowser(): Promise<string> {
  if (ensured) return ensured;
  const pending = (async () => {
    const { stdout } = await run(process.execPath, ["--input-type=module", "-e", ENSURE_SCRIPT], {
      cwd: VIDEO_PACKAGE_DIR,
      timeout: 10 * 60_000,
      maxBuffer: 1024 * 1024,
    });
    const status = JSON.parse(stdout) as { type: string; path?: string };
    if (!status.path) throw new Error(`Chrome Headless Shell을 준비하지 못했어요(${status.type})`);
    return status.path;
  })();
  ensured = pending;
  pending.catch(() => {
    if (ensured === pending) ensured = null;
  });
  return pending;
}
