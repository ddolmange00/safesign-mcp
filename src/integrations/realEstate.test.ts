import { describe, expect, it, vi } from 'vitest';
import { createMolitMarketClient, parseDeposits, parseSaleAmounts } from './realEstate.js';

const JEONSE_XML = `<items>
  <item><deposit>20,000</deposit></item>
  <item><deposit>25,000</deposit></item>
  <item><deposit>30,000</deposit></item>
  <item><deposit>27,000</deposit></item>
</items>`;
const SALE_XML = `<items>
  <item><dealAmount>40,000</dealAmount></item>
  <item><dealAmount>42,000</dealAmount></item>
  <item><dealAmount>38,000</dealAmount></item>
</items>`;

// jeonse 엔드포인트엔 전세 XML, sale 엔드포인트엔 매매 XML을 돌려주는 fetcher.
const routedFetch = (): typeof fetch =>
  vi.fn(async (url: string) =>
    new Response(url.includes('AptTradeDev') ? SALE_XML : JEONSE_XML, { status: 200 })
  ) as unknown as typeof fetch;

describe('realEstate · 국토부 실거래가(전세+매매)', () => {
  it('전세 보증금·매매 거래금액을 각각 파싱한다', () => {
    expect(parseDeposits(JEONSE_XML)).toEqual([20000, 25000, 30000, 27000]);
    expect(parseSaleAmounts(SALE_XML)).toEqual([40000, 42000, 38000]);
  });

  it('키가 없으면 클라이언트를 만들지 않는다', () => {
    expect(createMolitMarketClient({ apiKey: '' })).toBeUndefined();
  });

  it('전세·매매 중앙값과 표본수를 함께 돌려준다', async () => {
    const client = createMolitMarketClient({ apiKey: 'k', fetcher: routedFetch() })!;
    const stats = await client.lookupMarketStats('11500', '202606');
    expect(stats?.medianJeonseManwon).toBe(26000);
    expect(stats?.sampleCount).toBe(4);
    expect(stats?.medianSaleManwon).toBe(40000);
    expect(stats?.saleSampleCount).toBe(3);
  });

  it('동일 조회는 캐시한다(전세+매매 2회만 호출)', async () => {
    const fetcher = routedFetch();
    const client = createMolitMarketClient({ apiKey: 'k', fetcher })!;
    await client.lookupMarketStats('11500', '202606');
    await client.lookupMarketStats('11500', '202606');
    expect(fetcher).toHaveBeenCalledTimes(2); // jeonse+sale 1세트, 2번째는 캐시
  });

  it('API 오류 시 undefined(도구는 죽지 않음)', async () => {
    const client = createMolitMarketClient({
      apiKey: 'k',
      fetcher: vi.fn(async () => {
        throw new Error('network');
      }) as unknown as typeof fetch
    })!;
    expect(await client.lookupMarketStats('11500')).toBeUndefined();
  });
});
