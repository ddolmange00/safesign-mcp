// 무료 로컬 OCR(Tesseract). Gemini 등 비전 API 한도 초과·실패 시 폴백.
// 우리 구조는 "글자만 추출"하면 되므로(판정은 룰 엔진) OCR로 충분하다. 키·과금 없음.
// 동적 import — 의존성이 없어도 서버가 죽지 않게. 첫 호출 시 한국어 학습데이터를 내려받음(느림).
import type { VisionExtractor, ImageInput } from './visionExtractor.js';
import { safeFetchBytes } from './urlGuard.js';

const MAX_IMAGE_BYTES = 15 * 1024 * 1024; // 15MB 가드

async function loadImageBytes(image: ImageInput): Promise<Uint8Array | undefined> {
  if (image.base64) {
    const buf = Buffer.from(image.base64, 'base64');
    return buf.byteLength > 0 && buf.byteLength <= MAX_IMAGE_BYTES ? new Uint8Array(buf) : undefined;
  }
  // SSRF 방어 + 타임아웃 + 리다이렉트 비추적 + 크기 상한.
  if (image.url) return safeFetchBytes(image.url, { maxBytes: MAX_IMAGE_BYTES });
  return undefined;
}

export function createTesseractExtractor(): VisionExtractor {
  return async (image: ImageInput): Promise<string | undefined> => {
    const bytes = await loadImageBytes(image);
    if (!bytes) return undefined;
    try {
      // tesseract.js v7: recognize는 default export에 있다(named export 아님).
      const tesseract = await import('tesseract.js');
      const recognize = tesseract.default?.recognize ?? (tesseract as { recognize?: typeof tesseract.default.recognize }).recognize;
      if (!recognize) return undefined;
      const { data } = await recognize(Buffer.from(bytes), 'kor+eng');
      const text = (data?.text ?? '').trim();
      return text.length >= 10 ? text : undefined;
    } catch {
      return undefined; // OCR 불가 시 텍스트 입력 안내로 폴백
    }
  };
}
