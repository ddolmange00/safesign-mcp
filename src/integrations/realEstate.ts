// 국토교통부 실거래가 클라이언트. 전세가율 판정을 위해 "전세"와 "매매" 실거래를 함께 조회한다.
// 부수효과(HTTP)는 여기에만. fetcher 주입으로 테스트 결정론화. 키 없으면 클라이언트를 만들지 않음.
import type { MarketStats } from '../domain/marketRisk.js';

export interface MarketDataClient {
  lookupMarketStats(lawdCd: string, dealYmd?: string): Promise<MarketStats | undefined>;
}

export interface MolitClientOptions {
  apiKey: string;
  fetcher?: typeof fetch;
  /** 전월세 실거래가 엔드포인트 */
  jeonseEndpoint?: string;
  /** 아파트 매매 실거래가 엔드포인트(전세가율 분모) */
  saleEndpoint?: string;
  ttlMs?: number;
}

// 아파트 전월세: RTMSDataSvcAptRent / 아파트 매매(상세): RTMSDataSvcAptTradeDev (data.go.kr 1613000)
const DEFAULT_JEONSE_ENDPOINT = 'https://apis.data.go.kr/1613000/RTMSDataSvcAptRent/getRTMSDataSvcAptRent';
const DEFAULT_SALE_ENDPOINT = 'https://apis.data.go.kr/1613000/RTMSDataSvcAptTradeDev/getRTMSDataSvcAptTradeDev';

function recentYmd(): string {
  // 현월은 실거래 신고 지연으로 데이터가 적어 "전월"을 기본 조회월로 쓴다.
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() - 1);
  return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function median(nums: number[]): number {
  if (nums.length === 0) return 0;
  const s = [...nums].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid]! : Math.round((s[mid - 1]! + s[mid]!) / 2);
}

// 태그는 상수 → 정규식을 모듈 1회 컴파일(호출마다 재생성 방지). 전역 플래그라 사용 전 lastIndex 리셋.
const DEPOSIT_RE = /<(?:deposit|보증금액)>\s*([\d,]+)\s*<\/(?:deposit|보증금액)>/g;
const SALE_RE = /<(?:dealAmount|거래금액)>\s*([\d,]+)\s*<\/(?:dealAmount|거래금액)>/g;

function matchAmounts(payload: string, re: RegExp): number[] {
  const out: number[] = [];
  re.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(payload)) !== null) {
    const n = Number((m[1] ?? '').replace(/,/g, ''));
    if (Number.isFinite(n) && n > 0) out.push(n);
  }
  return out;
}

/** 전월세 응답에서 보증금액(만원) 추출. */
export function parseDeposits(payload: string): number[] {
  return matchAmounts(payload, DEPOSIT_RE);
}

/** 매매 응답에서 거래금액(만원) 추출. */
export function parseSaleAmounts(payload: string): number[] {
  return matchAmounts(payload, SALE_RE);
}

export function createMolitMarketClient(options: MolitClientOptions): MarketDataClient | undefined {
  if (!options.apiKey) return undefined;
  const fetcher = options.fetcher ?? fetch;
  const jeonseEndpoint = options.jeonseEndpoint ?? DEFAULT_JEONSE_ENDPOINT;
  const saleEndpoint = options.saleEndpoint ?? DEFAULT_SALE_ENDPOINT;
  const ttlMs = options.ttlMs ?? 6 * 60 * 60 * 1000;
  const cache = new Map<string, { value: MarketStats | undefined; expires: number }>();

  const fetchAmounts = async (endpoint: string, lawdCd: string, dealYmd: string, kind: 'jeonse' | 'sale'): Promise<number[]> => {
    const url =
      `${endpoint}?serviceKey=${options.apiKey}` +
      `&LAWD_CD=${encodeURIComponent(lawdCd)}&DEAL_YMD=${encodeURIComponent(dealYmd)}&numOfRows=400&pageNo=1`;
    try {
      const res = await fetcher(url, { signal: AbortSignal.timeout(8000) });
      if (!res.ok) return [];
      const text = await res.text();
      return kind === 'jeonse' ? parseDeposits(text) : parseSaleAmounts(text);
    } catch {
      return [];
    }
  };

  return {
    async lookupMarketStats(lawdCd: string, dealYmd = recentYmd()): Promise<MarketStats | undefined> {
      const key = `${lawdCd}:${dealYmd}`;
      const hit = cache.get(key);
      if (hit && hit.expires > Date.now()) return hit.value;

      const [jeonse, sale] = await Promise.all([
        fetchAmounts(jeonseEndpoint, lawdCd, dealYmd, 'jeonse'),
        fetchAmounts(saleEndpoint, lawdCd, dealYmd, 'sale')
      ]);

      let value: MarketStats | undefined;
      if (jeonse.length > 0 || sale.length > 0) {
        value = {
          sampleCount: jeonse.length,
          ...(jeonse.length > 0 ? { medianJeonseManwon: median(jeonse) } : {}),
          ...(sale.length > 0 ? { medianSaleManwon: median(sale), saleSampleCount: sale.length } : {})
        };
      }
      cache.set(key, { value, expires: Date.now() + ttlMs });
      return value;
    }
  };
}
