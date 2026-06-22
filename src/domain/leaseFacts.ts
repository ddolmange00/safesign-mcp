// 임대차 계약서 텍스트에서 검증에 필요한 사실을 추출(결정론·순수).
// 외부 데이터 대조(시세 등)의 입력이 된다. 비전 추출이 붙으면 구조화 입력으로 대체 가능.
import { resolveLawdCd } from './lawdResolve.js';

export interface LeaseFacts {
  /** 보증금(원) */
  deposit?: number;
  /** 월세(원) */
  rent?: number;
  isJeonse: boolean;
  gu?: string;
  /** 국토부 실거래가 조회용 법정동 시군구코드(5자리) */
  lawdCd?: string;
}

function toNumber(s: string): number {
  return Number(s.replace(/[,\s]/g, '')) || 0;
}

/** "3억", "3.5억", "3억 5,000만", "5천만", "5000만원", "300,000,000원" → 원 단위 숫자. */
export function parseKoreanMoney(segment: string): number | undefined {
  let total = 0;
  let matched = false;
  // 억 — 소수점 허용("3.5억").
  const eok = segment.match(/(\d+(?:\.\d+)?)\s*억/);
  if (eok && eok[1]) {
    total += parseFloat(eok[1]) * 100_000_000;
    matched = true;
  }
  // 천만 — "5천만"(천이 사이라 아래 '만' 정규식엔 안 잡힘).
  const cheonman = segment.match(/(\d+(?:\.\d+)?)\s*천\s*만/);
  if (cheonman && cheonman[1]) {
    total += parseFloat(cheonman[1]) * 10_000_000;
    matched = true;
  }
  // 만 — "5,000만"(숫자가 만 앞에 인접한 경우만; "5천만"은 위에서 처리).
  const man = segment.match(/([\d,]+(?:\.\d+)?)\s*만/);
  if (man && man[1]) {
    total += parseFloat(man[1].replace(/,/g, '')) * 10_000;
    matched = true;
  }
  if (!matched) {
    const won = segment.match(/([\d,]{4,})\s*원/);
    if (won && won[1]) {
      total = toNumber(won[1]);
      matched = true;
    }
  }
  if (!matched) {
    // 단위 없는 큰 숫자(예: "300,000,000") → 원으로 간주. 10만원 이상만 채택해 잡음 숫자 배제.
    const bare = segment.match(/\d{1,3}(?:,\d{3})+|\d{7,}/);
    if (bare) {
      const n = toNumber(bare[0]);
      if (n >= 100_000) {
        total = n;
        matched = true;
      }
    }
  }
  return matched ? total : undefined;
}

function amountAfter(text: string, label: RegExp): number | undefined {
  const m = text.match(label);
  if (!m) return undefined;
  const from = (m.index ?? 0) + m[0].length;
  let tail = text.slice(from, from + 24);
  // "보증금 없음/0원/해당없음" 류는 금액 없음으로 본다(뒤따르는 월세 흡수 방지).
  if (/^\s*(없|0\s*원|해당\s*없|무\b)/.test(tail)) return undefined;
  // 줄/구분자 + 다음 금액 항목(월세·차임·관리비) 경계에서 끊어, 한 줄에 같이 적힌
  // 다른 금액(예: "보증금 3억 월세 50만원")을 보증금이 흡수하지 않게 한다(콤마는 천단위라 제외).
  tail = tail.split(/[\n;]|월\s*세|월\s*차임|차임|관리비/)[0] ?? tail;
  return parseKoreanMoney(tail);
}

export function extractLeaseFacts(text: string): LeaseFacts {
  const deposit = amountAfter(text, /보증금/);
  const rent = amountAfter(text, /(월\s*차임|월세|차임)/);
  const isJeonse = /전세/.test(text) || (deposit !== undefined && (rent === undefined || rent === 0));

  // 전국 시군구 → 법정동코드(LAWD_CD). 시도로 좁혀 동명 시군구 충돌 방지.
  const region = resolveLawdCd(text);
  const gu = region?.sgg;
  const lawdCd = region?.code;

  return {
    ...(deposit !== undefined ? { deposit } : {}),
    ...(rent !== undefined ? { rent } : {}),
    isJeonse,
    ...(gu ? { gu } : {}),
    ...(lawdCd ? { lawdCd } : {})
  };
}
