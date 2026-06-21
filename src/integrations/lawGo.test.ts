import { describe, expect, it, vi } from 'vitest';
import { createLawGoClient, parseArticle } from './lawGo.js';

const SAMPLE = {
  법령: {
    조문: {
      조문단위: [
        { 조문내용: '제3조(대항력 등) ① 임대차는 그 등기가 없는 경우에도...', 항: [{ 항내용: '② ...' }] },
        { 조문내용: '제3조의2(보증금의 회수) ② 확정일자를 갖춘 임차인은...' }
      ]
    }
  }
};

const okFetch = (obj: unknown): typeof fetch =>
  vi.fn(async () => new Response(JSON.stringify(obj), { status: 200 })) as unknown as typeof fetch;

describe('lawGo · 국가법령정보센터', () => {
  it('조문 prefix로 본문을 찾는다(가지번호 구분)', () => {
    expect(parseArticle(SAMPLE, '제3조')).toContain('대항력');
    expect(parseArticle(SAMPLE, '제3조의2')).toContain('보증금의 회수');
  });

  it('OC가 없으면 클라이언트를 만들지 않는다', () => {
    expect(createLawGoClient({ oc: '' })).toBeUndefined();
  });

  it('조문 원문을 조회한다', async () => {
    const client = createLawGoClient({ oc: 'me', fetcher: okFetch(SAMPLE) })!;
    const text = await client.fetchArticleText('주택임대차보호법', '제3조의2(보증금의 회수)');
    expect(text).toContain('확정일자');
  });

  it('동일 조회는 캐시한다', async () => {
    const fetcher = okFetch(SAMPLE);
    const client = createLawGoClient({ oc: 'me', fetcher })!;
    await client.fetchArticleText('주택임대차보호법', '제3조(대항력 등)');
    await client.fetchArticleText('주택임대차보호법', '제3조(대항력 등)');
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it('오류 시 undefined(큐레이션으로 폴백)', async () => {
    const client = createLawGoClient({
      oc: 'me',
      fetcher: vi.fn(async () => {
        throw new Error('net');
      }) as unknown as typeof fetch
    })!;
    expect(await client.fetchArticleText('주택임대차보호법', '제3조')).toBeUndefined();
  });
});
