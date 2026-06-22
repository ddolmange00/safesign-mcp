// 근로계약 룰 모듈. phd-verifier 검증 스펙(docs/legal/employment-spec.md) 기반.
// 결정론·순수. 5인 미만 사업장·단순노무직은 자동판별 불가 → 가산수당 등은 red 격상 금지(yellow 유지).
import type { Finding } from './types.js';
import { runToxicRules, runMissingRules, type ToxicRule, type MissingRule } from './ruleKit.js';
import { refs } from './lawRefs.js';
import { extractWage } from './employmentFacts.js';
import { MINIMUM_WAGE_2026, PROBATION_FLOOR_2026 } from './minimumWage.js';

const EMP_TOXIC: ToxicRule[] = [
  {
    id: 'employment.penalty_clause',
    kind: 'toxic',
    level: 'red',
    title: '위약금·손해배상 예정 조항',
    why: '근로계약 불이행에 대한 위약금·손해배상액을 미리 정하는 약정은 법으로 금지되어 무효일 가능성이 높아요(교육비 반환은 사안에 따라 예외 여지).',
    re: /위약금|손해배상액?을?\s*예정|의무\s*근무.{0,12}(배상|위약)|(?:중도|조기)\s*퇴사.{0,12}(배상|위약금|변상)|(?:\d+\s*년?\s*내|약정\s*기간\s*내|기간\s*내).{0,6}퇴사.{0,12}(손해\s*배상|배상|위약금|변상)|교육비.{0,6}반환/,
    lawRefs: refs('위약예정금지'),
    checkItem: '퇴사·계약불이행 시 정액 배상 조항이 있는지 확인하세요. 이런 조항은 무효 주장이 가능합니다.',
    negotiation: '위약금·손해배상 예정 조항 삭제를 요구하세요. 실제 손해는 별도 입증이 필요합니다.'
  },
  {
    id: 'employment.dismissal_notice',
    kind: 'toxic',
    level: 'red',
    title: '해고예고 배제·즉시해고 조항',
    why: '예고 없는 즉시해고나 해고예고 배제 조항은 법정 해고예고 의무에 어긋날 수 있어요(근속 3개월 이상이면 30일 전 예고 원칙).',
    re: /즉시\s*해고|예고\s*없이\s*해고|해고예고.{0,8}(배제|적용\s*제외|없이)|사유\s*불문.{0,4}해고|회사\s*임의.{0,6}해고/,
    lawRefs: refs('해고예고'),
    checkItem: '예고 없는 즉시해고 조항이 있는지 확인하세요. 근속 3개월 이상이면 30일 전 예고 또는 30일분 통상임금이 원칙입니다.',
    negotiation: '해고 시 30일 전 예고 또는 30일분 통상임금 지급 원칙을 명시하고 즉시해고 조항 삭제를 요구하세요.'
  },
  {
    id: 'employment.inclusive_wage',
    kind: 'toxic',
    level: 'yellow',
    title: '포괄임금(제수당 포함 정액) 약정',
    why: '연장·야간·휴일수당을 미리 정액에 포함시키는 약정일 수 있어, 실제 근로시간 대비 가산수당이 부족해질 가능성이 있어요(그 자체로 위법은 아님).',
    re: /포괄임금|제수당\s*포함|고정\s*OT|고정\s*연장수당|시간외수당\s*포함|수당\s*일체\s*포함|모든\s*수당을?\s*포함/,
    lawRefs: refs('가산수당'),
    checkItem: '월 정액에 포함된 고정 연장·야간·휴일 시간 수가 명시됐는지, 초과 시 추가 지급되는지 확인하세요.',
    negotiation: '포함된 고정연장시간(예: 월 ○○시간)을 명시하고, 초과 실근로는 제56조 가산율로 별도 지급한다는 문구를 요구하세요.'
  },
  {
    id: 'employment.probation_wage_cut',
    kind: 'toxic',
    level: 'yellow',
    title: '수습기간 급여 감액(요건 확인 필요)',
    why: '수습 감액은 1년 이상 계약·수습 3개월 이내·비단순노무 요건을 모두 충족할 때만 최대 10%(90% 지급)까지 가능해요. 요건 미충족이면 최저임금 위반일 수 있어요.',
    // "수습기간 동일 급여 지급"(감액 아님)을 오탐하지 않게, 감액 신호(감액/감급/삭감 또는 최저임금의 N%·50~99%)를 요구.
    re: /수습.{0,12}(?:감액|감급|삭감)|시용\s*기간.{0,8}(?:감액|감급|삭감)|(?:수습|시용)\s*(?:기간)?.{0,12}(?:최저임금의\s*\d{1,2}|[5-9]\d)\s*%/,
    lawRefs: refs('수습감액'),
    checkItem: `①계약 1년 이상 ②수습 3개월 이내 ③비단순노무 ④감액 10% 이내인지 확인하세요. 2026년 수습 하한 시급은 ${PROBATION_FLOOR_2026.toLocaleString()}원입니다.`,
    negotiation: '요건 미충족이면 수습 중에도 최저임금 100% 지급을 요구하고, 감액은 최대 10%(90%)까지임을 명시하세요.'
  }
];

const EMP_MISSING: MissingRule[] = [
  {
    id: 'employment.missing_wage_terms',
    kind: 'missing',
    level: 'red',
    title: '임금 구성·지급일 등 서면 명시 누락',
    why: '임금의 구성·계산·지급방법·지급일 등 법정 서면 명시사항이 빠져 있어, 분쟁 시 근로조건 입증이 어려워질 수 있어요.',
    presence: /지급일|지급\s*기일|임금.{0,4}지급|매월.{0,8}일\s*지급|임금의\s*구성|급여\s*지급일/,
    lawRefs: refs('근로조건명시'),
    checkItem: '임금 구성항목·계산방법·지급방법·지급일·소정근로시간이 서면에 모두 적혀 있는지 확인하고 1부 교부받으세요.',
    negotiation: '제17조 서면 명시사항(임금구성·계산·지급방법·지급일)을 모두 기재하고 교부를 요구하세요.'
  },
  {
    id: 'employment.missing_overtime_premium',
    kind: 'missing',
    level: 'yellow',
    title: '연장·야간·휴일 가산수당 규정 누락',
    why: '가산수당 규정이 보이지 않아, 초과근로 시 법정 가산이 누락될 가능성이 있어요(5인 미만 사업장은 적용 제외).',
    presence: /연장근로수당|야간근로수당|휴일근로수당|가산수당|시간외수당|초과근무수당/,
    lawRefs: refs('가산수당'),
    checkItem: '초과·야간·휴일근로 시 가산수당(연장/야간 50%, 휴일 8h내 50%·초과 100%)을 받는지 명문 규정을 확인하세요.',
    negotiation: '연장 50%·야간 50%·휴일 50/100% 가산수당 지급 조항 삽입을 요구하세요.'
  },
  {
    id: 'employment.missing_break_time',
    kind: 'missing',
    level: 'yellow',
    title: '휴게시간 규정 누락',
    why: '법정 휴게시간 규정이 보이지 않아, 근로 도중 휴게가 보장되지 않을 가능성이 있어요.',
    presence: /휴게시간|휴게|점심시간|중식시간|휴식시간/,
    lawRefs: refs('휴게시간'),
    checkItem: '4시간당 30분, 8시간당 1시간 휴게가 근로시간 도중에 부여되는지 확인하세요.',
    negotiation: '근로시간 도중 법정 휴게(4h→30분, 8h→1시간) 부여 조항 명시를 요구하세요.'
  },
  {
    id: 'employment.missing_weekly_holiday_pay',
    kind: 'missing',
    level: 'yellow',
    title: '주휴수당(유급주휴) 규정 누락',
    why: '주 15시간 이상 근로 시 발생하는 유급주휴(주휴수당) 규정이 보이지 않아, 시급제·단시간 근로에서 누락될 가능성이 있어요.',
    presence: /주휴수당|유급\s*주휴|주휴일|유급휴일/,
    lawRefs: refs('주휴수당'),
    checkItem: '주 15시간 이상·1주 개근 시 주휴수당(통상 1일분)을 받는지 확인하세요(월급제는 보통 포함).',
    negotiation: '시급제·단시간이라면 주휴수당 별도 지급(주 개근 시 1일분) 조항을 요구하세요.'
  }
];

/** 최저임금 자동 대조(숫자 파싱 → 결정론적 비교). 시급=명확(red), 월급=환산 추정(yellow). */
function checkMinimumWage(text: string): Finding | undefined {
  const w = extractWage(text);
  const min = MINIMUM_WAGE_2026.hourly;
  if (w.hourly !== undefined && w.hourly < min) {
    return {
      id: 'employment.below_minimum_wage',
      kind: 'toxic',
      level: 'red',
      title: '시급이 최저임금 미만',
      why: `기재된 시급이 2026년 최저임금(${min.toLocaleString()}원)에 미달하는 것으로 보여, 최저임금법 위반일 수 있어요.`,
      evidence: `시급 ${w.hourly.toLocaleString()}원 < 최저임금 ${min.toLocaleString()}원`,
      lawRefs: refs('최저임금'),
      checkItem: `시급이 ${min.toLocaleString()}원 이상인지 확인하세요(수습은 요건 충족 시 90%인 ${PROBATION_FLOOR_2026.toLocaleString()}원까지 가능).`,
      negotiation: `시급을 최저임금(${min.toLocaleString()}원) 이상으로 조정 요청하세요.`
    };
  }
  if (w.monthly !== undefined) {
    const implied = w.monthly / MINIMUM_WAGE_2026.monthlyHours;
    if (implied < min) {
      return {
        id: 'employment.below_minimum_wage',
        kind: 'toxic',
        level: 'yellow',
        title: '월급이 최저임금 미달 의심',
        why: '월급을 209시간(주40h+주휴) 기준으로 환산하면 시급이 최저임금에 미달할 수 있어요. 실제 소정근로시간에 따라 달라지니 확인이 필요해요.',
        evidence: `월급 ${w.monthly.toLocaleString()}원 ÷ 209h ≈ 시급 ${Math.round(implied).toLocaleString()}원 (최저 ${min.toLocaleString()}원)`,
        lawRefs: refs('최저임금'),
        checkItem: '월 소정근로시간을 확인해 시급 환산액이 최저임금 이상인지 점검하세요(식대 등 일부 수당은 산입범위 제한).',
        negotiation: '근로시간 대비 월급이 최저임금 이상이 되도록 조정 요청하세요.'
      };
    }
  }
  return undefined;
}

export function runEmployment(text: string, normalized: string): Finding[] {
  const findings = [...runToxicRules(EMP_TOXIC, normalized), ...runMissingRules(EMP_MISSING, normalized)];
  const wage = checkMinimumWage(text);
  if (wage) findings.push(wage);
  return findings;
}
