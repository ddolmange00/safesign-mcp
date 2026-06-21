// 최저임금 상수(연도 분리). phd-verifier 검증: 고용노동부 고시 제2025-47호.
// 209h = 주40 + 유급주휴8 환산(주휴 포함). 월급제 위반 판정 시 이 값 그대로 사용(주휴 이중계산 금지).
export interface MinimumWage {
  year: number;
  hourly: number;
  monthly: number;
  monthlyHours: number;
}

export const MINIMUM_WAGE_2026: MinimumWage = {
  year: 2026,
  hourly: 10_320,
  monthly: 2_156_880,
  monthlyHours: 209
};

/** 수습 감액 하한(최대 10% 감액 = 90% 지급). 요건: 1년 이상 계약·수습 3개월 이내·비단순노무. */
export const PROBATION_FLOOR_2026 = Math.round(MINIMUM_WAGE_2026.hourly * 0.9); // 9288
