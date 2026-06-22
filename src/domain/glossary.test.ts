import { describe, expect, it } from 'vitest';
import { explainTerm } from './glossary.js';

describe('glossary · 용어 설명', () => {
  it('정확한 용어를 찾는다', () => {
    expect(explainTerm('확정일자')?.term).toBe('확정일자');
  });

  it('별칭/구어체 질의도 부분일치로 찾는다(회귀)', () => {
    expect(explainTerm('포괄임금이 뭐야')?.term).toBe('포괄임금제'); // 별칭 "포괄임금"
    expect(explainTerm('묵시적갱신 설명해줘')?.term).toBe('묵시적 갱신');
  });

  it('사전에 없으면 undefined', () => {
    expect(explainTerm('점심메뉴')).toBeUndefined();
  });
});
