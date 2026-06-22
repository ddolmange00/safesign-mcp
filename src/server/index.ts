import { createSafeSignConfig, loadSafeSignEnvFile } from './config.js';
import { createSafeSignHttpApp } from './safeSignServer.js';
import { createMolitMarketClient } from '../integrations/realEstate.js';
import { createLawGoClient } from '../integrations/lawGo.js';
import { createVisionExtractor, createFallbackVision } from '../services/visionExtractor.js';
import { createTesseractExtractor } from '../services/tesseractExtractor.js';
import { createPdfExtractor } from '../services/pdfExtractor.js';

loadSafeSignEnvFile();
const config = createSafeSignConfig(process.env);

const market = createMolitMarketClient({ apiKey: config.molitApiKey });
const lawArticles = createLawGoClient({ oc: config.lawGoOc });
// 사진 OCR: Gemini(무료 티어) 우선, 실패/한도 초과 시 Tesseract(무료 로컬 OCR)로 폴백.
const tesseract = createTesseractExtractor();
const gemini = createVisionExtractor({ apiKey: config.llmApiKey, model: config.llmModel, endpoint: config.llmEndpoint });
const vision = gemini ? createFallbackVision(gemini, tesseract) : tesseract;
const pdf = createPdfExtractor();

const app = createSafeSignHttpApp({
  llmConfigured: Boolean(gemini),
  redisConfigured: Boolean(config.redisUrl),
  allowedHosts: config.allowedHosts,
  pdf,
  vision,
  ...(market ? { market } : {}),
  ...(lawArticles ? { lawArticles } : {}),
  ...(config.publicBaseUrl ? { publicBaseUrl: config.publicBaseUrl } : {})
});

if (!config.publicBaseUrl) {
  // 카드 이미지가 상대경로가 되어 카카오 클라이언트에서 렌더되지 않을 수 있다(텍스트 리포트는 정상).
  console.warn('  ⚠️ SAFESIGN_PUBLIC_BASE_URL 미설정 → 카드 이미지가 상대경로로 출력됩니다(클라이언트 렌더 불가 가능).');
}

const server = app.listen(config.port, '0.0.0.0', () => {
  console.log(`싸인전에(SafeSign) MCP 서버 → 0.0.0.0:${config.port}`);
  console.log(`  사진(비전): ${gemini ? '비전 API + Tesseract 폴백' : 'Tesseract 무료 OCR만 (GEMINI_API_KEY로 정확도↑)'}`);
  console.log(`  PDF 추출: configured (unpdf)`);
  console.log(`  실거래가 시세검증: ${market ? 'configured' : '미설정 → 스킵 (MOLIT_API_KEY)'}`);
  console.log(`  조문 원문: 큐레이션 내장${lawArticles ? ' + 법령API 보강' : ''}`);
  console.log(`  persistence: ${config.redisUrl ? 'MemStore/Redis' : 'in-memory'}`);
});

// 미처리 오류로 프로세스가 통째로 죽지 않게(부분 결과 우선 — graceful degradation 철학).
process.on('unhandledRejection', (reason) => {
  console.error('unhandledRejection:', reason instanceof Error ? reason.message : reason);
});
process.on('uncaughtException', (err) => {
  console.error('uncaughtException:', err instanceof Error ? err.message : err);
});
// 컨테이너 종료 신호 시 진행 중 요청을 정리하고 내려간다(최대 5초 대기 후 강제 종료).
for (const sig of ['SIGTERM', 'SIGINT'] as const) {
  process.on(sig, () => {
    console.log(`${sig} 수신 → 서버 종료`);
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 5000).unref();
  });
}
