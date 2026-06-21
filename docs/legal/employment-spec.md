# 근로계약(employment) 룰 스펙 — phd-verifier 검증판

> 다음 이터레이션에서 `src/domain/clauseRules.ts`(employment) + `lawRefs`/`caseMatch`로 구현.
> 모든 조문·수치 1차 출처 검증 완료(2026-06-21).

## 최저임금 상수 (검증 high)
```ts
export const MINIMUM_WAGE_2026 = { hourly: 10320, monthly: 2156880, monthlyHours: 209, year: 2026 };
// 출처: 고용노동부 고시 제2025-47호 / minimumwage.go.kr. 209h=주40+유급주휴8 환산(주휴 포함).
// 수습 하한 = 10320×0.9 = 9288원. 연도 바뀌면 즉시 갱신.
```

## 룰 (id · kind · level · 탐지 · 근거 · caseMatch)
1. `employment.below_minimum_wage` · toxic · **red** — 시급<10320 또는 월급÷209<10320(숫자 파싱 대조). 근거 최저임금법 §6(+§28 벌칙 med). caseMatch high "최저임금 미달 임금체불". ⚠️산입범위(상여·복리후생 전액 산입) 안내.
2. `employment.penalty_clause` · toxic · **red** — 키워드 위약금/손해배상 예정/의무근무 미준수 배상/교육비 반환. 근거 근로기준법 §20(원문). caseMatch high. ⚠️"무효 가능성"으로 비단정(교육비 반환은 판례 예외 여지).
3. `employment.missing_wage_terms` · missing · **red** — 임금 구성·계산·지급방법·지급일·소정근로시간 키워드 부재. 근거 §17(서면 명시·교부). caseMatch high.
4. `employment.dismissal_notice` · toxic · **red** — 즉시해고/예고 없이 해고/해고예고 배제. 근거 §26(30일 전 예고 또는 30일분, 예외=계속근로 **3개월** 미만). ⚠️"6개월" 예외는 2015헌가15 위헌 폐지 — 절대 사용 금지.
5. `employment.inclusive_wage` · toxic · **yellow** — 포괄임금/제수당 포함/고정OT. 근거 §56+판례(2010다91046, confidence med). "무효 단정 금지". caseMatch med.
6. `employment.probation_wage_cut` · toxic · **yellow** — 수습 감액. 근거 최저임금법 §5②+시행령 §3(1년이상+3개월이내+비단순노무, 최대 10%감액=90%지급). ⚠️"80%/70%·6개월"은 오류.
7. `employment.missing_overtime_premium` · missing · **yellow** — 연장/야간/휴일/가산수당 키워드 부재. 근거 §56(연장·야간 50%, 휴일 8h내 50%·초과 100%; 야간 22~06시). ⚠️5인 미만 적용 제외(§11).
8. `employment.missing_break_time` · missing · **yellow** — 휴게/점심/중식 키워드 부재. 근거 §54(4h→30분,8h→1h, 도중 부여).
9. `employment.missing_weekly_holiday_pay` · missing · **yellow** — 주휴수당/유급주휴 부재. 근거 §55+시행령§30(주15h 이상·개근). ⚠️월급제는 209h에 포함 → 시급제일 때만.

## 한계(코드 주석화)
- 5인 미만 사업장: §56 등 적용 제외 → 규모 미상이면 red 격상 금지(yellow 유지).
- 단순노무직 자동판별 불가 → 휴리스틱 보조, 확정 보류.
- 최저임금 산입범위·연도 변경 → 상수/룰 연도 분리.
- 모든 toxic은 "위반/무효 단정" 대신 "가능성/의심"으로.
