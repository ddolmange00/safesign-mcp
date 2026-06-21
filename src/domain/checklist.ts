// 사인 전 체크리스트 + 협상 문구 수집(결정론적).
import type { ContractType, Finding } from './types.js';

const BASE_CHECKLIST: Record<ContractType, string[]> = {
  lease: [
    '등기부등본으로 소유자 일치·선순위 근저당 확인',
    '입주 당일 전입신고 + 확정일자 받기',
    '특약사항을 한 줄씩 직접 확인',
    '계약금·잔금은 등기부상 소유자 계좌로 입금'
  ],
  employment: [
    '임금 구성·계산·지급방법·지급일이 서면에 명시됐는지 + 계약서 1부 교부 확인',
    '시급/월급이 2026년 최저임금(시급 10,320원) 이상인지 확인',
    '연장·야간·휴일 가산수당, 휴게시간, 주휴수당 규정 확인',
    '수습기간 급여 감액 요건(1년이상·3개월이내·비단순노무)·폭(최대 10%) 확인',
    '4대보험 가입 여부 확인'
  ],
  terms: ['자동연장·해지 조건 확인', '위약금·환불 규정 확인', '면책·책임 범위 확인'],
  service: ['과업 범위·검수 기준 확인', '대금 지급 시기·조건 확인', '지식재산권 귀속 확인'],
  unknown: ['핵심 의무·금액·기간·해지 조건을 직접 확인', '불리해 보이는 문구는 전문가에 질의']
};

function unique(items: string[]): string[] {
  return [...new Set(items.filter(Boolean))];
}

export function buildChecklist(type: ContractType, findings: Finding[]): string[] {
  return unique([...findings.map((f) => f.checkItem), ...BASE_CHECKLIST[type]]);
}

export function collectNegotiations(findings: Finding[]): string[] {
  return unique(findings.map((f) => f.negotiation ?? ''));
}
