// 순수 분석 오케스트레이션: 텍스트 → 분석결과. I/O·LLM 없음(테스트 100%).
// LLM 비전은 이 함수 "앞단"에서 텍스트를 만들어 넣는다(services/visionExtractor).
import type { AnalysisInput, AnalysisResult, ContractType, Finding } from './types.js';
import { classifyContractType } from './contractType.js';
import { runRules } from './clauseRules.js';
import { scoreFindings } from './riskScore.js';
import { computeSafety } from './safetyGrade.js';
import { attachCaseMatch } from './caseMatch.js';
import { buildChecklist } from './checklist.js';
import { DISCLAIMER, CTA } from './disclaimer.js';

/** 위험도 높은 순으로 정렬(red 먼저, 그 안에서 toxic 먼저). */
function sortFindings(findings: Finding[]): Finding[] {
  const levelRank = { red: 0, yellow: 1 } as const;
  const kindRank = { toxic: 0, missing: 1 } as const;
  return [...findings].sort(
    (a, b) => levelRank[a.level] - levelRank[b.level] || kindRank[a.kind] - kindRank[b.kind]
  );
}

/** finding 목록 → 정렬·사례매칭·점수·안전도·체크리스트까지 마감한 결과(순수). */
function finalize(contractType: ContractType, raw: Finding[]): AnalysisResult {
  const findings = sortFindings(raw).map(attachCaseMatch);
  const { score, overall } = scoreFindings(findings);
  const safety = computeSafety(findings);
  const checklist = buildChecklist(contractType, findings);
  return { contractType, overall, score, safety, findings, checklist, disclaimer: DISCLAIMER, cta: CTA };
}

export function analyzeContract(input: AnalysisInput): AnalysisResult {
  const text = input.text ?? '';
  const contractType = classifyContractType(text, input.docTypeHint);
  return finalize(contractType, runRules(text, contractType));
}

/**
 * 외부 데이터 대조 등으로 얻은 추가 finding을 병합하고 점수·안전도·체크리스트를 재계산(순수).
 * 서비스 레이어의 비동기 보강(enrich) 결과를 결정론적으로 반영하는 데 쓴다.
 */
export function withExtraFindings(result: AnalysisResult, extra: Finding[]): AnalysisResult {
  if (extra.length === 0) return result;
  return finalize(result.contractType, [...result.findings, ...extra]);
}
