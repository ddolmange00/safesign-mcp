import { describe, expect, it } from 'vitest';
import { runRules } from './clauseRules.js';

describe('termsRules · 약관 (과도 위약금 오탐 회귀)', () => {
  it('중도해지 잔여기간 위약금 전액 청구는 과도 위약금으로 잡는다', () => {
    const ids = runRules('이용약관. 중도 해지 시 잔여 기간 요금 전액을 위약금으로 청구한다.', 'terms').map((f) => f.id);
    expect(ids).toContain('terms.excessive_penalty');
  });

  it('"잔여기간 요금 전액 환불"(소비자 유리)은 오탐하지 않는다(회귀)', () => {
    const ids = runRules('이용약관. 중도 해지 시 잔여 기간 요금을 전액 환불한다.', 'terms').map((f) => f.id);
    expect(ids).not.toContain('terms.excessive_penalty');
  });
});
