// 무료 로컬 OCR(Tesseract). Gemini 등 비전 API 한도 초과·실패 시 폴백.
// 우리 구조는 "글자만 추출"하면 되므로(판정은 룰 엔진) OCR로 충분하다. 키·과금 없음.
// 동적 import — 의존성이 없어도 서버가 죽지 않게. 첫 호출 시 한국어 학습데이터를 내려받음(느림).
import type { VisionExtractor, ImageInput } from './visionExtractor.js';
import { isFetchableUrl } from './urlGuard.js';

async function loadImageBytes(image: ImageInput): Promise<Uint8Array | undefined> {
  try {
    if (image.base64) {
      const buf = Buffer.from(image.base64, 'base64');
      return buf.byteLength > 0 ? new Uint8Array(buf) : undefined;
    }
    if (image.url) {
      if (!(await isFetchableUrl(image.url))) return undefined; // SSRF 방어
      const res = await fetch(image.url);
      if (!res.ok) return undefined;
      const ab = await res.arrayBuffer();
      return ab.byteLength > 0 ? new Uint8Array(ab) : undefined;
    }
  } catch {
    return undefined;
  }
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
