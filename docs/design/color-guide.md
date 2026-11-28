# 색 조합 디자인 가이드 (AI용 참고 자료)

> 출처: 인스타그램 @uxui_shrut(UXUI_COACH) 게시물 20개 팔레트를 분석했다(2026-11-26). 기계용 데이터는 같은 폴더의 `color-palettes.json`에 있다.
> `~`가 붙은 hex는 작은 화면 글씨를 읽었거나 픽셀을 샘플링한 근사값이라 몇 단위 오차가 있을 수 있다.

## 1. 목적
이 문서는 디자인 작업을 하는 AI가 읽고 따르는 지침이다. UI, 웹, 게임 UI, 키아트, 이미지 프롬프트, 슬라이드처럼 색을 정해야 하는 작업이면 아래 공식·규칙·체크리스트로 팔레트를 정하고 적용한다. 사용자가 색을 직접 지정했다면 그 색이 우선이고, 이 가이드는 비율·대비·강조색 개수를 정하는 데만 쓴다.

## 2. 핵심 공식
**조용한 베이스 2색 + 의외의 강조색 정확히 1개.**
- 베이스: 오프블랙 + 오프화이트, 또는 같은 계열의 톤온톤 2색.
- 강조: 채도가 튀거나 베이스와 온도가 반대인 색 1개. 화면에서 가장 중요한 한 곳에만 쓴다.
- 예외: 두 베이스 색의 명도 대비가 이미 크면(예: Deep Crimson #790B13 + Warm Ivory #FFF0DC, 10:1) **강조색 없이 2색에서 멈춘다.**

## 3. 규칙 7가지 (반드시 따를 것)
1. 순흑 #000000·순백 #FFFFFF 대신 오프블랙(#050505, #080808, #030407, #131717)과 오프화이트(#F5F3EF, #FAF8F3, #FFF0DC)를 써라.
2. 베이스는 무채색이나 저채도로, 강조색 하나만 고채도로 써라.
3. 온도를 뒤집어라: 차가운 베이스엔 따뜻한 강조(Powder Blue #A8C9C8 위 Racing Orange #F45B0B), 따뜻한 베이스엔 차가운 강조.
4. 채도 점프를 써라: 탁한 색을 베이스로 두고 같은 색상의 네온 버전을 강조로 써라(Muted Moss #6D9F63 → Neon Emerald #30FF8B).
5. 차분한 베이스는 톤온톤 쌍으로 만들어라(Powder Blue #8DB3E0 + Soft Lavender White #E3E0F9, Latte #B7A89A + Mocha Cream #E8DCC6).
6. 명도 대비가 충분하면 2색에서 멈춰라. 습관적으로 세 번째 색을 넣지 마라.
7. 금속·유리·그라디언트·반짝임은 별도 색이 아니라 질감으로 취급해라. 강조색 개수에 넣지 않는다.

## 4. 비율
- 베이스 약 60%(배경·큰 면), 보조 약 30%(카드·패널·글자), 강조 약 10% 이하(CTA 버튼, 로고, 핵심 오브젝트, 초점 1곳).
- 60-30-10은 일반 색채 이론이며, 분석한 게시물의 사이트들도 어두운 배경이 화면 대부분을 차지하고 강조색은 버튼·오브젝트에만 썼다.
- 강조색은 한 화면에서 같은 역할에만 써라. 여러 곳에 흩뿌리면 강조 효과가 사라진다.

## 5. 무드 사전 (무드 → 베이스 + 강조)
| 무드 | 베이스 | 강조 | 예시 |
|---|---|---|---|
| 테크·신뢰 | #050505 | #173FAD / #1558C9 (코발트) | 01, 12 |
| 럭셔리·절제 | #790B13 + #FFF0DC (2색에서 멈춤) / #000000 + #FFFFFF | 없음 / #2C3480~ | 05, 06 |
| 크리에이티브·엣지 | #050606 + #F5F3EF | #C8FF00 (네온 라임) | 04, 09 |
| 빈티지·호러 | #000000 + #6D9F63~ | #30FF8B~ (네온 에메랄드) | 08 |
| 미래·SF | #080808 + #CDCBCA~ (크롬) | 없음 | 11 |
| 부드러움·안정 | #E3E0F9~ + #8DB3E0~ | #F5B49C~ (피치) | 07 |
| 속도·에너지 | #A8C9C8~ + #FFFFFF | #F45B0B~ (레이싱 오렌지) | 10 |
| 밤·문화 | #111015~ + #3938C0~ | #F6343F~ (네온 레드) | G6 |
| 따뜻한 에디토리얼 | #E8DCC6 + #B7A89A | #722F37 (딥 버건디) | G8 |
| 묵직한 프리미엄 | #131717~ + #0E1E1C~ (톤 차이만) | 없음 | 14 |
| 플레이풀 | #C9A4EE~ (라벤더) | #D5F539~ + #E74131~ | G1 |

## 6. 팔레트 라이브러리 (20개)
형식: `id 제목 (테마)` → 색 이름 hex [역할]. 역할: base=배경, surface=면·패널, text=글자, accent=강조.

- **01 Fig Essence** (무화과 브랜드, 다크): Midnight Black #050505 [base], Electric Cobalt Blue #173FAD [accent]. 세 번째 자리는 글래스모피즘 그라디언트 질감. https://www.instagram.com/reel/DgFTLu1IRnk/
- **04 Creatives** (크리에이티브 에디터 사이트): Midnight Black #050606 [base], Frost White #F5F3EF [text], Neon Lime Green #C8FF00 [accent]. https://www.instagram.com/reel/DfhTPF1J0RE/
- **05 Wearables** (웨어러블 테크, 레드): Deep Crimson Burgundy #790B13 [base], Warm Ivory Cream #FFF0DC [text]. 2색에서 멈춤. https://www.instagram.com/reel/Dfrn-Wtoiri/
- **06 Velara** (주얼리, 모노크롬 럭셔리): Black #000000 [base], White #FFFFFF [text], Cobalt Blue Deep #2C3480~ [accent]. https://www.instagram.com/reel/Dd31BYSoVTa/
- **07 Homes for a Better Life** (부동산): Soft Lavender White #E3E0F9~ [base], Powder Blue #8DB3E0~ [surface], Warm Sunset Peach #F5B49C~ [accent]. https://www.instagram.com/reel/DfUbgq7I5ML/
- **08 Vintage Cassette** (다크 호러): Jet Black #000000 [base], Muted Moss Green #6D9F63~ [surface], Neon Emerald Green #30FF8B~ [accent]. https://www.instagram.com/reel/DfFFQggoEfx/
- **09 Design Beyond Limits** (크리에이티브 스튜디오): Midnight Black #080808~ [base], Pure White #F5F3EF [text, 영상 초반], Ivory #FAF8F3~ [text, 커버], Neon Lime Green #C0F22B~ [accent, 커버]. https://www.instagram.com/reel/DfPQA6cI0fd/
- **10 Art of Racing** (빈티지 레이스카): Powder Blue #A8C9C8~ [base], Pure White #FFFFFF [surface], Vibrant Racing Orange #F45B0B~ [accent]. https://www.instagram.com/reel/DfMpZzzIHNF/
- **11 The Next Human Interface** (크롬 로봇, SF): Obsidian Black #080808 [base], Chrome Silver #CDCBCA~ [text]. 2색. https://www.instagram.com/reel/DfHfoCtIdab/
- **12 Feel Every Moment** (블루 이어버드): Midnight Black #030407~ [base], Electric Cobalt Blue #1558C9~ [accent]. 2색. https://www.instagram.com/reel/DfAAFTxIjlP/
- **13 Ocean Instinct** (로열 블루, 바다): Royal Blue #0A2D9A~ [base], Pure White #FFFFFF [text]. 2색. https://www.instagram.com/reel/De1eS-EIuh7/
- **14 Built Differently** (그린 포르쉐): Charcoal Black #131717~ [base], Forest Green #0E1E1C~ [surface]. 2색, 톤 차이만. https://www.instagram.com/reel/De37Qbfodht/
- **G1 Creative Momentum** (보라 3D, 플레이풀): Lavender #C9A4EE~ [base], Chartreuse #D5F539~ [accent], Tomato Red #E74131~ [accent].
- **G2 Orchard Market** (과일 마켓): Soft Peach #F0D8C0~ [base], Lime Green #B7D13A~ [surface], Crimson #C30201~ [accent].
- **G3 Red Accent Minimal** (레드 오브젝트 쇼케이스): Charcoal Grey #2A2A2A~ [base], Moonlit Silver #BBB9BA~ [text], Signal Red #D80001~ [accent].
- **G4 Bauhaus Poster** (기하학 포스터, 추정값): Warm Beige #EEE7E0~ [base], Cobalt Blue #0338D3~ [surface], Sun Yellow #F8A515~ [accent].
- **G5 The Creative Journal** (오렌지 에디토리얼): Warm Ivory #DFD3BB~ [base], Soft Black #101010~ [text], Burnt Orange #CC3805~ [accent].
- **G6 Nocturne** (나이트라이프): Deep Black #111015~ [base], Indigo #3938C0~ [surface], Neon Red #F6343F~ [accent].
- **G7 Blue in Full Bloom** (블루·레드 플로럴): Midnight Navy #00175D~ [base], Cobalt Blue #1D4CB8~ [surface], Bright Red #D50E13~ [accent].
- **G8 A Cosmic Kind of Latte** (카페 에디토리얼): Mocha Cream #E8DCC6 [base], Latte #B7A89A [surface], Deep Burgundy #722F37 [accent].

G1~G8 출처: https://www.instagram.com/uxui_shrut/ (프로필 그리드)

## 7. 게임 아트·UI 스타터 팔레트 (파생 제안, 원본 게시물에 없는 색 포함)
- **S1 Ice vs Fire** (대결 키아트, 10번 공식): Abyss Navy #0B1428 [base], Glacier Blue #A8C9E0 [surface], Frost White #EEF3F7 [text], Ember Orange #F45B0B [accent]. 화면 대부분은 차가운 색으로, 주황은 마법이 닿는 초점에만 쓴다.
- **S2 Fire Mage Regalia** (럭셔리 판타지 의상, 05번 공식): Deep Crimson #790B13 [base], Warm Ivory #FFF0DC [text], Antique Gold #D9A441 [accent]. 금색은 보석·테두리 하이라이트에만 쓰고, 필요 없으면 2색에서 멈춘다.
- **S3 Undead / Poison Dungeon** (다크 호러, 08번 공식): Crypt Black #050606 [base], Muted Moss #6D9F63 [surface], Toxic Emerald #30FF8B [accent]. 네온은 독·마법 이펙트에만 쓴다.
- **S4 Legendary HUD** (게임 UI, 04번 공식): Panel Black #080808 [base], Text Off-white #F5F3EF [text], Legend Lime #C8FF00 [accent]. 라임은 주 버튼 하나나 전설 등급 하나에만 쓴다.

## 8. 게임 UI 팁
- 강조색은 "가장 중요한 하나" 전용이다: 구매·확인 버튼, 전설 등급, 보스 HP 중 하나.
- HUD 패널은 오프블랙(#080808)으로, 글자는 오프화이트(#F5F3EF)로 해서 눈부심을 줄인다.
- 등급색(일반·희귀·영웅·전설)이 있으면 강조색을 등급색과 다른 색상으로 정한다.
- 명도 대비가 낮은 강조색(코발트 #173FAD는 검정 대비 2.3:1, 오렌지는 파우더 블루 대비 1.9:1)은 글자 말고 아이콘·이펙트·실루엣에 쓴다.
- 키아트는 차가운 배경 + 따뜻한 초점(또는 반대)으로 시선 동선을 만든다.
- 금장·보석·크롬은 질감으로 처리하고 강조색 개수에 넣지 않는다.

## 9. 팔레트 만드는 순서
1. 요청에서 무드 키워드 1개를 뽑고 5장 무드 사전에서 출발점을 고른다.
2. 베이스 2색을 정한다: 오프블랙 + 오프화이트, 또는 톤온톤 쌍.
3. 그레이스케일로 바꿨을 때 형태와 글자가 읽히는지 명도부터 설계한다.
4. 강조색 1개를 고른다: 베이스와 온도가 반대이거나, 같은 색상에서 채도만 올린 색.
5. 강조색이 꼭 필요한지 판단하고, 베이스 대비만으로 충분하면 뺀다.
6. 역할(base/surface/text/accent)과 60-30-10 비율을 배정한다.
7. 아래 체크리스트를 통과시킨 뒤 확정한다.

## 10. 확정 전 체크리스트 (모두 통과해야 함)
- [ ] 강조색은 1개 이하이고, 한 가지 역할에만 쓰였다.
- [ ] 순흑·순백 대신 오프블랙·오프화이트를 썼다(의도한 모노크롬 럭셔리는 예외).
- [ ] 그레이스케일로 봐도 위계와 글자가 읽힌다.
- [ ] 본문 글자와 배경의 명도 대비가 4.5:1 이상이다(WCAG AA). 큰 제목은 3:1 이상.
- [ ] 저대비 강조색(4.5:1 미만)은 본문 글자에 쓰지 않았다.
- [ ] 게임 UI에서 강조색이 등급색·상태색(HP 빨강, 마나 파랑 등)과 겹치지 않는다.
- [ ] 금속·유리·그라디언트는 질감으로 처리했고 별도 색으로 세지 않았다.
- [ ] 사용자가 지정한 색이 있으면 그 색을 정확히 썼다.

## 11. 프롬프트 예시 (복사해서 사용)

**이미지 AI (Midjourney / Grok Imagine 등)**
```
Epic fantasy key art: an ice-armored warrior with a frost hammer facing a fire mage,
painterly game illustration, ornate gold trim.
Color palette (strict): Abyss Navy #0B1428 dominant background (~60%),
Glacier Blue #A8C9E0 and Frost White #EEF3F7 for ice, armor and mist (~30%),
Ember Orange #F45B0B ONLY on the fireball and the point of impact (~10%).
Cool scene, single warm focal point, off-black shadows (no pure black),
off-white highlights (no pure white), no other saturated colors.
```
(Midjourney는 hex를 정확히 지키지 않으므로 색 이름도 함께 적고, 필요하면 `--style raw`를 붙인다.)

**UI 디자인 AI (v0, Figma AI, 코드 생성 AI 등)**
```
Design a game inventory screen using this palette and rules:
- base/background: #080808 (Panel Black)
- surface/panels: #141414
- text: #F5F3EF (off-white, never #FFFFFF)
- accent: #C8FF00 (Legend Lime) — use ONLY for the primary "Equip" button
  and the legendary-tier item border. Nothing else gets the accent.
- rarity colors must not reuse the accent hue.
- body text contrast >= 4.5:1; check in greyscale.
- proportions ~60% base / 30% surface+text / 10% accent.
```
다른 팔레트를 넣을 때는 6·7장에서 hex와 역할을 그대로 복사해 위 목록 자리에 바꿔 넣는다.
