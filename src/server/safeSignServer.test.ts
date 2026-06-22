import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createSafeSignHttpApp } from './safeSignServer.js';

const isPng = (body: unknown): boolean =>
  Buffer.isBuffer(body) && body.subarray(0, 4).toString('hex') === '89504e47';

const TOXIC_LEASE = `주택임대차계약서. 임대인과 임차인은 임대차계약을 체결한다. 보증금 3억원, 전세.
특약: 보증금은 다음 임차인이 들어온 후 반환한다. 원상복구는 일체 임차인이 부담한다.`;

async function callTool(app: ReturnType<typeof createSafeSignHttpApp>, name: string, args: Record<string, unknown>) {
  return request(app)
    .post('/mcp')
    .set('Accept', 'application/json, text/event-stream')
    .send({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } });
}

describe('SafeSign HTTP + MCP 서버', () => {
  it('배포 프로브용 health를 노출한다', async () => {
    const app = createSafeSignHttpApp();
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(res.body.service).toBe('safesign-mcp');
  });

  it('모든 도구가 annotations와 서비스명 설명을 갖는다 (PlayMCP 심사 요건)', async () => {
    const app = createSafeSignHttpApp();
    const res = await request(app)
      .post('/mcp')
      .set('Accept', 'application/json, text/event-stream')
      .send({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} });
    expect(res.status).toBe(200);
    const tools = res.body.result.tools as Array<{ name: string; description?: string; annotations?: Record<string, unknown> }>;
    expect(tools.length).toBe(5);
    for (const t of tools) {
      expect(t.annotations, `${t.name}: annotations 미정의`).toBeTruthy();
      expect(t.annotations?.readOnlyHint, `${t.name}: readOnlyHint`).toBe(true);
      expect(t.description ?? '', `${t.name}: 서비스명 누락`).toContain('싸인전에 · 계약 건강검진');
    }
  });

  it('analyze_contract가 텍스트를 분석하고 카드 URL을 돌려준다', async () => {
    const app = createSafeSignHttpApp();
    const res = await callTool(app, 'analyze_contract', { text: TOXIC_LEASE });
    expect(res.status).toBe(200);
    const text: string = res.body.result.content[0].text;
    expect(text).toContain('계약 안전도'); // 건강검진 헤드라인
    expect(text).toMatch(/등급 [A-F]/); // 등급
    expect(text).toMatch(/\/api\/card\//);
    expect(text).toContain('전문가'); // 면책/CTA 포함
    expect(text).toMatch(/↳ 제\d+조/); // 실제 조문 원문 인용 노출
    expect(text).toMatch(/분쟁 유형|분쟁에서 등장/); // 피해사례 매칭
    expect(text).toContain('권장 수정안'); // 수정안 제시
  });

  it('카드 URL이 실제 PNG를 반환한다', async () => {
    const app = createSafeSignHttpApp();
    const res = await callTool(app, 'analyze_contract', { text: TOXIC_LEASE });
    const text: string = res.body.result.content[0].text;
    const m = text.match(/\/api\/card\/([A-Za-z0-9]+)/);
    expect(m).toBeTruthy();
    const cardRes = await request(app).get(`/api/card/${m![1]}`);
    expect(cardRes.status).toBe(200);
    expect(isPng(cardRes.body)).toBe(true);
  });

  it('텍스트가 없으면 죽지 않고 안내한다(graceful degradation)', async () => {
    const app = createSafeSignHttpApp();
    const res = await callTool(app, 'analyze_contract', { image_url: 'https://example.com/c.jpg' });
    const text: string = res.body.result.content[0].text;
    expect(text).toContain('텍스트');
  });

  it('situation_guide가 상황 체크리스트를 돌려준다', async () => {
    const app = createSafeSignHttpApp();
    const res = await callTool(app, 'situation_guide', { query: '원룸 계약할 때 봐야 할 거' });
    expect(res.status).toBe(200);
    const text: string = res.body.result.content[0].text;
    expect(text).toContain('체크 가이드');
    expect(text).toContain('챙길 서류');
  });

  it('REST /api/guide가 가이드 JSON을 돌려준다', async () => {
    const res = await request(createSafeSignHttpApp()).post('/api/guide').send({ query: '교통사고' });
    expect(res.body.ok).toBe(true);
    expect(res.body.markdown).toContain('순서대로'); // 절차형 가이드
  });

  it('explain_for_family는 쉬운 말 요약을 돌려준다', async () => {
    const app = createSafeSignHttpApp();
    const res = await callTool(app, 'explain_for_family', {
      text: '주택임대차계약서. 전세 보증금 3억원. 특약: 보증금은 다음 임차인이 들어온 후 반환한다.'
    });
    expect(res.status).toBe(200);
    const text: string = res.body.result.content[0].text;
    expect(text).toContain('쉽게 말하면');
    expect(text).toContain('안전도');
    expect(text).not.toMatch(/제\d+조/); // 전문용어 없이
  });

  it('없는 카드 id는 404', async () => {
    const app = createSafeSignHttpApp();
    const res = await request(app).get('/api/card/nope');
    expect(res.status).toBe(404);
  });

  it('데모 페이지(/)를 서빙한다', async () => {
    const res = await request(createSafeSignHttpApp()).get('/');
    expect(res.status).toBe(200);
    expect(res.text).toContain('싸인전에');
  });

  it('REST /api/analyze가 JSON 결과를 돌려준다', async () => {
    const res = await request(createSafeSignHttpApp())
      .post('/api/analyze')
      .send({ text: TOXIC_LEASE });
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(res.body.markdown).toContain('안전도');
    expect(res.body.cardUrl).toMatch(/\/api\/card\//);
    expect(res.body.safety.grade).toMatch(/[A-F]/);
  });

  it('REST /api/explain가 쉬운 말 요약을 돌려준다', async () => {
    const res = await request(createSafeSignHttpApp())
      .post('/api/explain')
      .send({ text: TOXIC_LEASE });
    expect(res.body.ok).toBe(true);
    expect(res.body.markdown).toContain('쉽게 말하면');
  });

  it('실거래가 클라이언트가 붙으면 전세가율로 깡통전세 위험을 잡는다', async () => {
    const market = {
      // 매매 중앙값 4억 → 보증금 3.5억 = 전세가율 87.5% → red
      lookupMarketStats: async () => ({ medianSaleManwon: 40_000, saleSampleCount: 10, sampleCount: 0 })
    };
    const app = createSafeSignHttpApp({ market });
    const res = await callTool(app, 'analyze_contract', {
      text: '서울 강서구 화곡동 주택임대차계약. 전세 보증금 3억 5,000만원. 임대인과 임차인은 임대차계약을 체결한다.'
    });
    const text: string = res.body.result.content[0].text;
    expect(text).toContain('전세가율');
    expect(text).toContain('깡통전세');
    expect(text).toContain('매매 실거래'); // 매매가 기준 근거 노출
  });

  it('비전 추출기가 붙으면 사진(image_url)도 분석한다', async () => {
    const vision = async () =>
      '서울 강서구 화곡동 주택임대차계약서. 전세 보증금 3억원. 특약: 보증금은 다음 임차인이 들어온 후 반환한다.';
    const app = createSafeSignHttpApp({ vision });
    const res = await callTool(app, 'analyze_contract', { image_url: 'https://x/contract.jpg' });
    expect(res.status).toBe(200);
    const text: string = res.body.result.content[0].text;
    expect(text).toContain('사진에서 글자를 읽어'); // 비전 경로 표시
    expect(text).toMatch(/\/api\/card\//);
  });

  it('비전 미연동 상태에서 사진만 오면 안내로 폴백한다', async () => {
    const app = createSafeSignHttpApp();
    const res = await callTool(app, 'analyze_contract', { image_url: 'https://x/contract.jpg' });
    expect(res.status).toBe(200);
    const text: string = res.body.result.content[0].text;
    expect(text).toContain('텍스트');
  });

  it('시세 클라이언트가 없으면 시세 검증은 조용히 스킵된다', async () => {
    const app = createSafeSignHttpApp();
    const res = await callTool(app, 'analyze_contract', {
      text: '서울 강서구 화곡동 전세 보증금 3억 5,000만원 임대차계약.'
    });
    const text: string = res.body.result.content[0].text;
    expect(text).not.toContain('깡통전세');
    expect(res.status).toBe(200); // 죽지 않음
  });
});
