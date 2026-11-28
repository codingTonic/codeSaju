// 모든 패키지 테스트가 공유하는 설정: 저장소 루트의 .env를 읽는다(없으면 건너뜀, CI는 환경변수로 준다).
import { existsSync } from "node:fs";
import { resolve } from "node:path";

const rootEnv = resolve(import.meta.dirname, ".env");
if (existsSync(rootEnv)) {
  process.loadEnvFile(rootEnv);
}
