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

app.listen(config.port, '0.0.0.0', () => {
  console.log(`싸인전에(SafeSign) MCP 서버 → 0.0.0.0:${config.port}`);
  console.log(`  사진(비전): ${gemini ? '비전 API + Tesseract 폴백' : 'Tesseract 무료 OCR만 (GEMINI_API_KEY로 정확도↑)'}`);
  console.log(`  PDF 추출: configured (unpdf)`);
  console.log(`  실거래가 시세검증: ${market ? 'configured' : '미설정 → 스킵 (MOLIT_API_KEY)'}`);
  console.log(`  조문 원문: 큐레이션 내장${lawArticles ? ' + 법령API 보강' : ''}`);
  console.log(`  persistence: ${config.redisUrl ? 'MemStore/Redis' : 'in-memory'}`);
});
