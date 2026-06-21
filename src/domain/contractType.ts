// 계약 유형 분류(결정론적 키워드 점수). LLM 힌트가 있으면 우선.
import type { ContractType } from './types.js';

const SIGNALS: Record<Exclude<ContractType, 'unknown'>, RegExp[]> = {
  lease: [/임대차/, /보증금/, /임대인/, /임차인/, /전세/, /월세/, /전입신고/, /확정일자/, /임대료/],
  employment: [/근로계약/, /근로자/, /사용자/, /임금/, /수습/, /연봉/, /시급/, /근로시간/, /퇴직금/],
  terms: [/약관/, /회원/, /서비스\s*이용/, /이용약관/, /구독/, /해지/],
  service: [/용역/, /도급/, /외주/, /납품/, /검수/, /과업/]
};

export function classifyContractType(text: string, hint?: ContractType): ContractType {
  if (hint && hint !== 'unknown') return hint;
  const normalized = text.replace(/\s+/g, '');
  let best: ContractType = 'unknown';
  let bestScore = 0;
  for (const [type, sigs] of Object.entries(SIGNALS) as Array<[Exclude<ContractType, 'unknown'>, RegExp[]]>) {
    const score = sigs.reduce((acc, re) => acc + (re.test(normalized) ? 1 : 0), 0);
    if (score > bestScore) {
      bestScore = score;
      best = type;
    }
  }
  // 신호가 너무 약하면 unknown으로 두어 graceful하게 일반 점검만 한다.
  return bestScore >= 2 ? best : 'unknown';
}
