import { describe, expect, it } from 'vitest';
import { analyzeContract } from './analyzeContract.js';
import { plainSummary } from './plainLanguage.js';

const TOXIC_LEASE = '주택임대차계약서. 전세 보증금 3억원. 특약: 보증금은 다음 임차인이 들어온 후 반환한다.';

describe('plainLanguage · 부모님/친구 쉬운 설명', () => {
  it('"쉽게 말하면"과 안전도 점수로 시작한다', () => {
    const out = plainSummary(analyzeContract({ text: TOXIC_LEASE }));
    expect(out).toContain('쉽게 말하면');
    expect(out).toContain('안전도');
  });

  it('핵심 위험을 비유로 풀어주고 행동을 제시한다', () => {
    const out = plainSummary(analyzeContract({ text: TOXIC_LEASE }));
    expect(out).toContain('다음 세입자'); // 쉬운 말 팁
    expect(out).toContain('이렇게 해요');
  });

  it('조문 번호 같은 전문용어를 노출하지 않는다', () => {
    const out = plainSummary(analyzeContract({ text: TOXIC_LEASE }));
    expect(out).not.toMatch(/제\d+조/);
  });

  it('빈 입력에도 안전한 안내를 준다', () => {
    const out = plainSummary(analyzeContract({ text: '' }));
    expect(out).toContain('쉽게 말하면');
    expect(out).toContain('전문가');
  });
});
