# 싸인전에(SafeSign) MCP — 카카오 클라우드 컨테이너 배포용.
# 한글 카드 렌더(@resvg)용 NanumGothic 폰트는 assets/fonts에 번들되어 함께 복사된다.
FROM node:22-slim

WORKDIR /app

# 의존성 먼저(레이어 캐시). tsx 런타임 필요 → dev 의존성 포함 설치.
COPY package*.json ./
RUN npm ci

# 소스·폰트·데모 페이지 복사
COPY . .

ENV PORT=8787
EXPOSE 8787

# 헬스체크: 클라우드 프로브가 /health 200을 확인
HEALTHCHECK --interval=30s --timeout=4s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||8787)+'/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["npm", "start"]
