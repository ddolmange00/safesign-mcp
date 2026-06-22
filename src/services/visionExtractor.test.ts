import { describe, expect, it, vi } from 'vitest';
import { createVisionExtractor, createFallbackVision } from './visionExtractor.js';

const completion = (text: string): typeof fetch =>
  vi.fn(async () =>
    new Response(JSON.stringify({ choices: [{ message: { content: text } }] }), { status: 200 })
  ) as unknown as typeof fetch;

describe('visionExtractor · 이미지 OCR(멀티모달)', () => {
  it('키가 없으면 추출기를 만들지 않는다', () => {
    expect(createVisionExtractor({ apiKey: '', model: 'm' })).toBeUndefined();
  });

  it('이미지 URL에서 추출 텍스트를 돌려준다', async () => {
    const extract = createVisionExtractor({ apiKey: 'k', model: 'm', fetcher: completion('주택임대차계약서 전세 보증금 3억원') })!;
    const text = await extract({ url: 'https://1.1.1.1/c.jpg' });
    expect(text).toContain('보증금');
  });

  it('base64는 data URL로 변환해 보낸다', async () => {
    const fetcher = completion('계약 내용');
    const extract = createVisionExtractor({ apiKey: 'k', model: 'm', fetcher })!;
    await extract({ base64: 'AAAA', mimeType: 'image/png' });
    const call = (fetcher as unknown as ReturnType<typeof vi.fn>).mock.calls[0]!;
    const body = JSON.parse(call[1].body);
    expect(body.messages[0].content[1].image_url.url).toBe('data:image/png;base64,AAAA');
  });

  it('primary 실패(한도초과 등) 시 폴백 추출기로 넘어간다', async () => {
    const ext = createFallbackVision(
      async () => undefined,
      async () => '폴백에서 추출한 계약 텍스트입니다'
    );
    expect(await ext({ url: 'https://1.1.1.1/c.jpg' })).toContain('폴백');
  });

  it('primary 성공 시 폴백을 호출하지 않는다', async () => {
    let fbCalled = false;
    const ext = createFallbackVision(
      async () => '주택임대차계약서 전세 보증금',
      async () => {
        fbCalled = true;
        return 'fallback';
      }
    );
    expect(await ext({ base64: 'AAAA' })).toContain('주택임대차');
    expect(fbCalled).toBe(false);
  });

  it('API 오류 시 undefined(텍스트 모드로 폴백)', async () => {
    const extract = createVisionExtractor({
      apiKey: 'k',
      model: 'm',
      fetcher: vi.fn(async () => new Response('err', { status: 500 })) as unknown as typeof fetch
    })!;
    expect(await extract({ url: 'https://1.1.1.1/c.jpg' })).toBeUndefined();
  });
});
