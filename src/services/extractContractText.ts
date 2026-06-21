// 입력(텍스트/PDF/이미지)을 분석 가능한 "계약 원문 텍스트"로 정규화.
// 우선순위: 텍스트 > PDF(디지털) > 이미지(비전). 각 단계는 실패 시 다음으로/안내로 폴백(graceful).
import type { VisionExtractor } from './visionExtractor.js';
import type { PdfExtractor } from './pdfExtractor.js';
import { isFetchableUrl } from './urlGuard.js';

export interface ExtractSources {
  text?: string;
  imageUrl?: string;
  imageBase64?: string;
  imageMimeType?: string;
  pdfUrl?: string;
  pdfBase64?: string;
}

export interface ExtractDeps {
  vision?: VisionExtractor | undefined;
  pdf?: PdfExtractor | undefined;
  fetcher?: typeof fetch;
}

export interface ExtractResult {
  text?: string;
  source: 'text' | 'pdf' | 'image' | 'none';
  /** 추출 실패/스킵 사유(사용자 안내용) */
  note?: string;
}

const MIN_LEN = 10;
const MAX_BYTES = 15 * 1024 * 1024; // 15MB 가드

async function loadBytes(
  url: string | undefined,
  base64: string | undefined,
  fetcher: typeof fetch
): Promise<Uint8Array | undefined> {
  try {
    if (base64) {
      const buf = Buffer.from(base64, 'base64');
      return buf.byteLength > 0 && buf.byteLength <= MAX_BYTES ? new Uint8Array(buf) : undefined;
    }
    if (url) {
      // SSRF 방어: 사설/내부망 URL은 거부.
      if (!(await isFetchableUrl(url))) return undefined;
      const res = await fetcher(url);
      if (!res.ok) return undefined;
      const ab = await res.arrayBuffer();
      return ab.byteLength > 0 && ab.byteLength <= MAX_BYTES ? new Uint8Array(ab) : undefined;
    }
  } catch {
    return undefined;
  }
  return undefined;
}

export async function extractContractText(src: ExtractSources, deps: ExtractDeps = {}): Promise<ExtractResult> {
  const fetcher = deps.fetcher ?? fetch;

  if (src.text && src.text.trim().length >= MIN_LEN) {
    return { text: src.text, source: 'text' };
  }

  if (src.pdfUrl || src.pdfBase64) {
    if (!deps.pdf) return { source: 'none', note: 'PDF 추출기가 연동되지 않았어요.' };
    const bytes = await loadBytes(src.pdfUrl, src.pdfBase64, fetcher);
    if (!bytes) return { source: 'none', note: 'PDF를 불러오지 못했어요. 파일을 확인해 주세요.' };
    const text = await deps.pdf(bytes);
    if (text && text.trim().length >= MIN_LEN) return { text, source: 'pdf' };
    // 스캔본 PDF면 텍스트가 비어 나온다 → 이미지(비전) 경로 안내.
    return { source: 'none', note: '스캔본 PDF로 보여요. 페이지를 사진으로 찍어 보내주시면 글자를 읽어볼게요.' };
  }

  if (src.imageUrl || src.imageBase64) {
    if (!deps.vision) {
      return { source: 'none', note: '이미지 분석(비전)이 아직 연동되지 않았어요(SAFESIGN_LLM_API_KEY). 지금은 텍스트를 붙여넣어 주세요.' };
    }
    const text = await deps.vision({
      ...(src.imageUrl ? { url: src.imageUrl } : {}),
      ...(src.imageBase64 ? { base64: src.imageBase64 } : {}),
      ...(src.imageMimeType ? { mimeType: src.imageMimeType } : {})
    });
    if (text && text.trim().length >= MIN_LEN) return { text, source: 'image' };
    return { source: 'none', note: '이미지에서 글자를 충분히 읽지 못했어요. 더 선명한 사진이나 텍스트를 보내주세요.' };
  }

  return { source: 'none', note: '분석할 계약서 텍스트·사진·PDF 중 하나를 보내주세요.' };
}
