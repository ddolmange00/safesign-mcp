// 정확도 평가 하네스 — 익명 계약 샘플에 대해 룰 엔진의 탐지 재현율을 측정/고정한다.
// 안정성 채점 축의 객관 지표. 룰 변경 시 회귀를 잡는다. 샘플은 합성(실데이터 아님).
import { describe, expect, it } from 'vitest';
import { analyzeContract } from '../src/domain/analyzeContract.js';

interface Fixture {
  name: string;
  text: string;
  mustDetect: string[];
  expectGrade?: string;
  expectOverall?: 'red' | 'yellow' | 'green';
}

const FIXTURES: Fixture[] = [
  {
    name: '전세 독소조항',
    text: '서울 강서구 화곡동 주택임대차계약서. 전세 보증금 3억원. 특약: 보증금은 다음 임차인이 들어온 후 반환한다. 원상복구는 일체 임차인이 부담한다.',
    mustDetect: ['lease.deposit_next_tenant', 'lease.restore_all', 'lease.missing_confirm_date', 'lease.missing_deposit_guarantee'],
    expectOverall: 'red'
  },
  {
    name: '근로계약 악성',
    text: '근로계약서. 사용자와 근로자는 근로계약을 체결한다. 시급 9,000원. 중도 퇴사 시 위약금 100만원을 배상한다. 회사는 임의로 즉시 해고할 수 있다.',
    mustDetect: ['employment.below_minimum_wage', 'employment.penalty_clause', 'employment.dismissal_notice', 'employment.missing_break_time'],
    expectOverall: 'red'
  },
  {
    name: '약관 불공정',
    text: '○○ 서비스 이용약관. 회원은 본 약관에 동의합니다. 유료 서비스는 자동 연장됩니다. 회사는 어떠한 책임도 지지 않습니다. 분쟁의 관할법원은 회사 소재지 법원으로 합니다.',
    mustDetect: ['terms.auto_renewal', 'terms.broad_exemption', 'terms.jurisdiction', 'terms.missing_refund'],
    expectOverall: 'red'
  },
  {
    name: '용역/외주 악성',
    text: '용역계약서. 갑과 을은 외주 용역계약을 체결한다. 검수 완료 후 지급한다. 지체상금은 1일 3%로 한다. 산출물의 저작권 전부를 무상 귀속한다.',
    mustDetect: ['service.payment_unclear', 'service.excessive_penalty', 'service.ip_full_assignment'],
    expectOverall: 'red'
  },
  {
    name: '보호장치 갖춘 월세(클린)',
    text: '주택임대차계약서. 임대인과 임차인은 임대차계약을 체결한다. 보증금 5000만원, 월세 50만원. 특약: 입주 당일 전입신고와 확정일자를 받는다. 임대인은 잔금일까지 등기부상 권리변동을 하지 않으며 선순위 근저당이 없음을 확인한다. 보증금은 계약 종료일에 반환한다.',
    mustDetect: [],
    expectGrade: 'A',
    expectOverall: 'green'
  }
];

describe('정확도 평가셋 (regression)', () => {
  let total = 0;
  let hit = 0;

  for (const fx of FIXTURES) {
    it(`${fx.name}: 기대 위험을 모두 탐지`, () => {
      const r = analyzeContract({ text: fx.text });
      const ids = new Set(r.findings.map((f) => f.id));
      for (const id of fx.mustDetect) {
        total += 1;
        if (ids.has(id)) hit += 1;
        expect(ids.has(id), `${fx.name} → ${id} 미탐지`).toBe(true);
      }
      if (fx.expectOverall) expect(r.overall).toBe(fx.expectOverall);
      if (fx.expectGrade) expect(r.safety.grade).toBe(fx.expectGrade);
    });
  }

  it('전체 탐지 재현율 ≥ 0.8', () => {
    const recall = total === 0 ? 1 : hit / total;
    // eslint-disable-next-line no-console
    console.log(`정확도 평가셋 재현율: ${(recall * 100).toFixed(1)}% (${hit}/${total})`);
    expect(recall).toBeGreaterThanOrEqual(0.8);
  });
});
