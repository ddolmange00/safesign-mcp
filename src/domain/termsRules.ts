// 약관(이용계약) 룰 모듈. 구독·통신·대출·플랫폼 약관 등에서 자주 보이는 불공정 유형.
// 약관규제법 기반(1차 출처 검증 완료). 1:1 개인 특약이 아니라 "약관"에만 적용.
import { type ToxicRule, type MissingRule } from './ruleKit.js';
import { refs } from './lawRefs.js';

export const TERMS_TOXIC: ToxicRule[] = [
  {
    id: 'terms.broad_exemption',
    kind: 'toxic',
    level: 'red',
    title: '광범위 면책(회사 책임 배제) 조항',
    why: '회사가 어떤 경우에도 책임지지 않는다는 식의 광범위 면책은, 고의·중과실까지 면제한다면 무효일 수 있어요.',
    re: /(회사|사업자|당사|플랫폼).{0,12}(일체|어떠한|모든|어떤)\s*책임[을도]?\s*지지\s*않|책임[을도]?\s*지지\s*않습니다|면책됩니다|일체\s*책임[을도]?\s*없/,
    lawRefs: refs('면책금지'),
    checkItem: '회사의 고의·중과실까지 면책하는지, 책임 범위가 합리적인지 확인하세요.',
    negotiation: '고의·중과실로 인한 손해는 면책에서 제외한다는 단서를 요구하세요.'
  },
  {
    id: 'terms.excessive_penalty',
    kind: 'toxic',
    level: 'yellow',
    title: '과도한 위약금·해지수수료',
    why: '중도 해지 시 잔여기간 전액·과도한 위약금을 물리는 조항은 고객에게 부당하게 불리할 수 있어요.',
    re: /(위약금|해지\s*수수료|할인\s*반환금|잔여\s*기간).{0,16}(전액|전부|일시\s*납|과도)|중도\s*해지.{0,16}(위약금|수수료)/,
    lawRefs: refs('약관손해배상'),
    checkItem: '중도 해지 위약금 산정 방식이 합리적인지(잔여기간 비례 등) 확인하세요.',
    negotiation: '위약금을 잔여기간에 비례한 합리적 수준으로 조정 요청하세요.'
  },
  {
    id: 'terms.unilateral_change',
    kind: 'toxic',
    level: 'yellow',
    title: '회사 임의 변경(일방적 약관·요금 변경)',
    why: '회사가 통지·동의 없이 약관·요금을 임의로 바꿀 수 있게 한 조항은 고객에게 불리할 수 있어요.',
    re: /(회사|사업자|당사).{0,12}(임의|단독|자유)(로|롭게).{0,12}(변경|개정|수정)|사전\s*통지\s*없이.{0,10}(변경|개정)|언제든지.{0,8}변경할\s*수\s*있/,
    lawRefs: refs('약관일방결정', '불공정약관'),
    checkItem: '약관·요금 변경 시 사전 고지·동의·해지 기회가 보장되는지 확인하세요.',
    negotiation: '중요한 변경은 사전 고지 후 고객이 거부·해지할 수 있도록 요구하세요.'
  },
  {
    id: 'terms.auto_renewal',
    kind: 'toxic',
    level: 'yellow',
    title: '자동연장·자동갱신 조항',
    why: '별다른 통지 없이 자동으로 결제·연장되는 구조는 원치 않는 비용으로 이어질 수 있어요.',
    re: /자동\s*(연장|갱신|결제|연속\s*결제)|자동으로\s*(연장|갱신|결제)/,
    lawRefs: refs('약관해지'),
    checkItem: '자동연장 전 사전 통지가 오는지, 해지 방법·기한이 쉬운지 확인하세요.',
    negotiation: '자동연장 전 사전 고지와 간편 해지 절차를 요구하세요.'
  },
  {
    id: 'terms.jurisdiction',
    kind: 'toxic',
    level: 'yellow',
    title: '회사 소재지 전속관할 조항',
    why: '분쟁 시 회사 소재지 법원으로만 소송하게 하는 조항은 고객에게 부당하게 불리할 수 있어요.',
    re: /관할.{0,8}법원.{0,12}(회사|본사|사업자).{0,8}(소재지|주소)|전속.{0,4}관할|회사\s*소재지.{0,8}관할/,
    lawRefs: refs('관할합의'),
    checkItem: '재판관할이 회사 소재지로 한정되는지, 거주지 관할도 가능한지 확인하세요.',
    negotiation: '소비자 주소지 관할도 가능하도록 수정 요청하세요.'
  }
];

export const TERMS_MISSING: MissingRule[] = [
  {
    id: 'terms.missing_refund',
    kind: 'missing',
    level: 'yellow',
    title: '환불·청약철회 규정 부재',
    why: '환불·청약철회 기준이 보이지 않아, 해지·환불 시 분쟁이 생길 수 있어요.',
    presence: /환불|청약\s*철회|중도\s*해지\s*환급|환급\s*기준/,
    lawRefs: refs('약관해지'),
    checkItem: '환불·청약철회 조건과 절차가 약관에 명시됐는지 확인하세요.',
    negotiation: '환불·청약철회 기준을 약관에 명시하도록 요청하세요.'
  }
];
