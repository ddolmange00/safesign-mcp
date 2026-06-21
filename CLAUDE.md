# CLAUDE.md — 싸인전에(SafeSign) 개발 지침

> 카카오 **AGENTIC PLAYER 10** 출품작. 이 파일은 Claude(및 서브에이전트)가 이 저장소에서
> 일할 때 반드시 따르는 **운영 지침**이다. "무엇을 만드는가"는 [docs/PRD.md](docs/PRD.md),
> "언제까지 어떻게"는 [docs/IMPLEMENTATION_PLAN.md](docs/IMPLEMENTATION_PLAN.md)를 본다.

---

## 0. 한 줄 정의

**계약서·약관을 사인하기 전에, 카카오톡에서 사진 한 장으로 30초 만에 위험을 점검해주는 MCP.**
독소조항을 잡고(🔴), 빠진 보호장치를 역탐지하고, **요구·협상 문구까지** 만들어 카드 한 장으로 돌려준다.

심사 3축에 모든 결정을 정렬한다 — **창의성 · 편의성 · (기술)안정성**.
여기에 본선이 **카카오톡 이용자 투표(8/31~9/28)**이므로 **"체험 즉시 가치 + 공유성"**을 4번째 축으로 둔다.

---

## 1. 절대 원칙 (모든 코드/응답이 지킨다)

1. **법률 자문이 아니다.** 산출물은 "정보 제공·교육·1차 점검"이다. 모든 분석 결과에
   면책 문구와 "중요 계약은 변호사·공인중개사 확인" CTA를 **반드시** 포함한다. 단정적 법률
   판단("이건 무효다")이 아니라 **위험 신호와 확인 포인트**로 표현한다. → `src/domain/disclaimer.ts`
2. **개인정보는 기본 비저장(stateless).** 계약서엔 이름·주민번호·주소·계좌가 있다.
   - 저장이 필요하면 **마스킹 후 단기 TTL**만. 원문 이미지/원문 PII는 영속 저장 금지.
   - 로그·에러·카드에 PII가 새지 않게 마스킹을 거친다. → `src/domain/privacy.ts`
3. **환각 금지 설계.** 위험 판정의 1차 책임은 **결정론적 룰 엔진**(`src/domain/`)에 있다.
   LLM 비전은 "원문에서 조항 텍스트 + 근거 span 추출"까지만 맡고, **판정은 룰이 한다.**
   LLM이 만든 주장은 원문 인용(span)으로 뒷받침되지 않으면 카드에 싣지 않는다.
4. **안 죽는다(graceful degradation).** 저장소·LLM·외부 API가 실패해도 도구 호출은 살아서
   "부분 결과 + 솔직한 한계"를 돌려준다. 빈 결과/크래시 금지.
5. **거슬리지 않게.** 카드는 한눈에. 경고는 우선순위 상위 N개만. 과장·공포 마케팅 금지
   (전세사기 등 민감 주제 — 침착하고 사실 기반으로).

---

## 2. 아키텍처 & 스택 (moyo에서 검증된 것을 차용)

```
MCP 도구 (analyze_contract · explain_term · suggest_negotiation)
   │  Streamable HTTP (Express 5, 카카오 클라우드 컨테이너 / 서버리스 겸용)
   ▼
도메인 (pure, 100% 테스트 가능 — 여기에 "판정"이 산다)
 ├ contractType.ts   계약 유형 분류 룰(임대차/근로/약관/용역…)
 ├ clauseRules.ts    독소·불리·누락 조항 룰 엔진
 ├ riskScore.ts      신호등(🔴🟡🟢) 위험도 산정
 ├ checklist.ts      사인 전 체크리스트 + 협상 문구 생성
 ├ lawRefs.ts        주임법·근로기준법·약관규제법 근거 인용 데이터
 ├ privacy.ts        PII 탐지·마스킹·비저장 정책
 └ disclaimer.ts     면책/CTA 정책 엔진
   │
서비스 / 통합
 ├ contractAnalysis.ts  오케스트레이션(비전추출 → 룰 → 점수 → 카드)
 ├ visionExtractor.ts   LLM 멀티모달 추출(조항 + 근거 span). 폴백: 텍스트 입력
 └ cardImage.ts         신호등 리포트 카드 SVG → PNG(@resvg, 번들 NanumGothic)
   │
저장소 SafeSignStore → 카카오 MemStore(Redis 호환) · 미설정 시 인메모리 · 기본 PII 비저장
```

- **언어/런타임**: TypeScript ESM(`"type":"module"`), Node 22+. import 경로는 `.js` 확장자로 쓴다(소스는 `.ts`).
- **MCP**: `@modelcontextprotocol/sdk` `McpServer` + `StreamableHTTPServerTransport` + `createMcpExpressApp`.
- **스키마**: `zod`(`zod/v4`)로 도구 입력/출력·LLM 응답을 검증.
- **카드**: SVG 문자열을 만들고 `@resvg/resvg-js`로 PNG로 굽는다(호스트가 SVG `<img>`를 막음). 한글 폰트는 `assets/fonts/NanumGothic-*.ttf` 강제.
- **LLM 비전**: OpenAI 호환 `chat/completions`(엔드포인트·모델·키 env 주입). 비용/키 없으면 텍스트 입력 모드로 자동 폴백.
- **테스트**: `vitest`. 도메인 단위 + 서버 e2e(`supertest`) + 라이브 MCP 스모크.
- **배포**: 카카오 클라우드 컨테이너(예선 요건). Dockerfile + health 엔드포인트.

---

## 3. 개발 워크플로우 — Claude 기능을 "언제" 쓰는가

이 프로젝트는 Claude의 스킬·서브에이전트·MCP·CLI·Workflow를 **명시적으로** 활용한다.
아래는 상황 → 도구 매핑이다. (스킬은 `Skill` 도구, 서브에이전트는 `Agent` 도구로 호출)

### 3.1 설계·문서 (engineering 스킬)
| 상황 | 사용 |
|---|---|
| 새 서브시스템/도구 경계 설계 | `engineering:system-design` |
| 기술 선택을 기록(예: 비전모델, 저장 전략) | `engineering:architecture`(ADR) → `docs/adr/` |
| 머지 전 변경 점검 | `engineering:code-review` (또는 `/code-review`) |
| 버그가 재현 안 됨/원인 불명 | `engineering:debug` |
| 룰엔진/추출 테스트 전략 | `engineering:testing-strategy` |
| 카카오 클라우드 배포 직전 | `engineering:deploy-checklist` |
| README/런북/도구 설명 작성 | `engineering:documentation` |
| 리팩터 우선순위 | `engineering:tech-debt` |

### 3.2 입력 처리·산출물 (anthropic 스킬)
- **`anthropic-skills:pdf`** — 계약서 PDF 파싱/페이지 추출. 비전 비용 절감 & 텍스트 폴백의 핵심.
- **`anthropic-skills:skill-creator`** — 반복되는 작업(예: "새 계약 유형 룰 추가")을 프로젝트 전용 스킬로 박을 때.
- **`anthropic-skills:schedule`** / `/loop` — 마감 카운트다운, 일일 회귀 테스트, 배포 헬스 폴링 같은 반복 작업.
- `docx`/`xlsx`/`pptx` — 출품 산출물(제안서·평가표·발표자료)이 필요할 때.

### 3.3 디자인·UX (design 스킬 + Figma)
- 카드/데모 UI는 **편의성 점수의 핵심**. `design:design-critique`로 카드 시안 비평,
  `design:accessibility-review`로 신호등 **색맹 대비**(색만으로 구분 금지 — 아이콘/라벨 병행) 점검,
  `design:ux-copy`로 경고 문구·CTA 톤 다듬기.
- **Figma MCP** — 카드 레이아웃/브랜드를 디자인하고 코드로 받을 때(`/figma-use` 먼저). 단, 카드 최종 렌더는 서버 SVG가 소스 오브 트루스.

### 3.4 리서치·검증 (MCP 커넥터 & 웹)
- **WebSearch/WebFetch** — 법령 근거(주임법·근로기준법·약관규제법 조문), 표준계약서, 경쟁 MCP(PlayMCP 디렉터리) 조사. 법 인용은 **반드시 1차 출처 확인**.
- **Notion MCP** — PRD/태스크보드/조사노트를 사용자 워크스페이스와 동기화(권한 연결 시).
- **Chrome / computer-use** — PlayMCP 등록 플로우, Kakao Tools 노출 화면, 데모 스크린샷/녹화 캡처.
- **Kakao REST(선택)** — 임대차 주소 정규화 등 보조 조회가 필요할 때만.

### 3.5 서브에이전트 (`.claude/agents/` 참고, `Agent`로 호출)
독립적이고 병렬 가능한 일은 서브에이전트로 분리한다. 한 메시지에서 여러 개 동시 호출.
- `legal-clause-researcher` · `mcp-tool-engineer` · `card-designer` · `test-guardian`
  · `privacy-compliance-officer` · `playmcp-deployer` · `demo-director`
- 빌트인: 넓은 탐색은 `Explore`, 구현 설계는 `Plan`, 잡다 다단계는 `general-purpose`.
- **법률 정확도가 걸린 주장은 항상 적대적 검증**(refute 프롬프트)으로 2차 확인 후 카드에 싣는다.

### 3.6 Workflow(다중 에이전트 오케스트레이션) — opt-in 전용
대규모 팬아웃이 필요할 때만, **사용자가 명시 동의("워크플로우 돌려"/ultracode)했을 때** `Workflow` 사용:
- 여러 계약 유형 룰 코퍼스를 병렬 생성 → 적대적 검증 → 합성
- 정확도 평가셋(수십 개 계약 샘플)을 병렬 채점
- 출시 전 다차원 리뷰(버그/보안/PII/법적표현) 팬아웃→검증
명시 동의 전에는 단일 `Agent` 또는 직접 처리한다.

### 3.7 CLI / Bash 규칙
- 의존성/실행: `npm install`, `npm start`(MCP), `npm run dev`(데모 UI), `npm test`, `npm run typecheck`, `npm run smoke`.
- 커밋/푸시는 사용자가 요청할 때만. 기본 브랜치면 먼저 브랜치 생성.
- `gh`로 GitHub 작업. 도커 빌드는 배포 단계에서.

### 3.8 메모리
프로젝트 비자명 결정(대회 룰 변화, 채점 축, 책임/PII 정책, 선정한 비전모델 등)은
`/Users/ljm/.claude/projects/-Users-ljm-MOYO-PROJECT/memory/`가 아니라 이 세션 메모리에 기록한다.

---

## 4. 코딩 컨벤션

- **도메인은 순수하게.** `src/domain/*`는 I/O·네트워크·랜덤·시계 의존 없음 → 결정론·테스트 용이.
  부수효과(LLM/Redis/HTTP)는 `services`/`server`에만.
- **모든 외부 입력은 zod로 파싱.** 도구 인자, LLM 응답, env.
- **graceful degradation 우선.** try/catch로 외부 의존 실패를 흡수하고 부분 결과 반환.
- **PII는 경계에서 마스킹.** 도메인에 넘기기 전/로그 찍기 전 `privacy.ts` 통과.
- **한국어 주석**으로 "왜"를 적는다(무엇은 코드가 말함). moyo 스타일 유지.
- 새 파일엔 항상 대응 테스트(`*.test.ts`). 도메인 규칙은 회귀 테스트 필수.
- 카드/응답에는 면책 + CTA가 항상 들어간다(테스트로 강제).

---

## 5. 테스트 게이트 (PR/머지 전 통과 필수)

```bash
npm run typecheck   # 타입 0 에러
npm test            # 도메인·서비스·서버 e2e
npm run smoke       # 라이브 MCP 도구 스모크(서버 띄우고 analyze_contract 호출)
```
핵심 회귀(절대 깨지면 안 됨): 임대차 독소조항 탐지, 누락 보호조항 역탐지, 신호등 점수
경계값, PII 마스킹(주민번호/계좌/연락처), 면책·CTA 항상 포함, 저장소 장애 시 폴백,
LLM 부재 시 텍스트 입력 모드, 근거 span 없는 LLM 주장 배제.

---

## 6. 빠른 참조

```bash
npm install
npm start                         # MCP: http://127.0.0.1:8787  (GET /health)
npm run dev                       # 데모 시뮬레이터(카카오톡 UI): http://127.0.0.1:5173
curl http://127.0.0.1:8787/health
```

- 제품 스펙: [docs/PRD.md](docs/PRD.md)
- 구현 일정: [docs/IMPLEMENTATION_PLAN.md](docs/IMPLEMENTATION_PLAN.md)
- 서브에이전트: [.claude/agents/](.claude/agents/)
- 기술결정 기록: `docs/adr/`
