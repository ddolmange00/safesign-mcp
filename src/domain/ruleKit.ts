// 룰 엔진 공용 키트. 계약 유형별 룰 모듈(lease/employment/...)이 공유한다.
// 결정론·순수. "판정"의 공통 기계. (유형별 룰 데이터는 각 모듈에 둔다.)
import type { Finding, LawRef } from './types.js';
import { maskPII } from './privacy.js';

export interface ToxicRule {
  id: string;
  kind: 'toxic';
  level: 'red' | 'yellow';
  title: string;
  why: string;
  re: RegExp;
  /** 부정 가드: re가 매치돼도 이 패턴이 함께 있으면 위험 아님으로 본다(안전 문구 오탐 방지). */
  unless?: RegExp;
  lawRefs: LawRef[];
  checkItem: string;
  negotiation?: string;
}

export interface MissingRule {
  id: string;
  kind: 'missing';
  level: 'red' | 'yellow';
  title: string;
  why: string;
  /** 이 보호장치의 존재 신호. 없으면(=매치 실패) 위험으로 본다. */
  presence: RegExp;
  /** 이 룰을 적용할 조건. 미지정이면 항상 적용. */
  appliesIf?: RegExp;
  lawRefs: LawRef[];
  checkItem: string;
  negotiation?: string;
}

/** 매치 위치 주변을 근거로 잘라 PII 마스킹 후 반환. */
export function findEvidence(normalized: string, re: RegExp): string | undefined {
  const m = re.exec(normalized);
  if (!m) return undefined;
  const start = Math.max(0, m.index - 10);
  const end = Math.min(normalized.length, m.index + m[0].length + 10);
  return maskPII(normalized.slice(start, end));
}

export function runToxicRules(rules: ToxicRule[], normalized: string): Finding[] {
  const out: Finding[] = [];
  for (const r of rules) {
    if (!r.re.test(normalized)) continue;
    if (r.unless && r.unless.test(normalized)) continue; // 안전 문구가 함께 있으면 오탐 제외
    const evidence = findEvidence(normalized, r.re);
    out.push({
      id: r.id,
      kind: r.kind,
      level: r.level,
      title: r.title,
      why: r.why,
      ...(evidence ? { evidence } : {}),
      lawRefs: r.lawRefs,
      checkItem: r.checkItem,
      ...(r.negotiation ? { negotiation: r.negotiation } : {})
    });
  }
  return out;
}

export function runMissingRules(rules: MissingRule[], normalized: string): Finding[] {
  const out: Finding[] = [];
  for (const r of rules) {
    if (r.appliesIf && !r.appliesIf.test(normalized)) continue;
    if (r.presence.test(normalized)) continue;
    out.push({
      id: r.id,
      kind: r.kind,
      level: r.level,
      title: r.title,
      why: r.why,
      lawRefs: r.lawRefs,
      checkItem: r.checkItem,
      ...(r.negotiation ? { negotiation: r.negotiation } : {})
    });
  }
  return out;
}
