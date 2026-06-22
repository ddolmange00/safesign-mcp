import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { createMcpExpressApp } from '@modelcontextprotocol/sdk/server/express.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import * as z from 'zod/v4';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { analyzeContract } from '../domain/analyzeContract.js';
import { collectNegotiations } from '../domain/checklist.js';
import { explainTerm } from '../domain/glossary.js';
import { DISCLAIMER, CTA } from '../domain/disclaimer.js';
import type { AnalysisResult, ContractType } from '../domain/types.js';
import { runContractAnalysis } from '../services/analyzeService.js';
import { findGuides } from '../domain/situationGuides.js';
import { formatGuideResponse } from './formatGuide.js';
import type { MarketDataClient } from '../integrations/realEstate.js';
import type { LawArticleClient } from '../integrations/lawGo.js';
import type { VisionExtractor } from '../services/visionExtractor.js';
import type { PdfExtractor } from '../services/pdfExtractor.js';
import { plainSummary } from '../domain/plainLanguage.js';
import { formatAnalysisText } from './formatResult.js';
import { createReportCardSvg } from './cardImage.js';
import { svgToPng } from './rasterize.js';

export interface SafeSignHttpAppOptions {
  llmConfigured?: boolean;
  redisConfigured?: boolean;
  allowedHosts?: string[];
  publicBaseUrl?: string;
  /** 국토부 실거래가 등 외부 데이터 클라이언트. 미설정 시 시세 검증은 자동 스킵. */
  market?: MarketDataClient | undefined;
  /** 이미지(계약서 사진) → 텍스트 비전 추출기. 미설정 시 이미지 입력은 안내로 폴백. */
  vision?: VisionExtractor | undefined;
  /** PDF → 텍스트 추출기. */
  pdf?: PdfExtractor | undefined;
  /** 국가법령정보센터 조문 원문 조회. 미설정 시 큐레이션 원문만 사용. */
  lawArticles?: LawArticleClient | undefined;
}

const DOC_TYPES = ['lease', 'employment', 'terms', 'service', 'unknown'] as const;
const CARD_TTL_MS = 10 * 60 * 1000;
const MAX_INPUT_LEN = 100_000; // 입력 텍스트 상한(과도한 입력으로 인한 CPU 과부하 방지).

/** PlayMCP 노출 서비스명. 심사 요건상 각 도구 description에 포함한다. */
const SERVICE_NAME = '싸인전에 · 계약 건강검진';

/** 읽기 전용 도구 공통 annotation 기본값(심사 요건: 모든 도구에 annotations 정의). */
const READONLY_ANNOTATIONS = { readOnlyHint: true, destructiveHint: false, idempotentHint: true } as const;

interface CardEntry {
  result: AnalysisResult;
  expires: number;
  /** 렌더된 PNG 캐시 — 결정론적이라 재요청 시 재렌더 없이 재사용(이벤트 루프 블로킹 최소화). */
  png?: Buffer;
}

export function createSafeSignHttpApp(options: SafeSignHttpAppOptions = {}) {
  // 카드 렌더용 단기 캐시. 저장 내용은 룰 생성 텍스트 + 마스킹된 근거뿐(원문 PII 비저장).
  const cards = new Map<string, CardEntry>();
  let seq = 0;
  const putCard = (result: AnalysisResult): string => {
    const now = Date.now();
    // 메모리 누수 방지: 주기적으로 만료 엔트리 청소 + 상한.
    if (seq % 50 === 0) for (const [k, v] of cards) if (v.expires < now) cards.delete(k);
    while (cards.size > 2000) {
      const oldest = cards.keys().next().value;
      if (oldest === undefined) break;
      cards.delete(oldest);
    }
    const id = `${now.toString(36)}${(seq++).toString(36)}`;
    cards.set(id, { result, expires: now + CARD_TTL_MS });
    return id;
  };
  const cardUrl = (id: string): string => `${options.publicBaseUrl ?? ''}/api/card/${id}`;

  const app = createMcpExpressApp(
    options.allowedHosts && options.allowedHosts.length > 0
      ? { host: '0.0.0.0', allowedHosts: options.allowedHosts }
      : { host: '0.0.0.0' }
  );

  const serviceDeps = {
    market: options.market,
    vision: options.vision,
    pdf: options.pdf,
    lawArticles: options.lawArticles
  };

  // 데모 페이지(카카오톡 UI) — 컨테이너에 함께 배포되어 본선 투표 체험 엔진이 된다.
  app.get('/', (_req, res) => {
    const p = join(process.cwd(), 'public', 'demo.html');
    if (existsSync(p)) res.sendFile(p);
    else res.status(404).send('demo page not found');
  });

  // 브라우저 데모용 REST(MCP JSON-RPC 없이 호출). 내부적으로 동일 파이프라인 사용.
  const analyzeRest = async (
    req: Parameters<Parameters<typeof app.post>[1]>[0],
    res: Parameters<Parameters<typeof app.post>[1]>[1],
    mode: 'analyze' | 'explain'
  ) => {
    try {
      const body = (req.body ?? {}) as { text?: string; doc_type?: string };
      const text = typeof body.text === 'string' ? body.text.slice(0, MAX_INPUT_LEN) : undefined;
      const outcome = await runContractAnalysis(
        { ...(text ? { text } : {}), ...(body.doc_type ? { docType: body.doc_type } : {}) },
        serviceDeps
      );
      if (!outcome.result) {
        res.json({ ok: false, note: outcome.note });
        return;
      }
      if (mode === 'explain') {
        res.json({ ok: true, markdown: plainSummary(outcome.result) });
        return;
      }
      const id = putCard(outcome.result);
      res.json({
        ok: true,
        safety: outcome.result.safety,
        markdown: formatAnalysisText(outcome.result, cardUrl(id)),
        cardUrl: cardUrl(id)
      });
    } catch (error) {
      res.status(500).json({ ok: false, error: error instanceof Error ? error.message : 'error' });
    }
  };
  app.post('/api/analyze', (req, res) => analyzeRest(req, res, 'analyze'));
  app.post('/api/explain', (req, res) => analyzeRest(req, res, 'explain'));

  app.post('/api/guide', (req, res) => {
    try {
      const query = String((req.body as { query?: string } | undefined)?.query ?? '').slice(0, 2000);
      res.json({ ok: true, markdown: formatGuideResponse(query, findGuides(query)) });
    } catch {
      res.status(500).json({ ok: false, error: 'guide error' });
    }
  });

  const healthHandler = (
    _req: Parameters<Parameters<typeof app.get>[1]>[0],
    res: Parameters<Parameters<typeof app.get>[1]>[1]
  ) => {
    res.json({
      ok: true,
      service: 'safesign-mcp',
      version: '0.1.0',
      visionConfigured: Boolean(options.llmConfigured),
      marketDataConfigured: Boolean(options.market),
      lawApiConfigured: Boolean(options.lawArticles),
      persistenceConfigured: Boolean(options.redisConfigured)
    });
  };
  app.get('/health', healthHandler);
  app.get('/api/health', healthHandler);

  app.get('/api/card/:id', (req, res) => {
    const entry = cards.get(req.params.id);
    if (!entry || entry.expires < Date.now()) {
      res.status(404).json({ error: 'card not found or expired' });
      return;
    }
    try {
      // 결정론적 렌더 → 1회만 굽고 캐시(재요청 시 재렌더 없이 재사용, 이벤트 루프 블로킹↓).
      if (!entry.png) entry.png = svgToPng(createReportCardSvg(entry.result), 720);
      res.setHeader('Content-Type', 'image/png');
      res.setHeader('Cache-Control', 'public, max-age=600');
      res.status(200).send(entry.png);
    } catch {
      res.status(500).json({ error: 'card render failed' });
    }
  });

  const mcpPostHandler = async (
    req: Parameters<Parameters<typeof app.post>[1]>[0],
    res: Parameters<Parameters<typeof app.post>[1]>[1]
  ) => {
    const server = createSafeSignMcpServer(putCard, cardUrl, {
      market: options.market,
      vision: options.vision,
      pdf: options.pdf,
      lawArticles: options.lawArticles
    });
    try {
      const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
      await server.connect(transport);
      await transport.handleRequest(req, res, req.body);
      res.on('close', () => {
        transport.close();
        server.close();
      });
    } catch (error) {
      if (!res.headersSent) {
        res.status(500).json({
          jsonrpc: '2.0',
          error: { code: -32603, message: error instanceof Error ? error.message : 'Internal server error' },
          id: null
        });
      }
    }
  };
  app.post('/mcp', mcpPostHandler);
  app.post('/api/mcp', mcpPostHandler);

  const methodNotAllowed = (_req: unknown, res: Parameters<Parameters<typeof app.get>[1]>[1]) =>
    res.status(405).json({ jsonrpc: '2.0', error: { code: -32000, message: 'Method not allowed.' }, id: null });
  app.get('/mcp', methodNotAllowed);
  app.delete('/mcp', methodNotAllowed);

  return app;
}

export interface SafeSignMcpDeps {
  market?: MarketDataClient | undefined;
  vision?: VisionExtractor | undefined;
  pdf?: PdfExtractor | undefined;
  lawArticles?: LawArticleClient | undefined;
}

export function createSafeSignMcpServer(
  putCard: (r: AnalysisResult) => string,
  cardUrl: (id: string) => string,
  deps: SafeSignMcpDeps = {}
) {
  const server = new McpServer({ name: 'safesign', version: '0.1.0' });

  // 두 도구가 공유하는 입력 스키마(텍스트/사진/PDF).
  const CONTRACT_INPUT_SCHEMA = {
    text: z.string().optional().describe('계약서/약관 원문 텍스트(붙여넣기). 가장 확실한 입력.'),
    image_url: z.string().optional().describe('계약서 사진 이미지 URL. 비전으로 글자를 읽어 분석합니다.'),
    image_base64: z.string().optional().describe('계약서 사진 base64(순수 base64). 비전 분석.'),
    image_mime_type: z.string().optional().describe('image_base64의 MIME 타입(기본 image/jpeg).'),
    pdf_url: z.string().optional().describe('계약서 PDF URL. 디지털 PDF는 글자를 추출해 분석합니다.'),
    pdf_base64: z.string().optional().describe('계약서 PDF base64.'),
    doc_type: z.enum(DOC_TYPES).optional().describe('계약 유형 힌트: lease/employment/terms/service. 비우면 자동 분류.')
  };

  const sourceNoteOf = (source: string): string =>
    source === 'image'
      ? '\n\n_📷 보내주신 사진에서 글자를 읽어 분석했어요._'
      : source === 'pdf'
        ? '\n\n_📄 PDF에서 글자를 읽어 분석했어요._'
        : '';

  type ContractArgs = {
    text?: string;
    image_url?: string;
    image_base64?: string;
    image_mime_type?: string;
    pdf_url?: string;
    pdf_base64?: string;
    doc_type?: string;
  };

  // 입력(텍스트/PDF/사진) → 추출 → 룰 판정 → 외부 데이터·조문 보강. 두 도구가 공유. graceful.
  const resolveAnalysis = async (a: ContractArgs): Promise<{ result: AnalysisResult; source: string } | { note: string }> => {
    const outcome = await runContractAnalysis(
      {
        ...(a.text ? { text: a.text.slice(0, MAX_INPUT_LEN) } : {}),
        ...(a.image_url ? { imageUrl: a.image_url } : {}),
        ...(a.image_base64 ? { imageBase64: a.image_base64 } : {}),
        ...(a.image_mime_type ? { imageMimeType: a.image_mime_type } : {}),
        ...(a.pdf_url ? { pdfUrl: a.pdf_url } : {}),
        ...(a.pdf_base64 ? { pdfBase64: a.pdf_base64 } : {}),
        ...(a.doc_type ? { docType: a.doc_type } : {})
      },
      deps
    );
    if (!outcome.result) return { note: outcome.note ?? '점검할 계약서 텍스트·사진·PDF 중 하나를 보내주세요.' };
    return { result: outcome.result, source: outcome.source };
  };

  server.registerTool(
    'analyze_contract',
    {
      title: '싸인전에 — 계약서·약관 위험 점검',
      annotations: { title: `${SERVICE_NAME} — 계약서·약관 위험 점검`, ...READONLY_ANNOTATIONS, idempotentHint: false, openWorldHint: true },
      description: [
        `${SERVICE_NAME} — 계약서·약관을 사인하기 전에 독소조항과 빠진 보호장치를 점검해 신호등 카드로 돌려줍니다.`,
        '주택임대차(전·월세)·근로계약 등에서 임차인/근로자에게 불리할 수 있는 조항을 잡고, "있어야 하는데 없는" 보호장치(확정일자·전세보증보험 특약 등)도 역탐지하며, 임대차는 국토부 실거래가로 깡통전세 위험까지 대조합니다. 사인 전 체크리스트와 "이렇게 요구하세요" 협상 문구까지 제안합니다.',
        '입력: 계약서 텍스트(붙여넣기) / 사진(image_url·image_base64) / PDF(pdf_url·pdf_base64) 중 무엇이든 됩니다.',
        '※ 법률 자문이 아니라 참고용 1차 점검입니다.',
        '',
        '■ 출력 표시 규칙: 돌려주는 텍스트는 사용자에게 그대로 보여줄 최종 메시지입니다. 요약하지 말고 카드 이미지(![](…))를 포함해 원문 그대로 전달하세요.'
      ].join('\n'),
      inputSchema: CONTRACT_INPUT_SCHEMA
    },
    async (args) => {
      const r = await resolveAnalysis(args);
      if ('note' in r) return { content: [{ type: 'text' as const, text: `${r.note}\n\n${DISCLAIMER}\n${CTA}` }] };
      const id = putCard(r.result);
      return { content: [{ type: 'text' as const, text: formatAnalysisText(r.result, cardUrl(id)) + sourceNoteOf(r.source) }] };
    }
  );

  server.registerTool(
    'explain_for_family',
    {
      title: '부모님도 이해하는 쉬운 설명',
      annotations: { title: `${SERVICE_NAME} — 부모님도 이해하는 쉬운 설명`, ...READONLY_ANNOTATIONS, idempotentHint: false, openWorldHint: true },
      description: `${SERVICE_NAME} — 계약서를 어려운 법률용어 없이, 부모님·친구에게 설명하듯 아주 쉬운 말로 풀어줍니다. 안전도 점수와 "꼭 챙길 점"만 콕 집어줘요. 입력은 텍스트/사진/PDF 모두 가능. ※ 출력 텍스트를 요약하지 말고 그대로 전달하세요.`,
      inputSchema: CONTRACT_INPUT_SCHEMA
    },
    async (args) => {
      const r = await resolveAnalysis(args);
      if ('note' in r) return { content: [{ type: 'text' as const, text: `${r.note}\n\n${DISCLAIMER}` }] };
      return { content: [{ type: 'text' as const, text: plainSummary(r.result) + sourceNoteOf(r.source) }] };
    }
  );

  server.registerTool(
    'explain_term',
    {
      title: '계약 용어 쉬운 설명',
      annotations: { title: `${SERVICE_NAME} — 계약 용어 쉬운 설명`, ...READONLY_ANNOTATIONS, openWorldHint: false },
      description: `${SERVICE_NAME} — 확정일자·대항력·제소전화해·묵시적 갱신·포괄임금 같은 계약 용어를 평이하게 설명합니다.`,
      inputSchema: { term: z.string().describe('설명이 필요한 용어 또는 조항 키워드') }
    },
    async ({ term }) => {
      const entry = explainTerm(term);
      const body = entry
        ? `**${entry.term}**\n${entry.plain}${entry.caution ? `\n\n⚠️ ${entry.caution}` : ''}`
        : `“${term}”은(는) 아직 사전에 없어요. 핵심 의무·금액·기간·해지 조건 위주로 확인하시고, 애매하면 전문가에게 문의하세요.`;
      return { content: [{ type: 'text' as const, text: `${body}\n\n${DISCLAIMER}` }] };
    }
  );

  server.registerTool(
    'suggest_negotiation',
    {
      title: '협상·요구 문구 제안',
      annotations: { title: `${SERVICE_NAME} — 협상·요구 문구 제안`, ...READONLY_ANNOTATIONS, openWorldHint: false },
      description: `${SERVICE_NAME} — 계약서 텍스트에서 불리한 조항을 찾아 즉시 보낼 수 있는 정중한 요구·수정 문구를 만들어 줍니다.`,
      inputSchema: {
        text: z.string().describe('계약서/약관 원문 텍스트'),
        doc_type: z.enum(DOC_TYPES).optional().describe('계약 유형 힌트(선택)')
      }
    },
    async ({ text, doc_type }) => {
      const result = analyzeContract({ text, ...(doc_type ? { docTypeHint: doc_type as ContractType } : {}) });
      const negs = collectNegotiations(result.findings);
      const body =
        negs.length > 0
          ? ['🗣️ 이렇게 요구해보세요', ...negs.map((n) => `- ${n}`)].join('\n')
          : '특별히 협상이 필요한 불리 조항은 두드러지지 않았어요. 그래도 핵심 조건은 직접 확인하세요.';
      return { content: [{ type: 'text' as const, text: `${body}\n\n${DISCLAIMER}\n${CTA}` }] };
    }
  );

  server.registerTool(
    'situation_guide',
    {
      title: '상황별 체크 가이드 — "○○할 때 뭐 봐야 해?"',
      annotations: { title: `${SERVICE_NAME} — 상황별 체크 가이드`, ...READONLY_ANNOTATIONS, openWorldHint: false },
      description: [
        `${SERVICE_NAME} — 계약·사고·병원·보험 등 전문지식이 필요한 상황에서 "무엇을 확인하고, 어떤 서류를 챙기고, 상대에게 뭘 요구해야 하는지"를 체크리스트로 알려줍니다.`,
        '부동산(원룸·전세·오피스텔·이사)·근로(알바)·교통사고·병원/상해·보험 청구·중고거래·대출 등.',
        '예: "원룸 계약할 때 봐야 할 거", "전세 주의사항", "교통사고 났을 때", "병원 갈 때", "실손보험 청구".',
        '※ 일반 참고 체크리스트입니다. 출력 텍스트를 요약하지 말고 그대로 전달하세요.'
      ].join('\n'),
      inputSchema: {
        query: z.string().describe('상황/질문. 예: "원룸 계약", "전세 주의사항", "교통사고", "병원 갈 때", "보험 청구", "대출"')
      }
    },
    async ({ query }) => {
      return { content: [{ type: 'text' as const, text: formatGuideResponse(query, findGuides(query)) }] };
    }
  );

  return server;
}
