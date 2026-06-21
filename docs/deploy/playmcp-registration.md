# PlayMCP 등록 (AGENTIC PLAYER 10)

> 배포된 공개 URL의 MCP 엔드포인트를 PlayMCP에 등록하면, 카카오톡 'Kakao Tools'로 노출된다.

## MCP 엔드포인트
- Streamable HTTP: `POST https://<공개도메인>/mcp` (별칭 `/api/mcp`)
- 헬스: `GET /health`

## 등록 정보(권장)
- **이름**: 싸인전에 (SafeSign)
- **한 줄 소개**: 사인하기 전에, 30초 계약 건강검진.
- **설명**: 계약서·약관을 안전도 점수·등급으로 진단하고, 독소·누락 조항과 깡통전세 위험, 분쟁 다발 유형·예상 피해·권장 수정안을 카드로 돌려줍니다. 사진/PDF/텍스트 입력 지원.

## 노출 도구 (4종)
| 도구 | 설명 | 예시 입력 |
|---|---|---|
| `analyze_contract` | 계약 위험 종합 점검 + 건강검진 카드 | `{ "text": "<계약서 전문/특약>" }` 또는 `{ "image_url": "..." }` |
| `explain_for_family` | 부모님·친구에게 설명하듯 쉬운 말 요약 | `{ "text": "<계약서>" }` |
| `explain_term` | 계약 용어 평이 설명 | `{ "term": "확정일자" }` |
| `suggest_negotiation` | 불리 조항 요구·수정 문구 | `{ "text": "<계약서>" }` |

## 체크
- [ ] 공개 URL `/mcp`로 `tools/list`·`tools/call` 응답 정상
- [ ] `SAFESIGN_PUBLIC_BASE_URL` 설정 → 카드 이미지가 카카오 클라이언트에서 렌더됨
- [ ] 도구 설명·아이콘·예시 입력 정비
- [ ] 데모 페이지(`/`)로 심사·시연 가능

## 검증 절차(브라우저/CLI)
```bash
curl -X POST https://<도메인>/mcp -H 'Content-Type: application/json' \
  -H 'Accept: application/json, text/event-stream' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
```
