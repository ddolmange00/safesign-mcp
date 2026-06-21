// 시세 대조 위험 판정(순수). 박사 검수 반영:
// 깡통전세 = 전세가율(보증금 ÷ "매매" 실거래가) ≥ 80% 가 표준 정의.  (이전: 전세 중앙값 대비 → 오류, 강등)
// 보조 강신호: 보증금 > 공시가격 × 126%(= 공시가격×140%×90%, HUG 전세보증 가입 한도) → 가입 불가.
import type { Finding } from './types.js';
import type { LeaseFacts } from './leaseFacts.js';
import { refs } from './lawRefs.js';

/** 인근 시세 통계(만원). integrations가 생산, domain이 소비. */
export interface MarketStats {
  /** 인근 매매 실거래 중앙값(전세가율 분모 — 1순위) */
  medianSaleManwon?: number;
  saleSampleCount?: number;
  /** 공시가격(HUG 한도 계산용 — 2순위) */
  officialPriceManwon?: number;
  /** 인근 전세 실거래 중앙값(보조 "과다 책정" 신호 — 3순위 폴백) */
  medianJeonseManwon?: number;
  /** 전세 표본 수 */
  sampleCount: number;
}

const JEONSE_RATIO_RED = 0.8; // 전세가율 80% 이상 → 깡통전세 위험(업계·국토부 통용)
const JEONSE_RATIO_YELLOW = 0.7;
const HUG_LIMIT_MULT = 1.26; // 공시가격 × 140% × 90%
const OVERPRICED_RATIO = 1.3; // 전세 중앙값 대비 과다(참고용 폴백)
const MIN_SAMPLES = 3;

export function assessMarketRisk(facts: LeaseFacts, stats: MarketStats | undefined): Finding | undefined {
  if (!facts.isJeonse || facts.deposit === undefined || !stats) return undefined;
  const depositManwon = Math.round(facts.deposit / 10_000);
  if (depositManwon <= 0) return undefined;

  // 1순위: 전세가율(보증금 ÷ 매매 실거래 중앙값)
  if (stats.medianSaleManwon && (stats.saleSampleCount ?? 0) >= MIN_SAMPLES) {
    const ratio = depositManwon / stats.medianSaleManwon;
    if (ratio >= JEONSE_RATIO_YELLOW) {
      const level: 'red' | 'yellow' = ratio >= JEONSE_RATIO_RED ? 'red' : 'yellow';
      const pct = Math.round(ratio * 100);
      return {
        id: 'lease.deposit_vs_market',
        kind: 'toxic',
        level,
        title: `전세가율 ${pct}% — 깡통전세 위험`,
        why: `전세가율(보증금÷매매 시세)이 ${pct}%로, 매매가에 가까울수록 집이 경매로 넘어갈 때 보증금 회수가 어려울 수 있어요. 통상 80% 이상을 위험 신호로 봅니다.`,
        evidence: `${facts.gu ?? '인근'} 매매 실거래 중앙값 ${stats.medianSaleManwon.toLocaleString()}만원 · 본 계약 보증금 ${depositManwon.toLocaleString()}만원 (전세가율 ${pct}%, 매매 표본 ${stats.saleSampleCount}건)`,
        lawRefs: refs('우선변제', '최우선변제'),
        checkItem: '전세가율이 높을수록 위험합니다. 전세보증금반환보증(HUG 등) 가입 가능 여부를 반드시 확인하세요.',
        negotiation: '전세가율이 높아 보증보험 가입을 계약 조건으로 하고 싶다는 의사를 전달하세요.'
      };
    }
  }

  // 2순위: 공시가격 × 126% 초과 → HUG 전세보증 가입 한도 초과(강한 red 신호)
  if (stats.officialPriceManwon && stats.officialPriceManwon > 0) {
    if (depositManwon > stats.officialPriceManwon * HUG_LIMIT_MULT) {
      return {
        id: 'lease.deposit_vs_market',
        kind: 'toxic',
        level: 'red',
        title: '보증금이 전세보증보험 가입 한도 초과',
        why: '보증금이 공시가격 기준 전세보증금반환보증(HUG) 가입 한도(공시가격×126%)를 넘어, 보증보험 가입이 어려울 수 있어요. 미반환 시 직접 손실 위험이 큽니다.',
        evidence: `공시가격 ${stats.officialPriceManwon.toLocaleString()}만원 × 126% < 보증금 ${depositManwon.toLocaleString()}만원`,
        lawRefs: refs('우선변제', '최우선변제'),
        checkItem: '공시가격 대비 보증금 수준과 HUG/HF 보증 가입 가능 여부를 확인하세요.',
        negotiation: '보증보험 가입이 가능한 수준으로 보증금 조정 또는 보증부 월세 전환을 협의해보세요.'
      };
    }
  }

  // 3순위(폴백): 인근 "전세" 중앙값 대비 과다 — 깡통전세 단정 아님, 참고용 약신호.
  if (stats.medianJeonseManwon && stats.sampleCount >= MIN_SAMPLES) {
    const ratio = depositManwon / stats.medianJeonseManwon;
    if (ratio >= OVERPRICED_RATIO) {
      const pct = Math.round(ratio * 100);
      return {
        id: 'lease.deposit_overpriced',
        kind: 'toxic',
        level: 'yellow',
        title: '보증금이 인근 전세 시세 대비 높음 (참고)',
        why: `보증금이 같은 지역 전세 실거래 중앙값보다 높아요(약 ${pct}% 수준). 깡통전세 여부는 매매가·공시가 기준 전세가율로 확인이 필요해요.`,
        evidence: `${facts.gu ?? '인근'} 전세 실거래 중앙값 ${stats.medianJeonseManwon.toLocaleString()}만원 · 본 계약 ${depositManwon.toLocaleString()}만원 (참고 표본 ${stats.sampleCount}건)`,
        lawRefs: refs('우선변제'),
        checkItem: '매매 실거래가·공시가격 대비 전세가율(80% 이상 위험)을 확인하고 보증보험 가입 여부를 점검하세요.',
        negotiation: '전세가율 확인 후 보증보험 가입을 계약 조건으로 요청하세요.'
      };
    }
  }

  return undefined;
}
