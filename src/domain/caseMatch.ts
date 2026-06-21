// 분쟁 다발 유형 매칭(큐레이션). "이 조항, 분쟁에서 자주 터지는 그 패턴이에요"를 보여준다.
// ⚠️ frequency는 통계 수치가 아니라 "분쟁에서 얼마나 자주 등장하는가"의 큐레이션 순서형 라벨이다(박사 검수 P2 반영).
//    예상피해·권장수정안은 phd-verifier가 1차 출처로 검증한 표현만 사용. 임의 수치(예: "14일") 금지.
import type { CaseMatch, Finding } from './types.js';

const CASE_DB: Record<string, CaseMatch> = {
  'lease.deposit_next_tenant': {
    frequency: 'high',
    caseType: '전세 보증금 반환 지연',
    predictedHarm: ['계약 종료 후에도 보증금 반환 지연', '보증금 반환 청구 소송 가능성', '이사·자금 계획 차질'],
    // 보증금 반환은 목적물 반환과 동시이행(민법 §536) — 임의 기한이 아니라 종료 시 반환 원칙으로 표현.
    recommendedFix: '보증금은 임대차 종료 시 목적물 반환과 동시이행으로 반환한다(다음 임차인 유무와 무관).'
  },
  'lease.deposit_vs_market': {
    frequency: 'high',
    caseType: '깡통전세(보증금 미반환)',
    predictedHarm: ['경매 시 보증금 회수 곤란', '전세금 손실', '전세보증보험 미가입 시 무방비'],
    recommendedFix: '전세가율을 매매 실거래가·공시가격으로 재확인하고, 전세보증금반환보증(HUG 등) 가입을 계약 조건으로 한다.'
  },
  'lease.jesojeon_hwahae': {
    frequency: 'medium',
    caseType: '명도 강제집행 분쟁',
    predictedHarm: ['분쟁 시 재판 없이 강제집행(명도)', '임차인 방어권 제약'],
    recommendedFix: '제소전화해 조항은 삭제하거나, 적용 요건을 구체적으로 제한한다.'
  },
  'lease.restore_all': {
    frequency: 'medium',
    caseType: '원상복구·수리비 분쟁',
    predictedHarm: ['퇴거 시 과도한 원상복구 비용 청구', '보증금에서 임의 공제'],
    recommendedFix: '통상적인 사용에 따른 손모(자연 마모)는 원상복구 대상에서 제외한다.'
  },
  'lease.repair_on_tenant': {
    frequency: 'medium',
    caseType: '수선의무 분쟁',
    predictedHarm: ['보일러·누수 등 주요 설비 수리비 임차인 부담', '거주 중 분쟁'],
    recommendedFix: '주요 설비의 수선 의무는 임대인이 부담한다는 점을 명시한다(민법 §623).'
  },
  'lease.missing_confirm_date': {
    frequency: 'high',
    caseType: '대항력·우선변제권 미확보 피해',
    predictedHarm: ['집이 경매로 넘어갈 때 보증금 후순위', '전입신고 지연 시 보호 공백'],
    recommendedFix: '입주(잔금) 당일 전입신고 + 확정일자를 받는다(특약에 명시).'
  },
  'lease.missing_deposit_guarantee': {
    frequency: 'high',
    caseType: '전세보증보험 미가입 피해',
    predictedHarm: ['임대인 미반환 시 보증기관 대위변제 불가', '전세금 직접 손실'],
    recommendedFix: '임대인은 전세보증금반환보증 가입에 협조한다는 특약을 추가한다.'
  },
  'lease.missing_registry_check': {
    frequency: 'medium',
    caseType: '선순위 근저당 피해',
    predictedHarm: ['선순위 채권으로 보증금 회수 곤란', '잔금일 직전 권리설정 위험'],
    recommendedFix: '잔금일까지 임대인은 추가 근저당 등 권리설정을 하지 않는다는 특약을 추가한다.'
  },
  // ── 근로계약 ──
  'employment.below_minimum_wage': {
    frequency: 'high',
    caseType: '최저임금 미달 임금체불',
    predictedHarm: ['임금체불', '최저임금 차액 소급 청구 대상'],
    recommendedFix: '시급은 최저임금 이상으로 상향, 월급은 소정근로시간(209h 등) 기준으로 재산정한다.'
  },
  'employment.penalty_clause': {
    frequency: 'high',
    caseType: '위약금 예정 강제(근로기준법 §20 위반)',
    predictedHarm: ['퇴사 자유 제한', '부당한 금전 배상 강요', '교육비 명목 반환 강제'],
    recommendedFix: '위약금·손해배상 예정 조항을 전부 삭제한다.'
  },
  'employment.missing_wage_terms': {
    frequency: 'high',
    caseType: '근로조건 미명시(§17 위반)',
    predictedHarm: ['임금 분쟁 시 입증 곤란', '사용자 벌금 대상'],
    recommendedFix: '임금 구성·계산·지급방법·지급일을 서면에 모두 기재하고 1부 교부한다.'
  },
  'employment.dismissal_notice': {
    frequency: 'medium',
    caseType: '부당 즉시해고/예고수당 미지급',
    predictedHarm: ['해고예고수당 미지급', '예고 없는 해고'],
    recommendedFix: '제26조 해고예고(30일 전 예고 또는 30일분 통상임금)를 반영하고 즉시해고 조항을 삭제한다.'
  },
  'employment.inclusive_wage': {
    frequency: 'medium',
    caseType: '가산수당 미달 임금체불',
    predictedHarm: ['실근로 대비 가산수당 미지급', '연장근로 무제한 유발'],
    recommendedFix: '고정OT 시간을 명시하고 초과 실근로는 제56조 가산율로 별도 정산한다.'
  },
  'employment.probation_wage_cut': {
    frequency: 'medium',
    caseType: '수습기간 최저임금 미달',
    predictedHarm: ['요건 미충족 감액 → 최저임금 위반', '수습기간 임의 연장'],
    recommendedFix: '감액 요건(1년이상·3개월이내·비단순노무) 미충족 시 100% 지급, 감액률은 10% 한도로 명시한다.'
  },
  'employment.missing_overtime_premium': {
    frequency: 'medium',
    caseType: '가산수당 미지급',
    predictedHarm: ['초과근로 가산수당 체불'],
    recommendedFix: '제56조 가산율(연장·야간 50%, 휴일 50/100%) 명시 조항을 추가한다.'
  },
  'employment.missing_break_time': {
    frequency: 'medium',
    caseType: '휴게시간 미부여',
    predictedHarm: ['휴게 없는 연속근로', '실질 근로시간 증가'],
    recommendedFix: '제54조 휴게시간(4h→30분, 8h→1시간)을 명문화한다.'
  },
  'employment.missing_weekly_holiday_pay': {
    frequency: 'medium',
    caseType: '주휴수당 미지급',
    predictedHarm: ['시급제 주휴수당 체불', '단시간 근로 주휴 누락'],
    recommendedFix: '주 15시간 이상·개근 시 주휴수당을 지급한다는 조항을 명시한다.'
  },
  // ── 약관(이용계약) ──
  'terms.broad_exemption': {
    frequency: 'high',
    caseType: '광범위 면책 분쟁',
    predictedHarm: ['피해 발생 시 회사 책임 회피', '보상 거부'],
    recommendedFix: '고의·중과실로 인한 손해는 면책에서 제외한다는 단서를 추가한다.'
  },
  'terms.excessive_penalty': {
    frequency: 'high',
    caseType: '과도한 위약금·해지수수료',
    predictedHarm: ['중도 해지 시 과도한 비용', '해지 사실상 제한'],
    recommendedFix: '위약금을 잔여기간에 비례한 합리적 수준으로 조정한다.'
  },
  'terms.unilateral_change': {
    frequency: 'medium',
    caseType: '일방적 약관·요금 변경',
    predictedHarm: ['예고 없는 요금 인상', '불리한 조건 변경'],
    recommendedFix: '중요 변경은 사전 고지 후 고객이 거부·해지할 수 있게 한다.'
  },
  'terms.auto_renewal': {
    frequency: 'high',
    caseType: '자동연장 결제 분쟁',
    predictedHarm: ['원치 않는 자동 결제', '해지 누락에 따른 과금'],
    recommendedFix: '자동연장 전 사전 고지 + 간편 해지 절차를 보장한다.'
  },
  'terms.jurisdiction': {
    frequency: 'medium',
    caseType: '전속관할 분쟁',
    predictedHarm: ['원거리 법원 소송 부담', '사실상 소송 포기 유도'],
    recommendedFix: '소비자 주소지 관할도 가능하도록 한다.'
  },
  'terms.missing_refund': {
    frequency: 'medium',
    caseType: '환불 기준 부재 분쟁',
    predictedHarm: ['해지 시 환불 거부', '환급액 분쟁'],
    recommendedFix: '환불·청약철회 조건과 절차를 약관에 명시한다.'
  },
  // ── 용역/도급 ──
  'service.excessive_penalty': {
    frequency: 'high',
    caseType: '프리랜서·외주 지체상금 과다',
    predictedHarm: ['대금 대비 과도한 지체상금 공제', '납기 지연 시 보수 잠식', '감액 청구 소송 부담'],
    recommendedFix: '지체상금률·총액 상한 명시 + 위약벌을 손해배상 예정으로 전환·감액.'
  },
  'service.payment_unclear': {
    frequency: 'high',
    caseType: '용역대금 지급시기 부정·미지급',
    predictedHarm: ['무기한 검수로 대금 보류', '대금 회수 지연', '현금흐름 악화'],
    recommendedFix: '지급기일 일수 명시 + 검수 통지 없으면 검수 간주 조항 추가.'
  },
  'service.ip_full_assignment': {
    frequency: 'high',
    caseType: '외주 산출물 저작권 전부 무상귀속',
    predictedHarm: ['재사용 가능 자산까지 양도', '포트폴리오 활용 제한', '추가 활용 시 별도 대가 불가'],
    recommendedFix: '양도 범위 한정 + 라이선스 전환 + 포트폴리오 사용권 유보.'
  },
  'service.unlimited_liability': {
    frequency: 'medium',
    caseType: '무제한 손배·과도 하자담보',
    predictedHarm: ['대금 초과 손해배상 노출', '간접·특별손해까지 부담', '장기 무상 하자보수 부담'],
    recommendedFix: '배상범위·총액 상한 명시 + 하자담보기간 법정 수준화.'
  },
  'service.missing_scope_terms': {
    frequency: 'high',
    caseType: '과업범위·검수·지급 누락 분쟁',
    predictedHarm: ['무한 수정 요구(스코프 크리프)', '검수 지연으로 대금 보류', '추가대금 미정산'],
    recommendedFix: '과업범위·수정횟수·검수기한·지급기일 4요소 서면 명시.'
  }
};

/** finding에 분쟁 유형 매칭 정보를 붙인다(있을 때만). 이미 붙어 있으면 유지. */
export function attachCaseMatch(finding: Finding): Finding {
  if (finding.caseMatch) return finding;
  const match = CASE_DB[finding.id];
  return match ? { ...finding, caseMatch: match } : finding;
}
