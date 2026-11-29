// 시각 확인용 번들 진입점(scripts/stills.ts가 번들한다).
import { registerRoot } from "remotion";
import { QaRoot } from "./QaRoot.tsx";

registerRoot(QaRoot);
