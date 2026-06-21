import { describe, expect, it } from 'vitest';
import { extractContractText } from './extractContractText.js';

const LONG = '주택임대차계약서 전세 보증금 3억원 특약사항';

describe('extractContractText · 입력 라우팅', () => {
  it('텍스트가 있으면 그대로 사용한다', async () => {
    const r = await extractContractText({ text: LONG }, {});
    expect(r.source).toBe('text');
    expect(r.text).toBe(LONG);
  });

  it('PDF는 추출기를 거쳐 텍스트가 된다', async () => {
    const r = await extractContractText(
      { pdfBase64: Buffer.from('%PDF fake').toString('base64') },
      { pdf: async () => LONG }
    );
    expect(r.source).toBe('pdf');
    expect(r.text).toBe(LONG);
  });

  it('스캔본 PDF(빈 텍스트)는 사진 안내로 폴백한다', async () => {
    const r = await extractContractText(
      { pdfBase64: Buffer.from('x').toString('base64') },
      { pdf: async () => undefined }
    );
    expect(r.source).toBe('none');
    expect(r.note).toContain('사진');
  });

  it('이미지는 비전 추출기를 거친다', async () => {
    const r = await extractContractText({ imageUrl: 'https://x/c.jpg' }, { vision: async () => LONG });
    expect(r.source).toBe('image');
    expect(r.text).toBe(LONG);
  });

  it('비전 미연동이면 안내로 폴백', async () => {
    const r = await extractContractText({ imageUrl: 'https://x/c.jpg' }, {});
    expect(r.source).toBe('none');
    expect(r.note).toContain('텍스트');
  });

  it('입력이 없으면 안내', async () => {
    const r = await extractContractText({}, {});
    expect(r.source).toBe('none');
  });
});
