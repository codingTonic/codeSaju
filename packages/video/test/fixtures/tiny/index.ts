// 테스트 전용 작은 컴포지션(1초, 160×284). 렌더 파이프라인만 확인하고 실제 장면 코드와는 무관하다.
import { registerRoot } from "remotion";
import { TinyRoot } from "./Root.tsx";

registerRoot(TinyRoot);
