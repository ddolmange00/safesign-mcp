// PDF에서 텍스트 추출(서버리스 친화 unpdf). 디지털 PDF는 LLM 없이 추출 가능.
// 스캔본(이미지) PDF는 텍스트가 비어 나오며, 그 경우 호출측이 비전 경로로 폴백한다.
export type PdfExtractor = (bytes: Uint8Array) => Promise<string | undefined>;

export function createPdfExtractor(): PdfExtractor {
  return async (bytes: Uint8Array): Promise<string | undefined> => {
    try {
      // 동적 import — 의존성이 없어도 서버가 죽지 않게.
      const { extractText, getDocumentProxy } = await import('unpdf');
      // pdf.js는 입력 버퍼를 워커로 transfer하며 detach한다 → 호출측 버퍼 보존을 위해 복사본 전달.
      const pdf = await getDocumentProxy(bytes.slice());
      const { text } = await extractText(pdf, { mergePages: true });
      const merged = Array.isArray(text) ? text.join('\n') : text;
      return merged && merged.trim().length > 0 ? merged : undefined;
    } catch {
      return undefined;
    }
  };
}
