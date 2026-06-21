# 카카오 클라우드 배포 (예선 요건)

> 컨테이너 1개로 MCP 서버(`/mcp`) + 데모 페이지(`/`) + 카드 렌더(`/api/card`)를 모두 서빙한다.

## 1. 로컬 빌드·실행 확인
```bash
npm ci
npm run typecheck && npm test
docker build -t safesign-mcp .
docker run -p 8787:8787 --env-file .env safesign-mcp
curl http://127.0.0.1:8787/health      # {"ok":true,...}
# 브라우저로 http://127.0.0.1:8787/ → 데모(카카오톡 UI)
```

## 2. 환경변수 (모두 선택 — 없으면 해당 기능만 graceful 스킵)
| 키 | 용도 |
|---|---|
| `SAFESIGN_PUBLIC_BASE_URL` | 카드 이미지 절대경로(카카오 Tools 노출 시 필수) |
| `SAFESIGN_LLM_API_KEY`/`_MODEL`/`_ENDPOINT` | 사진(비전) OCR |
| `MOLIT_API_KEY` | 국토부 실거래가(전세가율·깡통전세) |
| `LAW_GO_OC` | 국가법령정보센터 조문 원문 보강 |
| `SAFESIGN_REDIS_URL` | (선택) MemStore 캐시 |
| `SAFESIGN_ALLOWED_HOSTS` | (선택) Host 화이트리스트 |

비밀키는 **절대 커밋 금지** — 카카오 클라우드 시크릿/환경변수로 주입.

## 3. 카카오 클라우드(KC) 절차 (요약)
1. **Container Registry**에 이미지 푸시
   ```bash
   docker tag safesign-mcp <registry>/safesign-mcp:latest
   docker push <registry>/safesign-mcp:latest
   ```
2. **컨테이너 실행**(KubeApp/VM): 포트 8787, 위 환경변수 주입, health 경로 `/health`.
3. 외부 도메인 연결 후 `SAFESIGN_PUBLIC_BASE_URL`에 그 https URL 지정(카드 이미지가 절대경로로 나오도록).
4. 프록시 뒤이므로 Host 검사는 기본 꺼짐(`SAFESIGN_ALLOWED_HOSTS` 지정 시에만 화이트리스트).

## 4. 배포 전 체크리스트
- [ ] `npm run typecheck && npm test` 녹색
- [ ] `/health` 200, 카드 PNG 200
- [ ] LLM/MOLIT/LAW 키 없을 때도 도구 정상(텍스트 모드·시세 스킵)
- [ ] PII 비저장 확인, 면책/CTA 노출
- [ ] 콜드스타트·타임아웃 점검, 롤백 이미지 태그 확보
