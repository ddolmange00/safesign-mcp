// 계약서 주소 텍스트 → 법정동코드(LAWD_CD 5자리) 해석. 전국 SIGUNGU 표 기반.
// 시도로 먼저 좁혀 동명 시군구(중구·동구 등) 충돌을 피하고, 시도가 없으면 전국에서 "유일할 때만" 매칭.
import { SIGUNGU } from './lawdCodes.js';

// 시도 키(데이터 표기) → 사용자 입력에서 나타날 수 있는 별칭들(긴 것 우선 매칭).
const SIDO_ALIASES: Array<[string, string[]]> = [
  ['서울', ['서울특별시', '서울']],
  ['부산', ['부산광역시', '부산']],
  ['대구', ['대구광역시', '대구']],
  ['인천', ['인천광역시', '인천']],
  ['광주', ['광주광역시', '광주']],
  ['대전', ['대전광역시', '대전']],
  ['울산', ['울산광역시', '울산']],
  ['세종', ['세종특별자치시', '세종시', '세종']],
  ['경기', ['경기도', '경기']],
  ['강원', ['강원특별자치도', '강원도', '강원']],
  ['충청북', ['충청북도', '충북']],
  ['충청남', ['충청남도', '충남']],
  ['전북', ['전북특별자치도', '전라북도', '전북']],
  ['전라남', ['전라남도', '전남']],
  ['경상북', ['경상북도', '경북']],
  ['경상남', ['경상남도', '경남']],
  ['제주', ['제주특별자치도', '제주도', '제주']]
];

function detectSido(norm: string): string | undefined {
  let best: { key: string; len: number } | undefined;
  for (const [key, aliases] of SIDO_ALIASES) {
    for (const a of aliases) {
      if (norm.includes(a) && (!best || a.length > best.len)) best = { key, len: a.length };
    }
  }
  return best?.key;
}

export interface ResolvedRegion {
  code: string;
  sido: string;
  sgg: string;
}

function matchRegion(norm: string, pool: typeof SIGUNGU, sidoScoped: boolean): ResolvedRegion | undefined {
  const hits: Array<{ e: (typeof SIGUNGU)[number]; len: number }> = [];
  for (const e of pool) {
    const full = e.sgg.replace(/\s+/g, '');
    const parts = e.sgg.split(' ');
    const last = (parts[parts.length - 1] ?? '').replace(/\s+/g, '');
    let len = 0;
    if (full.length >= 2 && norm.includes(full)) len = full.length;
    else if (last.length >= 2 && norm.includes(last)) len = last.length;
    if (len) hits.push({ e, len });
  }
  if (hits.length === 0) return undefined;
  const maxLen = Math.max(...hits.map((h) => h.len));
  const top = hits.filter((h) => h.len === maxLen);
  // 시도로 좁힌 경우 시군구는 유일 → 바로 채택. 전국 폴백은 코드가 유일할 때만(오탐 방지).
  if (!sidoScoped && new Set(top.map((h) => h.e.code)).size !== 1) return undefined;
  const e = top[0]!.e;
  return { code: e.code, sido: e.sido, sgg: e.sgg };
}

/** 주소 텍스트에서 시군구를 찾아 LAWD_CD를 반환. 못 찾거나 모호하면 undefined. */
export function resolveLawdCd(text: string): ResolvedRegion | undefined {
  const norm = text.replace(/\s+/g, '');
  if (norm.length < 2) return undefined;
  const sido = detectSido(norm);

  // 세종: 시군구가 없는 단일 특별자치시 — 시도만 인식되면 바로 채택(시군구 substring 매칭 불가).
  if (sido === '세종') {
    const e = SIGUNGU.find((s) => s.sido === '세종');
    if (e) return { code: e.code, sido: e.sido, sgg: e.sgg };
  }

  // 1) 시도 내에서 시군구 매칭(동명 충돌 방지).
  if (sido) {
    const within = matchRegion(norm, SIGUNGU.filter((s) => s.sido === sido), true);
    if (within) return within;
    // 광역시로 잡혔지만 그 안엔 없는 경우(예: "광주시 오포읍" → 경기 광주시)는 아래 전국 폴백으로.
  }
  // 2) 전국에서 코드가 유일할 때만 매칭.
  return matchRegion(norm, SIGUNGU, false);
}
