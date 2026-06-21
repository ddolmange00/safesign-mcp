// 분석결과 → MCP 도구가 사용자에게 그대로 보여줄 최종 텍스트(마크다운).
import type { AnalysisResult } from '../domain/types.js';
import { riskEmoji } from '../domain/riskScore.js';
import { collectNegotiations } from '../domain/checklist.js';

const TYPE_LABEL: Record<string, string> = {
  lease: '주택임대차계약서',
  employment: '근로계약서',
  terms: '약관/이용계약',
  service: '용역/도급계약',
  unknown: '계약서(유형 미상)'
};

function truncate(s: string, max: number): string {
  return s.length <= max ? s : `${s.slice(0, max - 1)}…`;
}

const GRADE_EMOJI: Record<string, string> = { A: '🟢', B: '🟢', C: '🟡', D: '🔴', F: '🔴' };

export function formatAnalysisText(result: AnalysisResult, cardUrl?: string): string {
  const lines: string[] = [];
  const s = result.safety;
  lines.push(
    `🩺 **계약 안전도 ${s.score}점 · 등급 ${s.grade} (${s.label})** ${GRADE_EMOJI[s.grade] ?? ''}`.trim()
  );
  lines.push(
    `${riskEmoji(result.overall)} ${TYPE_LABEL[result.contractType] ?? '계약서'} · 위험조항 ${result.findings.filter((f) => f.level === 'red').length}개 · 주의 ${result.findings.filter((f) => f.level === 'yellow').length}개`
  );
  if (cardUrl) lines.push('', `![계약 건강검진 카드](${cardUrl})`);

  if (result.findings.length === 0) {
    lines.push('', '눈에 띄는 독소·누락 조항은 발견되지 않았어요. 그래도 핵심 조건은 직접 확인하세요.');
  } else {
    lines.push('', `**발견된 위험 ${result.findings.length}건**`);
    for (const f of result.findings) {
      const mark = f.level === 'red' ? '🔴' : '🟡';
      const tag = f.kind === 'missing' ? '누락' : '독소';
      lines.push(`${mark} [${tag}] **${f.title}** — ${f.why}`);
      if (f.evidence) lines.push(`   · 근거 문구: “${f.evidence}”`);
      if (f.lawRefs.length > 0) {
        lines.push(`   · 관련: ${f.lawRefs.map((r) => `${r.law} ${r.article}`).join(', ')}`);
        for (const r of f.lawRefs) {
          if (r.text) lines.push(`     ↳ ${r.article}: ${truncate(r.text, 120)}`);
        }
      }
      if (f.caseMatch) {
        const cm = f.caseMatch;
        const freq = cm.frequency === 'high' ? '자주 등장하는 분쟁 유형' : '분쟁에서 등장하는 유형';
        lines.push(`   🚨 ${freq} — ${cm.caseType}`);
        lines.push(`      예상 피해: ${cm.predictedHarm.join(', ')}`);
        if (cm.recommendedFix) lines.push(`      ✅ 권장 수정안: “${cm.recommendedFix}”`);
      }
    }
  }

  lines.push('', '**✅ 사인 전 체크리스트**');
  for (const c of result.checklist) lines.push(`- ${c}`);

  const negs = collectNegotiations(result.findings);
  if (negs.length > 0) {
    lines.push('', '**🗣️ 이렇게 요구해보세요**');
    for (const n of negs) lines.push(`- ${n}`);
  }

  lines.push('', result.disclaimer, result.cta);
  return lines.join('\n');
}
