/** "2.10.0" 처럼 점으로 구분된 버전을 비교합니다. a > b 이면 양수. */
export function compareVersions(a: string, b: string): number {
  const left = a.split(/[._-]/).map((part) => Number.parseInt(part, 10));
  const right = b.split(/[._-]/).map((part) => Number.parseInt(part, 10));
  const length = Math.max(left.length, right.length);
  for (let index = 0; index < length; index += 1) {
    const leftPart = Number.isFinite(left[index]) ? left[index] : 0;
    const rightPart = Number.isFinite(right[index]) ? right[index] : 0;
    if (leftPart !== rightPart) {
      return leftPart - rightPart;
    }
  }
  return 0;
}

export function atLeast(version: string, minimum: string): boolean {
  return compareVersions(version, minimum) >= 0;
}

/** 자리 대신 x(또는 *)를 쓴 표기인지. 예: "26.x", "26.*" */
export function isWildcardVersion(version: string): boolean {
  return version
    .trim()
    .split(/[._-]/)
    .some((part) => /^[x*]$/i.test(part));
}

/**
 * "26.x" 처럼 한 자리를 x로 적은 표기를, 그 자리가 가질 수 있는 가장 낮은 버전과
 * 가장 높은 버전으로 펼칩니다. (예: "26.x" → 26.0 / 26.9999)
 *
 * 와일드카드는 "그 라인 전체"를 뜻하므로, 범위 판정에서는 양 끝이 모두 범위 안에
 * 들어와야 참으로 봅니다. 그래야 `max: "26.4"`(26.4 미만)에 "26.x"를 넣었을 때
 * 26.4 이상(예: 26.5)까지 덮는 것으로 잘못 판정하지 않습니다.
 */
export function expandWildcardVersion(version: string): { low: string; high: string } | null {
  const parts = version.trim().split(/[._-]/);
  const index = parts.findIndex((part) => /^[x*]$/i.test(part));
  if (index < 0) {
    return null;
  }
  const low: string[] = [];
  const high: string[] = [];
  parts.forEach((part, position) => {
    if (position < index) {
      low.push(part);
      high.push(part);
      return;
    }
    const isNumber = /^\d+$/.test(part);
    low.push(isNumber ? part : "0");
    high.push(isNumber ? part : "9999");
  });
  return { low: low.join("."), high: high.join(".") };
}
