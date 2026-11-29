// 시안 페이지(/design*)는 개발용이다. 운영(NODE_ENV=production)에서는 ENABLE_DESIGN_PAGES=1일 때만 연다(리뷰 Gemini).
export function designPagesEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.NODE_ENV !== "production" || env.ENABLE_DESIGN_PAGES?.trim() === "1";
}
