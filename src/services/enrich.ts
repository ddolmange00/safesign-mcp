// 분석 결과를 외부 데이터로 보강(부수효과 허용). 도메인 순수성을 깨지 않게 서비스에 둔다.
import type { AnalysisResult } from '../domain/types.js';
import { extractLeaseFacts } from '../domain/leaseFacts.js';
import { assessMarketRisk } from '../domain/marketRisk.js';
import { withExtraFindings } from '../domain/analyzeContract.js';
import type { MarketDataClient } from '../integrations/realEstate.js';

export interface EnrichDeps {
  market?: MarketDataClient | undefined;
}

/**
 * 임대차 계약이면 인근 전세 실거래로 시세 위험을 대조해 finding을 추가한다.
 * 어떤 단계가 실패해도 원본 결과를 그대로 돌려준다(graceful degradation).
 */
export async function enrichAnalysis(result: AnalysisResult, text: string, deps: EnrichDeps): Promise<AnalysisResult> {
  if (result.contractType !== 'lease' || !deps.market) return result;
  const facts = extractLeaseFacts(text);
  if (facts.deposit === undefined || !facts.lawdCd) return result;
  try {
    const stats = await deps.market.lookupMarketStats(facts.lawdCd);
    const finding = assessMarketRisk(facts, stats);
    return finding ? withExtraFindings(result, [finding]) : result;
  } catch {
    return result;
  }
}
