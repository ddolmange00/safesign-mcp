// 부모님/친구 설명 모드 — 어려운 법률용어 없이 "쉽게 말하면..."으로 풀어주는 요약(순수).
// 조문 번호·전문용어 대신 비유와 행동 중심. 공유·체험 전환의 핵심.
import type { AnalysisResult } from './types.js';

const TYPE_LABEL: Record<string, string> = {
  lease: '전월세 계약',
  employment: '근로(알바·직장) 계약',
  terms: '약관/이용 계약',
  service: '용역/외주 계약',
  unknown: '계약'
};

// 핵심 위험을 "초등학생도 이해할" 한 줄로. 없으면 finding.why로 폴백.
const PLAIN_TIPS: Record<string, string> = {
  'lease.deposit_next_tenant':
    '집주인이 "다음 세입자 구해지면 보증금 줄게"라며 미루는 조항이에요. 내 돈을 제때 못 돌려받을 수 있어요.',
  'lease.deposit_vs_market':
    '보증금이 집값에 너무 가까워요. 집이 경매로 넘어가면 보증금을 다 못 돌려받을 수 있어요(이런 걸 "깡통전세"라고 해요).',
  'lease.jesojeon_hwahae':
    '문제가 생기면 재판도 없이 바로 집을 비우라고 할 수 있는 무서운 조항이에요.',
  'lease.restore_all':
    '나갈 때 자연스럽게 닳은 것까지 전부 원래대로 해놓으라고 할 수 있는 조항이에요.',
  'lease.repair_on_tenant':
    '보일러·누수 같은 큰 수리비도 세입자한테 떠넘기는 조항일 수 있어요(원래는 집주인 몫이에요).',
  'lease.missing_confirm_date':
    '"전입신고 + 확정일자"라는 보증금 지키는 기본 장치 얘기가 빠졌어요. 이사하는 날 꼭 받아야 해요.',
  'lease.missing_deposit_guarantee':
    '보증금을 보험으로 지키는 "전세보증보험" 얘기가 없어요. 가입되는지 꼭 확인해요.',
  'lease.missing_registry_check':
    '이 집에 빚(근저당)이 얼마나 잡혀 있는지 확인하란 얘기가 없어요. 등기부등본 꼭 떼봐요.',
  'employment.below_minimum_wage':
    '받기로 한 돈이 나라가 정한 최저임금보다 적어 보여요. 이건 법에 어긋날 수 있어요.',
  'employment.penalty_clause':
    '"중간에 그만두면 돈 물어내라"는 조항이에요. 이런 위약금은 법으로 금지돼 있어요.',
  'employment.dismissal_notice':
    '예고도 없이 바로 잘릴 수 있게 해둔 조항이에요. 보통 30일 전에 알려주거나 한 달치 월급을 줘야 해요.',
  'employment.inclusive_wage':
    '야근·추가근무 수당을 월급에 미리 다 넣었다고 보는 방식이에요. 실제로 더 일하면 손해일 수 있어요.',
  'employment.probation_wage_cut':
    '수습이라고 월급을 깎는 조항이에요. 깎을 수 있는 조건·한도가 정해져 있으니 따져봐야 해요.',
  'employment.missing_wage_terms':
    '월급을 언제·어떻게 주는지 제대로 안 적혀 있어요. 나중에 다툼이 생기면 증명하기 어려워요.',
  'employment.missing_overtime_premium': '야근·휴일근무 수당 얘기가 빠졌어요. 더 일한 만큼 받는지 확인해요.',
  'employment.missing_break_time': '쉬는 시간(휴게시간) 얘기가 빠졌어요. 4시간 일하면 30분은 쉬어야 해요.',
  'employment.missing_weekly_holiday_pay': '주휴수당(한 주 잘 채우면 하루치 더 주는 돈) 얘기가 없어요.'
};

export function plainSummary(result: AnalysisResult): string {
  const s = result.safety;
  const typeLabel = TYPE_LABEL[result.contractType] ?? '계약';
  const red = result.findings.filter((f) => f.level === 'red');
  const lines: string[] = [];

  lines.push(`🧡 쉽게 말하면 — 이 ${typeLabel}은 지금 안전도 ${s.score}점(${s.grade}등급, ${s.label})이에요.`);

  if (result.findings.length === 0) {
    lines.push('크게 걱정할 만한 함정은 안 보였어요. 그래도 금액·기간·해지 조건은 한 번 더 확인해요.');
  } else {
    lines.push(red.length > 0 ? `특히 꼭 챙겨야 할 게 ${red.length}가지 있어요.` : '조심하면 좋은 점이 몇 가지 있어요.');
    result.findings.slice(0, 3).forEach((f, i) => {
      lines.push(`${i + 1}. ${PLAIN_TIPS[f.id] ?? f.why}`);
      const fix = f.caseMatch?.recommendedFix ?? f.negotiation ?? f.checkItem;
      if (fix) lines.push(`   → 이렇게 해요: ${fix}`);
    });
  }

  if (result.checklist.length > 0) {
    lines.push('', `✅ 사인 전에 이것만은 꼭: ${result.checklist.slice(0, 2).join(' / ')}`);
  }
  lines.push('', '혼자 판단이 어려우면 변호사·공인중개사에게 물어보는 게 가장 안전해요.');
  lines.push(result.disclaimer);
  return lines.join('\n');
}
