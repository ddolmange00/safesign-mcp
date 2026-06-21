// 계약 분석 파이프라인(입력→추출→판정→외부보강). MCP 도구와 데모 REST가 공유하는 단일 진입점.
// graceful: 어떤 단계가 실패해도 가능한 결과 또는 안내를 돌려준다.
import type { AnalysisResult, ContractType } from '../domain/types.js';
import { analyzeContract } from '../domain/analyzeContract.js';
import { enrichAnalysis } from './enrich.js';
import { enrichLawText } from './enrichLawText.js';
import { extractContractText, type ExtractSources } from './extractContractText.js';
import type { MarketDataClient } from '../integrations/realEstate.js';
import type { LawArticleClient } from '../integrations/lawGo.js';
import type { VisionExtractor } from './visionExtractor.js';
import type { PdfExtractor } from './pdfExtractor.js';

export interface AnalyzeInput extends ExtractSources {
  docType?: string;
}

export interface AnalyzeServiceDeps {
  market?: MarketDataClient | undefined;
  vision?: VisionExtractor | undefined;
  pdf?: PdfExtractor | undefined;
  lawArticles?: LawArticleClient | undefined;
}

export interface AnalyzeOutcome {
  result?: AnalysisResult;
  source: 'text' | 'pdf' | 'image' | 'none';
  note?: string;
}

export async function runContractAnalysis(input: AnalyzeInput, deps: AnalyzeServiceDeps = {}): Promise<AnalyzeOutcome> {
  const extracted = await extractContractText(input, { vision: deps.vision, pdf: deps.pdf });
  if (!extracted.text) {
    return { source: 'none', note: extracted.note ?? '점검할 계약서 텍스트·사진·PDF 중 하나를 보내주세요.' };
  }
  const base = analyzeContract({ text: extracted.text, ...(input.docType ? { docTypeHint: input.docType as ContractType } : {}) });
  const enriched = await enrichAnalysis(base, extracted.text, { market: deps.market });
  const result = await enrichLawText(enriched, { lawArticles: deps.lawArticles });
  return { result, source: extracted.source };
}
