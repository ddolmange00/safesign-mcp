// 상황 가이드 → 사용자에게 보여줄 최종 텍스트.
// 가독성 우선: 마크다운 굵게(**)에 의존하지 않고 이모지 헤더 + "•" 불릿 + 구분선으로
// 마크다운 미지원 클라이언트(카카오톡 등)에서도 깔끔하게 읽히도록 한다.
import { GUIDES, GUIDE_DISCLAIMER, categoryLabel, type GuideCategory, type SituationGuide } from '../domain/situationGuides.js';

const DIVIDER = '──────────────';

function categoriesOverview(): string[] {
  const byCat = new Map<GuideCategory, string[]>();
  for (const g of GUIDES) {
    const arr = byCat.get(g.category) ?? [];
    arr.push(g.title);
    byCat.set(g.category, arr);
  }
  const out: string[] = [];
  for (const [cat, titles] of byCat) out.push(`• [${categoryLabel(cat)}] ${titles.join(' / ')}`);
  return out;
}

export function formatGuideResponse(query: string, matches: SituationGuide[]): string {
  if (matches.length === 0) {
    return [
      `🔎 "${query}"에 딱 맞는 가이드를 아직 못 찾았어요.`,
      '이런 상황들을 도와드려요 👇',
      '',
      ...categoriesOverview(),
      '',
      '💬 예: "원룸 계약할 때 봐야 할 거", "교통사고 났을 때", "실손보험 청구"',
      '',
      DIVIDER,
      GUIDE_DISCLAIMER
    ].join('\n');
  }

  const g = matches[0]!;
  const lines: string[] = [];
  lines.push(`📋 ${g.title} — 체크 가이드`);
  lines.push(g.summary);

  if (g.steps && g.steps.length > 0) {
    lines.push('', '⏱️ 순서대로');
    g.steps.forEach((s, i) => lines.push(`  ${i + 1}. ${s}`));
  }

  lines.push('', '✅ 꼭 봐야 할 것');
  for (const c of g.checkPoints) lines.push(`  • ${c}`);

  lines.push('', '📄 챙길 서류');
  for (const d of g.documents) lines.push(`  • ${d}`);

  lines.push('', '🗣️ 이렇게 물어보세요');
  for (const a of g.askParties) lines.push(`  • ${a}`);

  lines.push('', '⚠️ 흔한 함정');
  for (const p of g.pitfalls) lines.push(`  • ${p}`);

  if (g.relatedTool) lines.push('', `🔗 ${g.relatedTool}`);
  lines.push('', `🏛️ 도움받을 곳 — ${g.expertCta}`);

  if (matches.length > 1) {
    lines.push('', `🔎 관련 상황: ${matches.slice(1, 4).map((m) => m.title).join(' / ')}`);
  }
  lines.push('', DIVIDER, GUIDE_DISCLAIMER);
  return lines.join('\n');
}
