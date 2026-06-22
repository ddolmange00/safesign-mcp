// 이미지(계약서 사진)에서 텍스트를 추출하는 멀티모달 LLM 클라이언트.
// OpenAI 호환 chat/completions(vision). fetcher 주입으로 테스트 결정론화. 키 없으면 만들지 않음.
// ⚠️ 추출만 한다(판정 아님). 추출 텍스트는 기존 룰 엔진으로 들어가 판정된다.

import { isFetchableUrl } from './urlGuard.js';

export interface ImageInput {
  url?: string;
  base64?: string;
  mimeType?: string;
}

export type VisionExtractor = (image: ImageInput) => Promise<string | undefined>;

export interface VisionExtractorOptions {
  apiKey: string;
  model: string;
  endpoint?: string;
  fetcher?: typeof fetch;
}

const DEFAULT_ENDPOINT = 'https://api.openai.com/v1/chat/completions';
const PROMPT =
  '이 이미지는 한국어 계약서 또는 약관입니다. 보이는 모든 글자(특약사항·표 포함)를 ' +
  '원문 그대로, 위에서 아래 순서로 추출해 평문 텍스트로만 반환하세요. 해석·요약·코멘트 없이 추출 텍스트만 출력합니다.';

function readContent(data: unknown): string | undefined {
  const content = (data as { choices?: Array<{ message?: { content?: unknown } }> })?.choices?.[0]?.message?.content;
  if (typeof content === 'string') return content;
  // 일부 호환 API는 content를 파트 배열로 준다.
  if (Array.isArray(content)) {
    const joined = content.map((p) => (typeof p === 'object' && p && 'text' in p ? String((p as { text: unknown }).text) : '')).join('');
    return joined || undefined;
  }
  return undefined;
}

/** primary가 실패(undefined: 오류·한도초과 등)하면 fallback으로 넘기는 비전 추출기. */
export function createFallbackVision(primary: VisionExtractor, fallback: VisionExtractor): VisionExtractor {
  return async (image: ImageInput): Promise<string | undefined> => {
    const first = await primary(image);
    if (first !== undefined) return first;
    return fallback(image);
  };
}

export function createVisionExtractor(options: VisionExtractorOptions): VisionExtractor | undefined {
  if (!options.apiKey) return undefined;
  const fetcher = options.fetcher ?? fetch;
  const endpoint = options.endpoint ?? DEFAULT_ENDPOINT;

  return async (image: ImageInput): Promise<string | undefined> => {
    // SSRF 방어: 외부 LLM이 가져갈 image.url이 사설/내부망으로 해석되면 거부.
    if (image.url && !(await isFetchableUrl(image.url))) return undefined;
    const imageUrl =
      image.url ?? (image.base64 ? `data:${image.mimeType ?? 'image/jpeg'};base64,${image.base64}` : undefined);
    if (!imageUrl) return undefined;
    try {
      const res = await fetcher(endpoint, {
        method: 'POST',
        signal: AbortSignal.timeout(30000), // 비전 LLM 응답 지연이 도구 호출을 무한 대기시키지 않게.
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${options.apiKey}` },
        body: JSON.stringify({
          model: options.model,
          temperature: 0,
          messages: [
            {
              role: 'user',
              content: [
                { type: 'text', text: PROMPT },
                { type: 'image_url', image_url: { url: imageUrl } }
              ]
            }
          ]
        })
      });
      if (!res.ok) return undefined;
      const text = readContent(await res.json());
      return text && text.trim().length > 0 ? text : undefined;
    } catch {
      return undefined; // graceful — 비전 실패 시 텍스트 모드 안내로 폴백
    }
  };
}
