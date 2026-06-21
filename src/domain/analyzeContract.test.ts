import { describe, expect, it } from 'vitest';
import { analyzeContract } from './analyzeContract.js';

const TOXIC_LEASE = `주택임대차계약서
임대인과 임차인은 임대차계약을 체결한다. 보증금 3억원, 전세.
특약: 보증금은 다음 임차인이 들어온 후 반환한다. 원상복구는 일체 임차인이 부담한다.`;

describe('analyzeContract · 순수 오케스트레이션', () => {
  it('독소조항이 있는 전세 계약은 종합 red로 판정한다', () => {
    const r = analyzeContract({ text: TOXIC_LEASE });
    expect(r.contractType).toBe('lease');
    expect(r.overall).toBe('red');
    expect(r.score).toBeGreaterThan(0);
    expect(r.findings.some((f) => f.id === 'lease.deposit_next_tenant')).toBe(true);
  });

  it('체크리스트·면책·CTA가 항상 채워진다', () => {
    const r = analyzeContract({ text: TOXIC_LEASE });
    expect(r.checklist.length).toBeGreaterThan(0);
    expect(r.disclaimer).toBeTruthy();
    expect(r.cta).toBeTruthy();
  });

  it('red 발견이 yellow보다 먼저 정렬된다', () => {
    const r = analyzeContract({ text: TOXIC_LEASE });
    const firstYellow = r.findings.findIndex((f) => f.level === 'yellow');
    const lastRed = r.findings.map((f) => f.level).lastIndexOf('red');
    if (firstYellow !== -1 && lastRed !== -1) expect(lastRed).toBeLessThan(firstYellow);
  });

  it('빈 입력에도 죽지 않고 결과를 돌려준다', () => {
    const r = analyzeContract({ text: '' });
    expect(r.disclaimer).toBeTruthy();
    expect(Array.isArray(r.findings)).toBe(true);
  });
});
