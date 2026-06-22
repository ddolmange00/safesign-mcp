// 독소·불리·누락 조항 룰 디스패처. **여기가 "판정"의 자리다(LLM 아님).** 결정론·순수.
// 공통 기계는 ruleKit, 유형별 룰 데이터는 각 모듈(lease=여기, employment=employmentRules).
// ⚠️ 모든 조문/표현은 phd-verifier가 1차 출처로 검증(docs/legal/verification-log.md).
import type { ContractType, Finding } from './types.js';
import { refs } from './lawRefs.js';
import { runToxicRules, runMissingRules, type ToxicRule, type MissingRule } from './ruleKit.js';
import { runEmployment } from './employmentRules.js';
import { TERMS_TOXIC, TERMS_MISSING } from './termsRules.js';
import { SERVICE_TOXIC, SERVICE_MISSING } from './serviceRules.js';

const LEASE_TOXIC: ToxicRule[] = [
  {
    id: 'lease.deposit_next_tenant',
    kind: 'toxic',
    level: 'red',
    title: '보증금 반환을 "다음 세입자"에 연동',
    why: '다음 임차인이 구해져야 보증금을 돌려준다는 특약은 반환 시점을 임대인 사정에 묶어 임차인에게 불리할 수 있어요.',
    re: /(다음|새).{0,4}(세입자|임차인).{0,20}(들어|입주|구해|구하|계약).{0,20}(반환|돌려|지급)|(반환|돌려|지급).{0,20}(다음|새).{0,4}(세입자|임차인)/,
    // "다음 임차인 여부와 무관하게 반환"(권장 안전 문구)은 위험이 아니므로 제외.
    unless: /(?:다음|새)(?:임차인|세입자)[가-힣]{0,5}(?:무관|관계없|상관없)|(?:무관|관계없|상관없)[가-힣]{0,6}(?:다음|새)(?:임차인|세입자)/,
    lawRefs: refs('동시이행'),
    checkItem: '보증금 반환 시점을 "계약 종료일"로 명시했는지 확인',
    negotiation: '“보증금은 다음 임차인 여부와 무관하게 계약 종료일에 반환한다”로 수정 요청드립니다.'
  },
  {
    id: 'lease.jesojeon_hwahae',
    kind: 'toxic',
    level: 'red',
    title: '제소전화해 조항',
    why: '제소전화해는 분쟁 시 재판 없이 강제집행(명도)이 가능해 임차인에게 매우 불리할 수 있어요.',
    re: /제소전\s*화해|제소전화해/,
    lawRefs: refs('제소전화해'),
    checkItem: '제소전화해 조항의 의미를 전문가와 확인',
    negotiation: '제소전화해 조항은 삭제 또는 조건 완화를 요청드립니다.'
  },
  {
    id: 'lease.restore_all',
    kind: 'toxic',
    level: 'yellow',
    title: '원상복구 범위 과도',
    why: '“일체/전부 원상복구”는 통상의 사용으로 인한 자연 마모까지 임차인에게 떠넘길 수 있어요.',
    re: /원상복구.{0,12}(일체|전부|모든|모두)|(일체|전부|모든|모두).{0,12}원상복구/,
    lawRefs: [],
    checkItem: '원상복구에서 "통상의 사용에 따른 손모 제외"를 명시했는지 확인',
    negotiation: '“통상적인 사용으로 인한 손모는 원상복구 대상에서 제외한다”를 추가 요청드립니다.'
  },
  {
    id: 'lease.repair_on_tenant',
    kind: 'toxic',
    level: 'yellow',
    title: '수선·하자 책임 임차인 전가',
    why: '주요 설비 수선 의무는 통상 임대인에게 있는데, 이를 임차인 부담으로 돌리는 조항일 수 있어요.',
    re: /(수리|수선|하자|보일러|누수).{0,12}(임차인|세입자).{0,8}(부담|책임)|(임차인|세입자).{0,12}(수리|수선|하자|보일러|누수)\s*(?:비|비용)?.{0,6}(부담|책임)/,
    lawRefs: refs('임대인수선의무'),
    checkItem: '주요 설비(보일러·누수 등) 수선 책임 주체 확인',
    negotiation: '“주요 설비의 수선 의무는 임대인이 부담한다”로 명확히 해주시길 요청드립니다.'
  },
  {
    id: 'lease.penalty_excessive',
    kind: 'toxic',
    level: 'yellow',
    title: '중도해지 위약금 과다 가능',
    why: '중도해지 시 과도한 위약금·손해배상 조항은 임차인에게 불리할 수 있어요.',
    re: /중도\s*해지.{0,24}(위약금|손해\s*배상|배상)/,
    lawRefs: refs('손해배상예정'),
    checkItem: '중도해지 위약금 수준이 합리적인지 확인',
    negotiation: '중도해지 위약금을 합리적 범위로 조정 요청드립니다.'
  }
];

const LEASE_MISSING: MissingRule[] = [
  {
    id: 'lease.missing_confirm_date',
    kind: 'missing',
    level: 'yellow',
    title: '확정일자·전입신고 보호 미언급',
    why: '확정일자와 전입신고는 보증금을 지키는 핵심 장치인데 계약서에 언급이 없어요.',
    presence: /확정일자|전입신고/,
    lawRefs: refs('대항력', '우선변제'),
    checkItem: '잔금·입주 당일 전입신고 + 확정일자 받기(보증금 보호의 기본)'
  },
  {
    id: 'lease.missing_deposit_guarantee',
    kind: 'missing',
    level: 'yellow',
    title: '전세보증금반환보증 특약 부재',
    why: '전세로 보이는데 보증금 반환보증(HUG 등) 관련 특약이 보이지 않아요. 가입 가능 여부 확인이 필요해요.',
    presence: /반환보증|보증보험|보증\s*가입|HUG|허그/i,
    appliesIf: /전세(?!권|버스)/,
    lawRefs: [],
    checkItem: '전세보증금반환보증 가입 가능 여부 및 임대인 협조 의무 확인',
    negotiation: '“임대인은 전세보증금반환보증 가입에 협조한다”를 특약으로 추가 요청드립니다.'
  },
  {
    id: 'lease.missing_registry_check',
    kind: 'missing',
    level: 'yellow',
    title: '등기부·선순위 근저당 확인 조항 부재',
    why: '선순위 근저당이 있으면 보증금 회수가 어려울 수 있어요. 등기부 확인 관련 언급이 없어요.',
    presence: /등기부|근저당|선순위/,
    lawRefs: refs('우선변제'),
    checkItem: '계약 전·잔금 전 등기부등본으로 선순위 근저당·소유자 일치 확인',
    negotiation: '“잔금일까지 임대인은 선순위 권리설정을 하지 않는다”를 특약으로 요청드립니다.'
  }
];

/** 계약 유형별 룰 실행. 유형 확장 시 여기 디스패치를 추가한다. */
export function runRules(text: string, type: ContractType): Finding[] {
  const normalized = text.replace(/\s+/g, '');
  switch (type) {
    case 'lease':
      return [...runToxicRules(LEASE_TOXIC, normalized), ...runMissingRules(LEASE_MISSING, normalized)];
    case 'employment':
      return runEmployment(text, normalized);
    case 'terms':
      return [...runToxicRules(TERMS_TOXIC, normalized), ...runMissingRules(TERMS_MISSING, normalized)];
    case 'service':
      return [...runToxicRules(SERVICE_TOXIC, normalized), ...runMissingRules(SERVICE_MISSING, normalized)];
    default:
      return [];
  }
}
