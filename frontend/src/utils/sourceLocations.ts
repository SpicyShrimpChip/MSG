// 보낸 자료 위치 목록("p. 1", "p. 2", "p. 3", "슬라이드 5")을 이어진 번호끼리 묶어 짧게 쓴다: "p. 1–3, 슬라이드 5".
// 같은 이름(p. · 슬라이드 · 문단)이고 번호가 하나씩 이어질 때만 묶는다. 번호가 없는 위치는 그대로 둔다
export function compactLocations(locations: string[]): string {
  const parts: string[] = [];
  let prefix: string | null = null;
  let start = 0;
  let end = 0;
  const flush = () => {
    if (prefix === null) return;
    parts.push(
      start === end ? `${prefix}${start}` : `${prefix}${start}–${end}`,
    );
    prefix = null;
  };
  for (const location of locations) {
    const match = /^(.*?)(\d+)$/.exec(location.trim());
    if (!match) {
      flush();
      parts.push(location);
      continue;
    }
    const [, name, digits] = match;
    const number = Number(digits);
    if (prefix === name && number === end + 1) {
      end = number;
      continue;
    }
    flush();
    prefix = name;
    start = number;
    end = number;
  }
  flush();
  return parts.join(', ');
}
