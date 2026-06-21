# 출품 한 장 요약 — 싸인전에 (SafeSign)

> 카카오 **AGENTIC PLAYER 10** · 계약서 건강검진 MCP
> **"사인하기 전에, 30초 건강검진."**

## 한 문장
계약서·약관을 카카오톡에서 **안전도 점수·등급(A~F)**으로 진단하고, 독소·누락 조항과 **깡통전세 위험**,
**분쟁 다발 유형·예상 피해·권장 수정안**, 검증된 **조문 원문**까지 카드 한 장으로 돌려주는 AI.

## 왜 "AI 계약서 분석기"와 다른가 (= ChatGPT로 불가능)
| # | 차별점 | 근거 |
|---|---|---|
| 1 | **깡통전세 시세 검증** | 국토부 실거래가(매매가) 대조 → 전세가율 ≥80% 위험. 실시간 데이터 필요 |
| 2 | **검증된 조문 원문 인용** | 국가법령정보센터 + 큐레이션. 환각 0 (판정은 룰, LLM은 추출만) |
| 3 | **안전도 점수·등급** | "내 전세계약 28점 ㄷㄷ" → 카톡 공유 = 투표 엔진 |
| 4 | **분쟁유형·예상피해·권장수정안** | 경고에서 멈추지 않고 "이렇게 고치세요"까지 |
| 5 | **누락 역탐지** | "없어서 위험한 것"(확정일자·보증보험 특약 등)까지 |
| 6 | **부모님 쉬운 설명 모드** | 전문용어 0, 비유 중심 |

## 심사 기준 매핑
- **창의성**: 데이터 교차검증 + 역탐지 + 점수/등급 + 행동 제안
- **편의성**: 텍스트·사진·PDF 아무거나 → 30초 카드. 카카오톡 네이티브
- **(기술)안정성**: 결정론 룰 + graceful degradation + PII 비저장 + 86 테스트 + 정확도 평가셋
- **(투표)공유성**: 공감 시나리오(전세사기·알바) + 점수 공유 루프 + 1탭 체험 데모

## 적용 범위
계약 유형 **4종**(임대차·근로·약관·용역) · MCP 도구 **5종**(analyze_contract · **situation_guide** · explain_for_family · explain_term · suggest_negotiation) · 데모 REST 3종.

> **situation_guide** = 계약서가 없어도 "○○할 때 뭐 봐야 해?"에 답하는 상황별 체크 가이드(부동산·교통사고·병원·보험청구·중고거래·대출 등). "전문지식 없을 때 부르는 도구"로 적용 범위를 크게 넓힘.

## 기술
TypeScript(ESM) · `@modelcontextprotocol/sdk`(Streamable HTTP) · Express · `@resvg`(한글 카드 PNG) · `unpdf`(PDF) · 멀티모달 비전(사진 OCR) · zod · vitest(86). 카카오 클라우드 컨테이너 배포(Dockerfile).

## 안전·책임
법률 자문이 아닌 **참고용 1차 점검**(면책 + 전문가 CTA 항상). 개인정보 **기본 비저장 + 경계 마스킹**. 비단정 표현.

## 데모/실행
```bash
npm install && npm start   # http://127.0.0.1:8787/  (카카오톡 UI, 샘플 1탭 체험)
```
- 3분 시연: [demo-scenario.md](demo-scenario.md)
- 배포/등록: [deploy/kakao-cloud.md](deploy/kakao-cloud.md) · [deploy/playmcp-registration.md](deploy/playmcp-registration.md)
- 법률 검증 로그: [legal/verification-log.md](legal/verification-log.md)
