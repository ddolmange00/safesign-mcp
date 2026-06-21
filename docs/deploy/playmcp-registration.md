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

## ⚠️ 환경변수(키) 주입 — PlayMCP in KC 제약 (2026-06 확인)
**확인 결과: PlayMCP in KC의 "Git 소스 빌드" 플로우는 런타임 환경변수 주입 UI가 없다.**
- 등록 폼 필드: `MCP 서버 이름 · 설명 · Git URL · 브랜치/ref · Dockerfile 경로 · PAT`뿐 (환경변수/시크릿 칸 없음).
- 상세/모니터링 탭에도 환경변수 설정·편집 항목 없음. 등록 후 **수정 버튼 없음**(중지/삭제만).
- 따라서 공개 repo로 Git 빌드하면 컨테이너에 키가 없어 **키 기반 기능은 graceful 스킵**된다.

키 없이도 **정상 동작**: 텍스트·PDF·Tesseract OCR·상황 가이드·룰 판정·안전도 등급·누락탐지·협상문구·내장 조문 큐레이션.
키가 있어야 **켜지는** 기능:
| 키 | 켜는 기능 |
|---|---|
| `MOLIT_API_KEY` | 깡통전세 시세검증(전국) — 핵심 차별화 |
| `LAW_GO_OC` | 조문 원문 실시간 보강(없으면 내장 큐레이션) |
| `GEMINI_API_KEY` | 사진 OCR 정확도↑ (없으면 Tesseract 폴백, 정상) |
| `SAFESIGN_PUBLIC_BASE_URL` | 카드 이미지 절대경로(카카오 클라이언트 렌더) |

### 키를 배포 컨테이너에 넣는 방법 (env UI가 없으므로 빌드 시점에 주입)
1. **비공개 repo + PAT (권장)**: 키를 `ENV`로 굽는 Dockerfile을 담은 **비공개** GitHub repo를 만들고, Git 소스 빌드에서 그 repo URL + PAT로 등록. 공개 repo는 그대로 canonical 유지.
2. **비공개 이미지 + Container Registry**: 로컬에서 키를 구운 이미지를 빌드→KCR(비공개) push→"이미지 등록".
3. **graceful 수용**: 호스팅 엔드포인트에서 깡통전세 시세검증만 끄고 나머지 기능으로 운영.

> 공개 repo·이미지에는 절대 키 금지. 비공개 repo/레지스트리라도 이미지 레이어에 키가 박히므로(pull 가능자 노출) MOLIT/LAW 같은 저민감 공개데이터 키에 한정 권장. PAT·레지스트리 자격증명 입력은 **사용자 본인**이 수행.

### 실제 적용 결과 (2026-06, 완료·검증)
- **방법 1(비공개 repo + PAT)로 배포 완료.** 비공개 deploy repo **`ddolmange00/safesign-mcp-deploy`** = canonical 소스(키 없음) + Dockerfile에 `ENV MOLIT_API_KEY/LAW_GO_OC/SAFESIGN_PUBLIC_BASE_URL` 주입. 공개 repo는 키 0건으로 깨끗하게 유지.
- **PAT는 classic(`repo` 스코프)이 확실히 동작.** fine-grained는 "Only select repositories → safesign-mcp-deploy" + "Repository permissions → Contents: Read-only"를 **둘 다** 켜야 하며, 빠지면 빌드가 `init:git-clone`에서 `remote: Write access to repository not granted … 403`으로 실패한다.
- **엔드포인트(동일 재현)**: `https://safesign.playmcp-endpoint.kakaocloud.io/mcp` (서버 이름=엔드포인트 이름 `safesign` 유지).
- **검증**: `GET /health` → `marketDataConfigured:true, lawApiConfigured:true`. 강남 전세 30억 입력 → "전세가율 112% 깡통전세 위험"(매매 중앙값 268,500만원·표본 400건) 라이브 출력. 카드 이미지 절대경로 정상 렌더.
- **운영 메모**: PAT는 *빌드 시점*에만 클론에 쓰임(런타임 InferenceService는 빌드된 이미지 사용). 빌드 후 토큰 삭제 가능하나, 재빌드(재등록) 시 다시 필요. classic `repo`는 전 repo 접근이라 대회 종료 후 삭제 권장. 키 변경 절차: deploy repo Dockerfile 수정→push→safesign 삭제→deploy repo URL+PAT로 재등록.

## 검증
- `GET <Endpoint>/health` → `{ ok: true, ... }`
- `GET <Endpoint>/` → 카카오톡 데모 페이지
- `POST <Endpoint>/mcp` (tools/list, tools/call)
