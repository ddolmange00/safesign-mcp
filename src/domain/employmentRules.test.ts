import { describe, expect, it } from 'vitest';
import { analyzeContract } from './analyzeContract.js';
import { classifyContractType } from './contractType.js';
import { runRules } from './clauseRules.js';

const BAD_EMPLOYMENT = `근로계약서
사용자와 근로자는 다음과 같이 근로계약을 체결한다. 시급 9,000원.
수습기간 3개월 동안 최저임금의 80%를 지급한다.
중도 퇴사 시 위약금 100만원을 배상한다. 회사는 임의로 즉시 해고할 수 있다.`;

describe('employmentRules · 근로계약', () => {
  it('근로계약으로 분류한다', () => {
    expect(classifyContractType(BAD_EMPLOYMENT)).toBe('employment');
  });

  it('시급이 최저임금 미만이면 red로 잡는다', () => {
    const ids = runRules(BAD_EMPLOYMENT, 'employment');
    const f = ids.find((x) => x.id === 'employment.below_minimum_wage');
    expect(f?.level).toBe('red');
    expect(f?.evidence).toContain('9,000');
  });

  it('위약금 예정·즉시해고·수습감액을 잡는다', () => {
    const ids = runRules(BAD_EMPLOYMENT, 'employment').map((f) => f.id);
    expect(ids).toContain('employment.penalty_clause');
    expect(ids).toContain('employment.dismissal_notice');
    expect(ids).toContain('employment.probation_wage_cut');
  });

  it('가산수당·휴게시간·주휴수당 누락을 역탐지한다', () => {
    const ids = runRules(BAD_EMPLOYMENT, 'employment').map((f) => f.id);
    expect(ids).toContain('employment.missing_overtime_premium');
    expect(ids).toContain('employment.missing_break_time');
    expect(ids).toContain('employment.missing_weekly_holiday_pay');
  });

  it('"1년 내 퇴사 시 손해배상" 같은 기간형 퇴사 위약도 잡는다(회귀)', () => {
    const ids = runRules('근로계약서. 사용자와 근로자. 1년 내 퇴사 시 손해배상한다.', 'employment').map((f) => f.id);
    expect(ids).toContain('employment.penalty_clause');
  });

  it('"수습기간 동일 급여 지급"(감액 아님)은 수습감액으로 오탐하지 않는다(회귀)', () => {
    const text = '근로계약서. 사용자와 근로자. 시급 12,000원. 수습기간에도 동일 급여를 지급한다.';
    const ids = runRules(text, 'employment').map((f) => f.id);
    expect(ids).not.toContain('employment.probation_wage_cut');
  });

  it('월급제는 209h 환산 미달 시 yellow(의심)으로 처리', () => {
    const text = '근로계약서. 사용자와 근로자. 월급 150만원. 지급일 매월 25일. 휴게시간 1시간. 주휴수당 지급. 연장근로수당 지급.';
    const f = runRules(text, 'employment').find((x) => x.id === 'employment.below_minimum_wage');
    expect(f?.level).toBe('yellow');
  });

  it('analyzeContract가 근로계약을 종합 판정하고 안전도를 매긴다', () => {
    const r = analyzeContract({ text: BAD_EMPLOYMENT });
    expect(r.contractType).toBe('employment');
    expect(r.overall).toBe('red');
    expect(r.findings.some((f) => f.caseMatch)).toBe(true);
    expect(r.safety.grade).toMatch(/[A-F]/);
  });
});
