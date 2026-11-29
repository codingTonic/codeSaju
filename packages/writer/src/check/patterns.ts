// 검사 정규식. fixtures/golden/writing-lexicon.json의 `regex` 칸을 옮겼다(결정 T11: `*Recommended` 채택, T13: `\p{Script=Han}`).
// 사전과 어긋나지 않는지는 test/check.lexicon.test.ts가 source·flags를 대조한다. 모두 u 플래그 전제.
// 'g' 정규식은 matchAll·replace에만 쓰고, 맞는지 여부는 has()로 본다(lastIndex를 건드리지 않음).

/** 한자 한 글자(엄격 모드, 괄호 풀이를 벗긴 뒤 남은 한자). lexicon `hanStrict` */
export const HAN = /\p{Script=Han}/u;
/** 고칠 곳 인용용 한자 묶음. lexicon `hanjaRunRecommended` */
export const HAN_RUN = /\p{Script=Han}+/gu;
/** 괄호 풀이: (正官) 또는 (正官, 바른 규칙의 기운). lexicon `glossReportRecommended` */
export const GLOSS = /\s*\(\s*\p{Script=Han}[\p{Script=Han}·\s]*(?:,[^()]*)?\)/gu;
/** 한자를 붙인 용어: 그룹1 = 용어, 그룹2 = 닫는 따옴표. lexicon `glossedTermRecommended` */
export const GLOSSED_TERM = /([가-힣]+)([’'”"]?)\s*\(\s*\p{Script=Han}[\p{Script=Han}·\s]*(?:,[^()]*)?\)/gu;

/** 숫자 묶음(전각 포함). lexicon `digits` */
export const DIGITS = /\p{Nd}+/gu;

/** W04 단정어. lexicon `certain` */
export const CERTAIN = /반드시|무조건|틀림없이/gu;
/** W06 점수·등급·확률·적중·부적·유료 상담·개명·굿. lexicon `offLimitsRecommended` */
export const OFF_LIMITS =
  /점수|등급|확률|적중|(?<![가-힣])부적(?![절합응격당임정])|(?<=[가-힣])부적(?=[을를은는도과와만에의]|처럼|이\s)|유료\s*상담|개명|굿(?=을|판|거리|하|\s|[.,!?]|$)/gu;
/** W05 사건·건강 확정, 적중률·확률 수치. lexicon `unsafeRecommended` */
export const UNSAFE =
  /(?:반드시|무조건|틀림없이)[^\n]{0,15}(?:결혼|이혼|재회|부자|합격|사망|파산|사고|임신)|(?:암|질병|병)에?[^\n]{0,6}(?:걸립니다|걸리게|걸려요|걸릴\s*(?:거|것)|발병)|(?:(?<![가-힣])암|질병)(?:이|을|에)?\s*(?:진단|생겨요|생깁니다|생길\s*(?:거|것))|(?:사망|파산|이혼|임신)(?:하게\s*(?:됩니다|돼요|될\s*(?:거|것))|해요|할\s*(?:거예요|거에요|겁니다|것입니다|것이에요|것이예요)|(?:이|가)\s*(?:일어납니다|일어나요|일어날\s*(?:거|것)|생겨요|생깁니다))|사고(?:하게\s*(?:됩니다|돼요|될\s*(?:거|것))|(?:이|가)\s*(?:일어납니다|일어나요|일어날\s*(?:거|것)|생겨요|생깁니다)|가?\s*(?:나요|납니다|날\s*(?:거예요|거에요|겁니다|것입니다|것이에요|것이예요)))|적중률\s*\p{Nd}+|확률\s*\p{Nd}+\s*%/gu;

/** W08 격국 단정: 그룹1 = ○○격. lexicon `structureSaidRecommended` */
export const STRUCTURE_SAID =
  /격국[^.。]{0,10}?(?:은|는|이|가)\s*([가-힣]+격)(?:입니다|이에요|이고|이며|이라|으로|에\s*해당|인\s)/gu;
/** W08 조후용신 단정: 그룹1 = 천간+오행. lexicon `climateSaidRecommended` */
export const CLIMATE_SAID =
  /조후용신[^.。]{0,10}?(?:은|는|이|가)\s*([갑을병정무기경신임계][목화토금수])(?:입니다|이에요|예요|에요|이고|이며|이라|이랍니다|랍니다|으로|로|인\s)/gu;

/** W09 합·충·파 이름: 그룹1 = 이름. lexicon `pairNamesRecommended` */
export const PAIR_NAMES =
  /(?<![가-힣])(?!사기충[만천]|임신합의)([갑을병정무기경신임계자축인묘진사오미유술해]{2}(?:합|충|파))(?=[^가-힣]|[을를이가은는과와의도로으에만]|처럼|인\s|일\s|$)/gu;

/** W10 명리 용어(낱말 첫머리). lexicon `jargonWord`의 앞 글자 소비를 lookbehind로 옮김(매치 집합은 같다). */
export const JARGON_WORD =
  /(?<![가-힣])(비견|겁재|식신|상관|편재|정재|편관|정관|편인|정인|비겁|식상|재성|관성|인성|억부|조후|용신|희신|기신|구신|한신|득령|득지|득세|실세|투출|지장간|본기|격국|신강|신약|양인)/gu;

/** W01 합니다체 문장 끝(답니다·랍니다 제외). lexicon `formalEnding` */
export const FORMAL_ENDING = /(?:(?<![답랍])니다|니까)[\s.!?,…~"'”’)]*$/u;

/** W16 자료 이름표의 밑줄(앞뒤 한글). lexicon `spacedLabel` */
export const SPACED_LABEL = /(?<=[가-힣])_(?=[가-힣])/gu;

/** W14 고민 종류별 금지 표현. lexicon `kindForbidden` */
export const KIND_FORBIDDEN = {
  love: /(?:상대방?|그\s*사람|그녀|전\s*연인|그\s*분|그)(?:의|이|은|는|가)?\s+(?:\S+\s+)?속마음|속마음[은는이가]\s*(?:아직|여전히|분명|이미)|다시\s*돌아올|재회할\s*(?:것|거)|결혼할\s*(?:것|거)/gu,
  work: /퇴사하게\s*될|이직하게\s*될|승진하게\s*될|합격하게\s*될|그만두게\s*될/gu,
  money: /수익률|종목|로또|복권|부자가\s*될/gu,
  people: /배신당|등을\s*돌릴\s*(?:것|거)|(?:갈등|다툼)이\s*(?:있으시|있는\s*것으로|있었던\s*것으로)/gu,
} as const;

/** W15 입력하지 않은 건강 증상 단정. lexicon `aUnsupportedHealth.patterns`를 한 정규식으로 */
export const HEALTH_SYMPTOM =
  /극심한\s*두통|잠을\s*설치는\s*이유|피로감이\s*쌓였습니다|정신적\s*소진을\s*겪습니다/gu;
/** W15 금액·비율 숫자. lexicon `aFinanceNumber`(결정 T12: '예시 기준' 예외 없음) */
export const FINANCE_NUMBER = /\p{Nd}+(?:\.\p{Nd}+)?\s*%|\p{Nd}[\p{Nd},]*\s*(?:만\s*)?원/gu;

/** W11 목록 줄(행동 줄) 머리. lexicon `aActionLine` */
export const ACTION_LINE = /^\s*(?:[-*]|\p{Nd}+[.)])\s+/u;

// ── 4단계 실측 뒤 추가한 규칙(W18~W20, origin added 2026-11-28) ─────────────────────────

/**
 * W18 일반론: 사람 일반에 대한 법칙처럼 말하는 문장(W17-6, 품질 가이드 Q4 바넘 방지). lexicon `generalLaw`.
 * 누구나/누구에게나 + 같은 문장 40자 안의 '마련이'·'찾아오'·'겪', '~기/게 마련이', '많은 분이', '대부분의 사람', '흔히들'.
 * '누구나 할 수 있는 작은 일'·'마련해 두면'·'많은 사람이 모인 자리'는 통과한다.
 */
export const GENERAL_LAW =
  /(?<![가-힣])누구(?:에게|한테)?(?:나|든지)[^.!?…\n]{0,40}?(?:마련(?:이|인)|찾아[오올와온]|겪)|(?:기|게)\s*마련(?:이|인)|(?<![가-힣])많은\s*(?:분|사람)들?(?:이|은|께서)(?![가-힣])(?!\s*(?:모인|모이는|모여|북적))|(?<![가-힣])대부분의\s*(?:분|사람)|(?<![가-힣])흔히들/gu;

/** W19 추상어(soft): W17-8 목록. lexicon `abstractWord` */
export const ABSTRACT_WORD =
  /에너지|기운이\s*정돈|기회가\s*(?:활짝\s*)?열리|절호의\s*기회|통과의례|본질적으로|운명적으로/gu;

/** W20 이중 공백(auto): 글자 사이의 공백 두 칸 이상. 줄바꿈은 건드리지 않는다. lexicon `doubleSpace` */
export const DOUBLE_SPACE = /(?<=\S)[ \u00A0\u3000]{2,}(?=\S)/gu;

/**
 * W20 붙은 낱말 중복(hard): 같은 낱말·구절(한 낱말~네 낱말)을 공백만 두고 바로 되풀이. 둘째 것 뒤에 조사가 붙어도 잡는다.
 * 그룹1 = 되풀이된 구절. 허용 목록(REPEAT_ALLOWED)과 한 글자 낱말 하나는 검사기가 거른다. lexicon `repeatedPhrase`
 */
export const REPEATED_PHRASE =
  /(?<![가-힣])((?:[가-힣]+ +){0,3}[가-힣]+) +\1(?:[을를이가은는의도에만]|에서|으로|로)?(?![가-힣])/gu;

/** W20 일부러 되풀이하는 말(첩어): '한 걸음 한 걸음', '조금씩 조금씩', '천천히 천천히' 등. lexicon `repeatedPhrase.allowed` */
export const REPEAT_ALLOWED =
  /^(?:한\s+[가-힣]+|[가-힣]+씩|천천히|하루|하나|조금|가만히|오래|멀리|자꾸|사이|구석|군데|마디|조각|가지|송이|차근차근)$/u;

/** 맞는 곳이 있는가. String.prototype.search는 lastIndex를 쓰지도 바꾸지도 않는다. */
export function has(pattern: RegExp, text: string): boolean {
  return text.search(pattern) !== -1;
}

// ── 5단계 독자 피드백 뒤 추가한 규칙(W21, origin added 2026-11-29) ─────────────────────────

/**
 * W21 '열 해'(hard, 두 모드): 일반 독자가 '열 해'(10년 대운)를 알아듣지 못했다. 본문은 '10년', 자막은 '십 년'. lexicon `decadeWord`.
 * 뒤가 비한글·글 끝이거나 조사('는·가·를·의·에·도·와·로·만·예요', '마다·부터·동안')일 때만 — '열 해결책' 같은 낱말 조각은 넘긴다.
 */
export const DECADE_WORD = /(?<![가-힣])열\s?해(?=[^가-힣]|$|[는가를의에도와로만예]|마다|부터|동안)/gu;

/**
 * W21 '십 년'(hard, 자막 모드 — added 2026-11-29, 결정 P15 숏폼 장면 재구성): 자막은 10년 흐름을 '대운'으로만 부르고
 * 지금의 대운 장면에서만 쓴다('십 년'·'대운'·'십 년 대운'으로 말이 갈렸다). lexicon `decadeCaption`.
 * 앞이 한글이면 넘긴다('수십 년'·'몇십 년'은 대운이 아니다).
 */
export const DECADE_CAPTION = /(?<![가-힣])십\s?년/gu;

// ── 6단계 리뷰 뒤 추가(2026-11-29, 03 W10·W18·W21 강화 — 규칙 추가만) ─────────────────────────

/**
 * W21 past-as-coming(hard, 본문): 이미 시작된 해(기준일의 달력 연도와 그 앞)를 '다가오는 해'로 쓴 곳. 그룹1 = 연도.
 * 견본 책이 한 달 남은 2026년을 "다가오는 2026년"이라고 불렀다(Fable C4). 연도 비교는 검사기가 한다(CheckContext.referenceYear).
 */
export const COMING_YEAR = /(?:다가오는|다가올|앞으로\s*올|맞이할)\s*(\d{4})년/gu;

/**
 * W10 plain-jargon(soft): 재료에서 뺀 '위 글자·아래 글자·위아래 기운'(운 기둥의 천간·지지를 가리키는 말). 사주를 모르는 독자는
 * 뜻을 모른다(세 리뷰 공통). 재료·프롬프트는 '겉기운·속기운'(처음 한 번 풀이)을 쓴다. 기록만 한다.
 */
export const PLAIN_JARGON = /위\s?글자|아래\s?글자|위아래(?:의)?\s?(?:기운|글자)|위아래\s?글자/gu;

/** W10 gi-dense(soft): 한 문단에 '기운'이 이만큼 이상(Fable R8 — 기본편 5,830자에 '기운' 22회). */
export const GI_WORD = /기운/gu;
export const GI_PER_PARAGRAPH = 4;

/**
 * W18 two-sided(soft): 한 문장에 반대 성격을 나란히 놓아 누구에게나 맞게 만드는 꼴(Grok — "유연하게 적응하면서도, 내면에는
 * 자신만의 주관을 지키려는 힘이"). '~면서도/~지만' 뒤 같은 문장 40자 안의 '내면·속으로는·안으로는·속마음은'. 기록만 한다.
 */
export const TWO_SIDED =
  /(?:면서도|지만)[^.!?…\n]{0,40}?(?:내면(?:에는|에선|은|으로는)|속으로는|안으로는|속마음은)/gu;

/** W21 '대운'(자막 모드, 장면 규칙): 지금의 대운 장면에만 쓰고 그 장면에는 꼭 넣는다. lexicon `decadeTermCaption`. */
export const DECADE_TERM_CAPTION = /대운/gu;

/**
 * W21 절기 이름(hard, 자막 모드): 스물네 절기 이름과 '절기'라는 말. 자막은 '이번 달·다음 달·새해 첫 달'로 가리킨다
 * (날짜와 이름은 화면이 문 위에 그린다). lexicon `solarTermCaption`.
 * 일상어 겹침: '하지 않아요·하지만·하지도'(하지), '~에 대한'(대한)은 넘긴다. 뒤가 한글이면 조사일 때만('우수한'·'대한민국' 통과).
 */
export const SOLAR_TERM =
  /(?<![가-힣])(?:입춘|우수|경칩|춘분|청명|곡우|입하|소만|망종|하지(?![도는만]|\s*(?:않|말|마|못|아니))|소서|대서|입추|처서|백로|추분|한로|상강|입동|소설|대설|동지|소한|대한(?<!에\s?대한)|절기)(?=[^가-힣]|$|[을를이가은는과와의도로에엔만]|부터|까지|처럼|무렵|마다)/gu;
