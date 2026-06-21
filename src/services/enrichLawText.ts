// 조문 원문이 비어있는 lawRef를 국가법령정보센터 API로 채운다(curated가 대부분 채우므로 보완용).
// 점수에는 영향 없음(근거 자구만 보강). graceful — 실패 시 원본 유지.
import type { AnalysisResult, Finding, LawRef } from '../domain/types.js';
import type { LawArticleClient } from '../integrations/lawGo.js';

export interface LawEnrichDeps {
  lawArticles?: LawArticleClient | undefined;
}

export async function enrichLawText(result: AnalysisResult, deps: LawEnrichDeps): Promise<AnalysisResult> {
  if (!deps.lawArticles) return result;

  // 원문이 없는 ref만 골라 중복 제거 후 조회.
  const missing = new Map<string, LawRef>();
  for (const f of result.findings) {
    for (const ref of f.lawRefs) {
      if (!ref.text) missing.set(`${ref.law}|${ref.article}`, ref);
    }
  }
  if (missing.size === 0) return result;

  const fetched = new Map<string, string>();
  await Promise.all(
    [...missing.entries()].map(async ([k, ref]) => {
      try {
        const text = await deps.lawArticles!.fetchArticleText(ref.law, ref.article);
        if (text) fetched.set(k, text);
      } catch {
        /* graceful */
      }
    })
  );
  if (fetched.size === 0) return result;

  const findings: Finding[] = result.findings.map((f) => ({
    ...f,
    lawRefs: f.lawRefs.map((ref) => {
      const t = fetched.get(`${ref.law}|${ref.article}`);
      return ref.text || !t ? ref : { ...ref, text: t };
    })
  }));
  return { ...result, findings };
}
