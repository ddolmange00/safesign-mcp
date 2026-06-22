import { describe, expect, it } from 'vitest';
import { runRules } from './clauseRules.js';

describe('serviceRules · 용역/도급 (대금 지급시기 오탐 회귀)', () => {
  it('"검수 후 지급"처럼 기일이 없으면 대금시기 불명확으로 잡는다', () => {
    const ids = runRules('용역계약. 산출물 검수 완료 후 지급한다.', 'service').map((f) => f.id);
    expect(ids).toContain('service.payment_unclear');
  });

  it('"검수 완료 후 30일 이내 지급"(구체 기일)은 오탐하지 않는다(회귀)', () => {
    const ids = runRules('용역계약. 산출물 검수 완료 후 30일 이내 지급한다.', 'service').map((f) => f.id);
    expect(ids).not.toContain('service.payment_unclear');
  });
});
