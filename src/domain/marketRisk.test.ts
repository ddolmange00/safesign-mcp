import { describe, expect, it } from 'vitest';
import { assessMarketRisk } from './marketRisk.js';
import type { LeaseFacts } from './leaseFacts.js';

const jeonse = (depositWon: number): LeaseFacts => ({ deposit: depositWon, isJeonse: true, gu: '강서구', lawdCd: '11500' });

describe('marketRisk · 전세가율 기반 판정(박사 검수 반영)', () => {
  it('전세가율 80% 이상이면 red(깡통전세) — 매매가 분모', () => {
    // 보증금 3.5억 / 매매 4억 = 87.5%
    const f = assessMarketRisk(jeonse(350_000_000), { medianSaleManwon: 40_000, saleSampleCount: 10, sampleCount: 0 });
    expect(f?.level).toBe('red');
    expect(f?.id).toBe('lease.deposit_vs_market');
    expect(f?.title).toContain('전세가율');
  });

  it('전세가율 70~80%면 yellow', () => {
    // 3억 / 4억 = 75%
    const f = assessMarketRisk(jeonse(300_000_000), { medianSaleManwon: 40_000, saleSampleCount: 10, sampleCount: 0 });
    expect(f?.level).toBe('yellow');
  });

  it('전세가율 70% 미만이면 위험 없음', () => {
    // 2.4억 / 4억 = 60%
    expect(assessMarketRisk(jeonse(240_000_000), { medianSaleManwon: 40_000, saleSampleCount: 10, sampleCount: 0 })).toBeUndefined();
  });

  it('매매가 없고 공시가격 × 126% 초과면 red(HUG 한도 초과)', () => {
    // 보증금 3억 > 공시가격 2억 × 1.26 = 2.52억
    const f = assessMarketRisk(jeonse(300_000_000), { officialPriceManwon: 20_000, sampleCount: 0 });
    expect(f?.level).toBe('red');
    expect(f?.title).toContain('보증보험');
  });

  it('매매·공시가 없으면 전세 중앙값 대비 과다는 yellow(참고)로 강등', () => {
    const f = assessMarketRisk(jeonse(330_000_000), { medianJeonseManwon: 25_000, sampleCount: 12 });
    expect(f?.level).toBe('yellow');
    expect(f?.id).toBe('lease.deposit_overpriced');
    expect(f?.title).toContain('참고');
  });

  it('표본 부족·전세 아님·통계 없음은 스킵', () => {
    expect(assessMarketRisk(jeonse(350_000_000), { medianSaleManwon: 40_000, saleSampleCount: 2, sampleCount: 0 })).toBeUndefined();
    expect(assessMarketRisk({ deposit: 350_000_000, isJeonse: false }, { medianSaleManwon: 40_000, saleSampleCount: 10, sampleCount: 0 })).toBeUndefined();
    expect(assessMarketRisk(jeonse(350_000_000), undefined)).toBeUndefined();
  });
});
