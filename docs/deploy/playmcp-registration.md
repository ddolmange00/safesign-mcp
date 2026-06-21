# 배포 & PlayMCP 등록 (PlayMCP in KC · Git 소스 빌드)

> 출처: 카카오 "Git 소스로 MCP 서버 등록하기" 가이드.
> 우리 repo는 **public + 루트 Dockerfile + main 브랜치**라 그대로 빌드된다.

## 우리 저장소
- Git URL: **https://github.com/ddolmange00/safesign-mcp** (PUBLIC)
- 브랜치: **main** · Dockerfile 경로: **Dockerfile**(루트) · PAT: **불필요(public)**

## 1단계 — PlayMCP in KC에서 Git 소스 빌드
1. **https://playmcp.kakaocloud.io** 접속 → 카카오 계정(PlayMCP 가입 계정) 로그인
2. **"+ 새 MCP 서버 등록" → "Git 소스 빌드"** 선택 후 입력:
   | 항목 | 값 |
   |---|---|
   | MCP 서버 이름 | 싸인전에 (SafeSign) |
   | 설명 | 계약서 건강검진 — 사인 전 30초 위험 점검 |
   | Git URL | `https://github.com/ddolmange00/safesign-mcp` |
   | 브랜치/ref | `main` |
   | Dockerfile 경로 | `Dockerfile` |
   | PAT | (비움 — public) |
3. **등록하기** → Status `Starting` → 수십 초~수 분 → **`Active`**
4. Active 서버 클릭 → 상세의 **Endpoint URL** 복사
   - (MCP 서버 최대 2개, '중지'/'삭제' 가능 — 삭제는 복구 불가)

## 2단계 — PlayMCP에 등록
1단계의 Endpoint URL을 PlayMCP(카카오 Tools)에 MCP 서버로 등록.
- 노출 도구 4종 + 가이드: `analyze_contract` · `situation_guide` · `explain_for_family` · `explain_term` · `suggest_negotiation`
- 한 줄 소개: "사인하기 전에, 30초 건강검진."

## ⚠️ 환경변수(키) 주의
이 컨테이너는 키가 없어도 **텍스트·PDF·Tesseract OCR·상황 가이드는 정상** 동작한다.
다만 아래 기능은 키가 있어야 켜진다 — **PlayMCP in KC 콘솔에서 환경변수 설정이 가능하면** 넣고, 안 되면 해당 기능만 graceful 스킵된다.
| 키 | 켜는 기능 |
|---|---|
| `MOLIT_API_KEY` | 깡통전세 시세검증(전국) |
| `GEMINI_API_KEY` | 사진 OCR 정확도↑ (없으면 Tesseract 폴백) |
| `LAW_GO_OC` | 조문 원문 실시간 보강(없으면 내장 큐레이션) |
| `SAFESIGN_PUBLIC_BASE_URL` | 카드 이미지 절대경로(카카오 클라이언트 렌더) |

> 비밀키는 절대 코드/Git에 커밋하지 말 것(.env는 gitignore). KC 콘솔의 환경변수/시크릿으로 주입.

## 검증
- `GET <Endpoint>/health` → `{ ok: true, ... }`
- `GET <Endpoint>/` → 카카오톡 데모 페이지
- `POST <Endpoint>/mcp` (tools/list, tools/call)
