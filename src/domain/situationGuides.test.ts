import { describe, expect, it } from 'vitest';
import { findGuides } from './situationGuides.js';
import { formatGuideResponse } from '../server/formatGuide.js';

describe('situationGuides · 상황 매칭', () => {
  it('원룸 계약 질의 → 원룸 가이드', () => {
    expect(findGuides('원룸 계약할 때 봐야 할 거')[0]?.id).toBe('realestate.oneroom');
  });

  it('교통사고 질의 → 교통사고 가이드(절차 포함)', () => {
    const g = findGuides('교통사고 났을때')[0];
    expect(g?.id).toBe('auto.accident');
    expect(g?.steps && g.steps.length).toBeGreaterThan(0);
  });

  it('보험 청구 질의 → 실손/상해보험 가이드', () => {
    expect(findGuides('실손보험 청구')[0]?.id).toBe('insurance.claim');
  });

  it('전세 질의 → 전세 가이드', () => {
    expect(findGuides('전세 주의사항')[0]?.id).toBe('realestate.jeonse');
  });

  // 회귀: 사이시옷 구어체("전셋집/월셋집")는 '전세'/'월세' substring을 포함하지 않아 미매칭됐던 버그
  it('전셋집 구어체 질의 → 전세 가이드', () => {
    expect(findGuides('전셋집 계약할 때 확인할 것')[0]?.id).toBe('realestate.jeonse');
  });

  it('월셋집 구어체 질의 → 원룸·월세 가이드', () => {
    expect(findGuides('월셋집 구할 때 뭐 봐야 해')[0]?.id).toBe('realestate.oneroom');
  });

  it('매칭 없으면 빈 배열', () => {
    expect(findGuides('점심메뉴추천')).toEqual([]);
  });
});

describe('formatGuideResponse', () => {
  it('가이드를 체크리스트로 포매팅한다', () => {
    const out = formatGuideResponse('원룸', findGuides('원룸'));
    expect(out).toContain('체크 가이드');
    expect(out).toContain('꼭 봐야 할 것');
    expect(out).toContain('챙길 서류');
    expect(out).toContain('흔한 함정');
    expect(out).toContain('참고');
  });

  it('매칭 없으면 카테고리 안내를 준다', () => {
    const out = formatGuideResponse('점심메뉴', []);
    expect(out).toContain('부동산');
    expect(out).toContain('교통사고');
  });
});
