import { describe, expect, it } from 'vitest';
import { attachCaseMatch } from './caseMatch.js';
import type { Finding } from './types.js';

const base = (id: string): Finding => ({ id, kind: 'toxic', level: 'red', title: '', why: '', lawRefs: [], checkItem: '' });

describe('caseMatch · 분쟁 다발 유형 매칭', () => {
  it('알려진 독소조항에 빈도·예상피해·권장수정안을 붙인다', () => {
    const f = attachCaseMatch(base('lease.deposit_next_tenant'));
    expect(f.caseMatch?.frequency).toBe('high');
    expect(f.caseMatch?.predictedHarm.length).toBeGreaterThan(0);
    expect(f.caseMatch?.recommendedFix).toContain('동시이행'); // 임의 "14일" 제거됨
  });

  it('matchRate 같은 통계 수치 필드는 노출하지 않는다', () => {
    const cm = attachCaseMatch(base('lease.deposit_next_tenant')).caseMatch as unknown as Record<string, unknown>;
    expect(cm['matchRate']).toBeUndefined();
  });

  it('매칭 데이터가 없으면 그대로 둔다', () => {
    expect(attachCaseMatch(base('unknown.rule')).caseMatch).toBeUndefined();
  });

  it('이미 caseMatch가 있으면 덮어쓰지 않는다', () => {
    const f: Finding = { ...base('lease.deposit_next_tenant'), caseMatch: { frequency: 'medium', caseType: 'x', predictedHarm: [] } };
    expect(attachCaseMatch(f).caseMatch?.caseType).toBe('x');
  });
});
