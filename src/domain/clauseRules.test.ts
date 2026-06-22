import { describe, expect, it } from 'vitest';
import { runRules } from './clauseRules.js';
import { classifyContractType } from './contractType.js';

const TOXIC_LEASE = `주택임대차계약서
임대인과 임차인은 아래와 같이 임대차계약을 체결한다. 보증금 3억원, 전세.
특약사항
1. 보증금은 다음 임차인이 들어온 후 반환한다.
2. 원상복구는 일체 임차인이 부담한다.
3. 보일러 수리는 임차인이 부담한다.`;

const SAFE_LEASE = `주택임대차계약서. 임대인과 임차인은 임대차계약을 체결한다. 보증금 5000만원, 월세 50만원.
특약: 임차인은 입주 당일 전입신고와 확정일자를 받는다.
임대인은 잔금일까지 등기부상 권리변동을 하지 않으며 선순위 근저당이 없음을 확인한다.
보증금은 계약 종료일에 반환한다.`;

describe('clauseRules · 임대차', () => {
  it('계약 유형을 임대차로 분류한다', () => {
    expect(classifyContractType(TOXIC_LEASE)).toBe('lease');
  });

  it('보증금-다음세입자 연동 독소조항(red)을 잡는다', () => {
    const ids = runRules(TOXIC_LEASE, 'lease').map((f) => f.id);
    expect(ids).toContain('lease.deposit_next_tenant');
    const f = runRules(TOXIC_LEASE, 'lease').find((x) => x.id === 'lease.deposit_next_tenant');
    expect(f?.level).toBe('red');
    expect(f?.evidence).toBeTruthy(); // 근거 인용 포함
  });

  it('원상복구 과도·수선 전가 불리조항(yellow)을 잡는다', () => {
    const ids = runRules(TOXIC_LEASE, 'lease').map((f) => f.id);
    expect(ids).toContain('lease.restore_all');
    expect(ids).toContain('lease.repair_on_tenant');
  });

  it('확정일자 언급이 없으면 누락 보호조항을 역탐지한다', () => {
    const ids = runRules(TOXIC_LEASE, 'lease').map((f) => f.id);
    expect(ids).toContain('lease.missing_confirm_date');
  });

  it('전세인데 보증보험 특약이 없으면 역탐지한다', () => {
    const ids = runRules(TOXIC_LEASE, 'lease').map((f) => f.id);
    expect(ids).toContain('lease.missing_deposit_guarantee');
  });

  it('보호장치가 갖춰진 계약은 위험을 만들지 않는다', () => {
    const findings = runRules(SAFE_LEASE, 'lease');
    expect(findings).toHaveLength(0);
  });

  it('월세 계약엔 전세보증보험 누락 룰을 적용하지 않는다', () => {
    const ids = runRules(SAFE_LEASE, 'lease').map((f) => f.id);
    expect(ids).not.toContain('lease.missing_deposit_guarantee');
  });

  it('"임차인이 모든 수리비를 부담"(역순 표현)도 수선 전가로 잡는다(회귀)', () => {
    const ids = runRules('주택임대차계약. 임차인이 모든 수리비를 부담한다.', 'lease').map((f) => f.id);
    expect(ids).toContain('lease.repair_on_tenant');
  });

  it('"다음 임차인 여부와 무관하게 반환"(안전 문구)은 독소로 오탐하지 않는다(회귀)', () => {
    const ids = runRules('보증금은 다음 임차인 여부와 무관하게 계약 종료일에 반환한다.', 'lease').map((f) => f.id);
    expect(ids).not.toContain('lease.deposit_next_tenant');
  });
});
