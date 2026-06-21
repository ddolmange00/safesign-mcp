# 구현 계획 — 싸인전에 (SafeSign)

> 기준일 2026-06-21 · **예선 접수 마감 7/14** (약 23일) · 본선 투표 8/31~9/28 · 최종 10/23
> 제품 정의 [PRD.md](PRD.md) · 운영 지침 [../CLAUDE.md](../CLAUDE.md)

## 전략 요약

- **MVP 먼저, 깊이는 나중.** 7/14까지는 "임대차+근로" 두 유형으로 **끝까지 도는 안정적 완성품**.
  약관/용역 확장은 본선 투표 기간(7월 중순~9월)에.
- **판정은 룰, 추출은 LLM.** 환각 리스크를 구조로 차단(안정성 점수).
- **카드와 데모가 표를 만든다.** 본선이 이용자 투표이므로 비주얼·체험·공유를 1급 시민으로.
- **서브에이전트 병렬화.** 법률 리서치 / 엔진 / 카드 / 테스트 / 컴플라이언스 / 배포 / 데모를 분리.

## 마일스톤

| 날짜 | 마일스톤 |
|---|---|
| ~6/23 | M0 골격: 스캐폴딩 + analyze_contract 스텁 + 임대차 룰 첫 버전 + 카드 1종 + 테스트 |
| ~6/28 | M1 임대차 완결: 비전 추출 + 룰 + 신호등 카드 + e2e/스모크 녹색 |
| ~7/3  | M2 근로계약 추가 + explain_term/suggest_negotiation + PII/면책 감사 통과 |
| ~7/8  | M3 데모 시뮬레이터 + 카카오 클라우드 배포 + PlayMCP 등록 + 정확도 평가셋 |
| ~7/12 | M4 하드닝: 적대적 법률검증, 성능/안정성, 카드·카피 폴리시, 스크린샷 |
| **7/14** | **예선 제출** (버퍼 포함) |
| 7~9월 | M5 본선: 약관/용역 확장, 공유 루프, 정확도 향상, 투표 캠페인 |

## Phase 0 — 스캐폴딩 (Day 0~1) ✅ 진행중

- [x] git init, 디렉터리, NanumGothic 폰트 복사, package.json/tsconfig/.env.example
- [x] CLAUDE.md, 서브에이전트 7종, PRD, 본 계획
- [ ] `npm install` + 도메인 룰 시드 + analyze_contract 스텁 + 카드 스텁 + 첫 테스트 (M0)
- 산출물: 도는 골격. 담당: 직접 + `mcp-tool-engineer`

## Phase 1 — 임대차 도메인 코어 (Day 2~5)  → M1

- `contractType.ts`(유형 분류), `clauseRules.ts`(임대차 독소·불리·**누락 역탐지**), `riskScore.ts`(신호등),
  `checklist.ts`(체크리스트+협상문구), `lawRefs.ts`(주임법 조문).
- 결정론·순수·테스트 우선. 담당: `legal-clause-researcher`(룰·근거) + `test-guardian`(회귀).
- 게이트: 대표 임대차 케이스 재현율 ≥ 0.8.

## Phase 2 — 외부 데이터 차별화 + 비전 추출

> 차별화 전략: "사진→LLM 설명"은 ChatGPT와 동급. **계약서를 실시간 공공데이터와 교차검증**하는 게 해자.
> 상세: [adr/ADR-0002-external-apis.md](adr/ADR-0002-external-apis.md)

- ✅ **2a. 국토부 전월세 실거래가 → 깡통전세/시세 과다 검증** (완료): `leaseFacts`→`realEstate`→`marketRisk`→`enrich`.
  주입형 fetcher·캐시·graceful, 키 없으면 자동 스킵. 데이터 기반 finding이 카드에 반영됨.
- ✅ 2b. **국가법령정보센터 OPEN API + 큐레이션 조문 원문** (완료): 위험 조항에 실제 조문 원문 인용(환각 0).
  `lawGo` 클라이언트(주입·캐시·graceful) + `lawRefs` 내장 원문 + `enrichLawText` 보강. 키 없이도 내장 원문 동작.
- ✅ 2e-1. **이미지(비전 OCR)·PDF 입력** (완료): `visionExtractor`(멀티모달) + `pdfExtractor`(unpdf) + `extractContractText` 라우팅.
- ✅ 2f. **건강검진 포지셔닝**(완료): 안전도 점수·등급(A~F) + 분쟁 다발 유형 일치도·예상피해·권장수정안.
  단순 분석을 넘어 "점수·등급 공유 + 함정·피해·수정안"으로 기억에 남게. `safetyGrade`·`caseMatch` + 카드/포맷 개편.
- ✅ 2h. **박사 검수 정확성 오버홀**(완료): 깡통전세=전세가율(매매가/공시가), 조문 재매핑(민법§536·§623·§398·민소법§385),
  caseMatch 통계표현 제거. 검증 로그 [legal/verification-log.md](legal/verification-log.md).
- ✅ 2d. **근로계약 룰 9종 + 최저임금(10,320원) 자동 대조**(완료): 검증 스펙대로 구현. 룰엔진을 `ruleKit`+유형별 모듈로 재설계.
- ✅ 2g. **부모님/친구 쉬운 설명 모드**(완료): `explain_for_family` 도구 + `plainLanguage`(비유·행동 중심, 전문용어 0).
- ✅ 2i. **데모 시뮬레이터(카카오톡 UI) + REST + Dockerfile + 배포/등록 문서**(완료): `analyzeService` 공유 파이프라인, `/`·`/api/analyze`·`/api/explain`, Dockerfile+health, [deploy 문서](deploy/).
- ✅ 2e-2. **약관(이용계약) 유형 룰 6종**(완료): 면책·과도위약금·일방변경·자동연장·전속관할·환불누락(약관규제법).
- ✅ 2j. **정확도 평가셋**(완료): `test/accuracy.test.ts` 합성 샘플 재현율 측정(현재 100%, 게이트 ≥80%).
- ✅ 2e-3. **용역/도급 유형 룰 5종** + **약관 phd-verifier 검증** + **3분 데모 시나리오/출품 패키지** 완료.
- ✅ 2k. **상황별 체크 가이드 `situation_guide`**(완료): 계약서 없이도 "○○할 때 뭐 봐야해?" — 부동산·근로·교통사고·병원·보험청구·중고거래·대출 11종 KB + 데모 칩.
- ⬜ 잔여: 가이드 KB 확장·phd 검증 · 건축물대장 API(선택) · **실제 카카오 클라우드 배포/PlayMCP 등록(사용자 키 필요)** · git 커밋(요청 시).
- 담당: `mcp-tool-engineer` + `legal-clause-researcher`. 게이트: 각 외부 의존 실패 시 해당 검증만 스킵.

## Phase 3 — 카드 + MCP 서버 (Day 6~10) → M1/M2

- `cardImage.ts` 신호등 리포트 카드(SVG→PNG, NanumGothic). 접근성(색+아이콘+라벨).
- MCP 서버 배선(`server/`): analyze_contract + explain_term + suggest_negotiation, /health, /api/card.
- 담당: `card-designer` + `mcp-tool-engineer`. 게이트: e2e + 스모크 녹색, 카드 PNG 200.

## Phase 4 — 근로계약 + 컴플라이언스 (Day 8~12) → M2

- 근로계약 룰(포괄임금·수습감액·최저임금·연장수당·위약예정·해고예고) + 근기법 근거.
- `privacy.ts`/`disclaimer.ts` 정착 + **출시 전 PII/책임 감사**. 담당: `legal-clause-researcher` + `privacy-compliance-officer`.

## Phase 5 — 데모 + 배포 (Day 10~14) → M3

- 데모 시뮬레이터(`src/web/`, 카카오톡 UI, 샘플 1탭 체험), Dockerfile, 카카오 클라우드 배포, PlayMCP 등록.
- 정확도 평가셋(`test/fixtures/contracts/`). 담당: `demo-director` + `playmcp-deployer` + `test-guardian`.

## Phase 6 — 하드닝 + 제출 (Day 13~17) → M4, 7/14

- 적대적 법률 검증(필요 시 사용자 동의 하 Workflow 팬아웃), 성능/콜드스타트, 카드·카피 폴리시,
  3분 데모 시나리오, 스크린샷/GIF, README/출품 패키지. `engineering:deploy-checklist` 최종 통과.

## 서브에이전트 ↔ 단계 매핑

| 에이전트 | 주력 단계 | 채점 기여 |
|---|---|---|
| legal-clause-researcher | P1,P4 | 창의성·정확도 |
| mcp-tool-engineer | P0,P2,P3 | 안정성 |
| card-designer | P3 | 편의성·공유성 |
| test-guardian | 전 단계 | 안정성 |
| privacy-compliance-officer | P4,P6 | 신뢰·안정성 |
| playmcp-deployer | P5,P6 | 예선 요건 |
| demo-director | P5,P6 | 공유성(투표) |

## 리스크 & 대응

| 리스크 | 대응 |
|---|---|
| 법률 정확도/책임 | 룰 1차 판정 + 적대적 검증 + 비단정 표현 + 면책/CTA |
| 비전 환각 | 근거 span 없는 주장 배제, 룰이 최종 판정 |
| PII 유출 | 기본 비저장 + 경계 마스킹 + 감사 게이트 |
| 비전 비용/키 | 텍스트·PDF 폴백 모드 상시 동작 |
| 일정 | MVP=2유형으로 고정, 확장은 본선 기간으로 미룸 |
| SeedUp식 기시감 | 우리는 "분석+행동(협상문구)+역탐지"로 차별 |
