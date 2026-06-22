// 국가법령정보센터(law.go.kr) OPEN API 클라이언트. 조문 원문을 실시간 조회한다.
// curated 원문이 없는 ref를 채우거나 자구를 검증하는 용도. fetcher 주입·캐시·graceful.
// ⚠️ OC(이메일 기반 등록 ID) 필요. 미설정 시 클라이언트를 만들지 않는다(큐레이션 원문으로 폴백).

export interface LawArticleClient {
  fetchArticleText(lawName: string, article: string): Promise<string | undefined>;
}

export interface LawGoClientOptions {
  oc: string;
  fetcher?: typeof fetch;
  endpoint?: string;
  ttlMs?: number;
}

const DEFAULT_ENDPOINT = 'https://www.law.go.kr/DRF/lawService.do';

function asArray(v: unknown): unknown[] {
  return Array.isArray(v) ? v : v == null ? [] : [v];
}

function clean(s: string): string {
  return s.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
}

/** lawService.do(JSON)에서 articlePrefix("제3조의2" 등)에 해당하는 조문 본문을 찾는다. */
export function parseArticle(json: unknown, articlePrefix: string): string | undefined {
  const units = asArray((json as { 법령?: { 조문?: { 조문단위?: unknown } } })?.법령?.조문?.조문단위);
  for (const u of units) {
    const content = (u as { 조문내용?: unknown })?.조문내용;
    if (typeof content === 'string' && clean(content).startsWith(articlePrefix)) {
      const subs = asArray((u as { 항?: unknown })?.항)
        .map((h) => (h as { 항내용?: unknown })?.항내용)
        .filter((t): t is string => typeof t === 'string');
      return clean([content, ...subs].join(' '));
    }
  }
  return undefined;
}

export function createLawGoClient(options: LawGoClientOptions): LawArticleClient | undefined {
  if (!options.oc) return undefined;
  const fetcher = options.fetcher ?? fetch;
  const endpoint = options.endpoint ?? DEFAULT_ENDPOINT;
  const ttlMs = options.ttlMs ?? 24 * 60 * 60 * 1000;
  const negativeTtlMs = 10 * 60 * 1000; // 실패/미발견은 짧게만 캐시 — 일시 오류가 하루 종일 보강을 막지 않게.
  const cache = new Map<string, { value: string | undefined; expires: number }>();

  return {
    async fetchArticleText(lawName: string, article: string): Promise<string | undefined> {
      const prefix = article.match(/^제\d+조(?:의\d+)?/)?.[0];
      if (!prefix) return undefined;
      const key = `${lawName}:${prefix}`;
      const hit = cache.get(key);
      if (hit && hit.expires > Date.now()) return hit.value;

      const url = `${endpoint}?OC=${encodeURIComponent(options.oc)}&target=law&type=JSON&LM=${encodeURIComponent(lawName)}`;
      let value: string | undefined;
      try {
        const res = await fetcher(url, { signal: AbortSignal.timeout(8000) });
        if (res.ok) value = parseArticle(await res.json(), prefix);
      } catch {
        value = undefined;
      }
      cache.set(key, { value, expires: Date.now() + (value !== undefined ? ttlMs : negativeTtlMs) });
      return value;
    }
  };
}
