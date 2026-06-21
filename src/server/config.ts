import { loadEnvFile } from 'node:process';

export interface SafeSignConfig {
  port: number;
  llmApiKey: string;
  llmModel: string;
  llmEndpoint: string;
  allowedHosts: string[];
  publicBaseUrl?: string;
  redisUrl: string;
  /** 국토부 실거래가 등 data.go.kr 서비스키 */
  molitApiKey: string;
  /** 국가법령정보센터 OPEN API OC(이메일 기반 등록 ID) */
  lawGoOc: string;
}

export function loadSafeSignEnvFile(path = '.env'): boolean {
  try {
    loadEnvFile(path);
    return true;
  } catch (error) {
    if (error instanceof Error && 'code' in error && (error as { code?: string }).code === 'ENOENT') {
      return false;
    }
    throw error;
  }
}

export function createSafeSignConfig(env: NodeJS.ProcessEnv): SafeSignConfig {
  const publicBaseUrl = resolvePublicBaseUrl(env);
  const allowedHosts = (env.SAFESIGN_ALLOWED_HOSTS ?? '')
    .split(',')
    .map((h) => h.trim())
    .filter(Boolean);
  // 명시적으로 호스트 검사를 켰을 때만 공개 URL 호스트도 함께 허용한다.
  if (allowedHosts.length > 0 && publicBaseUrl) {
    const publicHost = new URL(publicBaseUrl).host;
    if (!allowedHosts.includes(publicHost)) allowedHosts.push(publicHost);
  }

  const llm = resolveLlm(env);

  return {
    port: Number(env.PORT ?? 8787),
    llmApiKey: llm.apiKey,
    llmModel: llm.model,
    llmEndpoint: llm.endpoint,
    allowedHosts,
    ...(publicBaseUrl ? { publicBaseUrl } : {}),
    redisUrl: env.SAFESIGN_REDIS_URL ?? env.REDIS_URL ?? '',
    molitApiKey: env.MOLIT_API_KEY ?? env.DATA_GO_KR_KEY ?? '',
    lawGoOc: env.LAW_GO_OC ?? ''
  };
}

// 비전 LLM 설정 해석. GEMINI_API_KEY만 넣어도 OpenAI 호환 Gemini 엔드포인트로 자동 구성.
function resolveLlm(env: NodeJS.ProcessEnv): { apiKey: string; model: string; endpoint: string } {
  const explicit = env.SAFESIGN_LLM_API_KEY ?? env.OPENAI_API_KEY ?? '';
  const gemini = env.GEMINI_API_KEY ?? env.GOOGLE_API_KEY ?? '';
  const useGemini = !explicit && Boolean(gemini);
  return {
    apiKey: explicit || gemini,
    model: env.SAFESIGN_LLM_MODEL ?? (useGemini ? 'gemini-2.5-flash' : 'gpt-5.5'),
    endpoint:
      env.SAFESIGN_LLM_ENDPOINT ??
      (useGemini ? 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions' : 'https://api.openai.com/v1/chat/completions')
  };
}

function resolvePublicBaseUrl(env: NodeJS.ProcessEnv): string | undefined {
  const raw = env.SAFESIGN_PUBLIC_BASE_URL || env.VERCEL_PROJECT_PRODUCTION_URL || env.VERCEL_URL || env.RENDER_EXTERNAL_URL;
  if (!raw) return undefined;
  const url = raw.startsWith('http') ? raw : `https://${raw}`;
  return url.replace(/\/+$/u, '');
}
