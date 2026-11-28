// Python difflib.SequenceMatcher(None, a, b).ratio()와 같은 값. W11 반복 검사(A gemini.py:972)가 이 비율을 쓴다.
// 문자열은 코드포인트 배열로 본다(Python str 색인과 같음). isjunk 없음, autojunk 기본값(b가 200자 이상이면
// b에서 1% + 1번보다 많이 나오는 글자를 '흔한 글자'로 빼고 시작점 후보에서 제외).

type Block = readonly [i: number, j: number, size: number];

class Matcher {
  private readonly a: readonly string[];
  private readonly b: readonly string[];
  private readonly b2j = new Map<string, number[]>();

  constructor(a: readonly string[], b: readonly string[]) {
    this.a = a;
    this.b = b;
    b.forEach((char, j) => {
      const indices = this.b2j.get(char);
      if (indices) indices.push(j);
      else this.b2j.set(char, [j]);
    });
    const n = b.length;
    if (n >= 200) {
      const limit = Math.floor(n / 100) + 1;
      for (const [char, indices] of this.b2j) if (indices.length > limit) this.b2j.delete(char);
    }
  }

  /** difflib find_longest_match. 흔한 글자는 junk가 아니므로 마지막 확장 단계에서 이어 붙는다. */
  private longest(alo: number, ahi: number, blo: number, bhi: number): Block {
    const { a, b } = this;
    let besti = alo;
    let bestj = blo;
    let bestsize = 0;
    let j2len = new Map<number, number>();
    for (let i = alo; i < ahi; i++) {
      const next = new Map<number, number>();
      for (const j of this.b2j.get(a[i] as string) ?? []) {
        if (j < blo) continue;
        if (j >= bhi) break;
        const k = (j2len.get(j - 1) ?? 0) + 1;
        next.set(j, k);
        if (k > bestsize) {
          besti = i - k + 1;
          bestj = j - k + 1;
          bestsize = k;
        }
      }
      j2len = next;
    }
    while (besti > alo && bestj > blo && a[besti - 1] === b[bestj - 1]) {
      besti--;
      bestj--;
      bestsize++;
    }
    while (besti + bestsize < ahi && bestj + bestsize < bhi && a[besti + bestsize] === b[bestj + bestsize]) {
      bestsize++;
    }
    return [besti, bestj, bestsize];
  }

  /** difflib get_matching_blocks(이웃한 블록 합치기 포함, 끝 표시 블록 제외). */
  matchingBlocks(): Block[] {
    const queue: Array<[number, number, number, number]> = [[0, this.a.length, 0, this.b.length]];
    const found: Block[] = [];
    while (queue.length > 0) {
      const [alo, ahi, blo, bhi] = queue.pop() as [number, number, number, number];
      const [i, j, k] = this.longest(alo, ahi, blo, bhi);
      if (k === 0) continue;
      found.push([i, j, k]);
      if (alo < i && blo < j) queue.push([alo, i, blo, j]);
      if (i + k < ahi && j + k < bhi) queue.push([i + k, ahi, j + k, bhi]);
    }
    found.sort((x, y) => x[0] - y[0] || x[1] - y[1] || x[2] - y[2]);
    const merged: Block[] = [];
    let [i1, j1, k1] = [0, 0, 0];
    for (const [i2, j2, k2] of found) {
      if (i1 + k1 === i2 && j1 + k1 === j2) {
        k1 += k2;
      } else {
        if (k1 > 0) merged.push([i1, j1, k1]);
        [i1, j1, k1] = [i2, j2, k2];
      }
    }
    if (k1 > 0) merged.push([i1, j1, k1]);
    return merged;
  }
}

/** 2 × 맞은 글자 수 / 두 글의 글자 수 합. 둘 다 비면 1. */
export function sequenceRatio(a: string, b: string): number {
  const left = [...a];
  const right = [...b];
  const total = left.length + right.length;
  if (total === 0) return 1;
  const matches = new Matcher(left, right).matchingBlocks().reduce((sum, [, , size]) => sum + size, 0);
  return (2 * matches) / total;
}
