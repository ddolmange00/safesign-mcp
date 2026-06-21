// 근로계약서에서 임금(시급/월급)을 추출(결정론·순수). 최저임금 자동 대조의 입력.
import { parseKoreanMoney } from './leaseFacts.js';

export interface WageFacts {
  /** 시급(원) */
  hourly?: number;
  /** 월급(원) */
  monthly?: number;
}

function num(s: string): number {
  return Number(s.replace(/[,\s]/g, '')) || 0;
}

/** "시급 9,500원", "시간급 10000원" → 원. (만/억 표기는 시급에 비현실적이라 직접 숫자만) */
function parseHourly(text: string): number | undefined {
  const m = text.match(/(?:시급|시간급|시간당)\s*([\d,]{3,})\s*원?/);
  if (m && m[1]) {
    const v = num(m[1]);
    return v > 0 ? v : undefined;
  }
  return undefined;
}

/** "월급 200만원", "월 급여 2,000,000원", "기본급 1,914,440원" → 원. */
function parseMonthly(text: string): number | undefined {
  // 라벨 직후 금액 토큰만 캡처(공백 건너 인접 금액 흡수 방지).
  const m = text.match(/(?:월\s*급여|월급|기본급|월\s*임금)\s*[:은는]?\s*([\d,.억천만]+\s*원?)/);
  if (m && m[1]) return parseKoreanMoney(m[1]);
  return undefined;
}

export function extractWage(text: string): WageFacts {
  const hourly = parseHourly(text);
  const monthly = parseMonthly(text);
  return {
    ...(hourly !== undefined ? { hourly } : {}),
    ...(monthly !== undefined ? { monthly } : {})
  };
}
