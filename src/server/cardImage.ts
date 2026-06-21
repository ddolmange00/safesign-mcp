// 계약 건강검진 카드(SVG). 헤드라인 = 안전도 점수 + 등급(A~F). 3초에 결론, 카톡 공유 최적.
// 색 + 등급문자 + 라벨 병행(접근성). "내 전세계약 62점 ㄷㄷ"이 퍼지게.
import type { AnalysisResult, RiskLevel } from '../domain/types.js';
import { gradeColor } from '../domain/safetyGrade.js';

const W = 720;
const PALETTE: Record<RiskLevel, string> = { red: '#E5484D', yellow: '#F5A623', green: '#30A46C' };
const TYPE_LABEL: Record<string, string> = {
  lease: '주택임대차계약서',
  employment: '근로계약서',
  terms: '약관/이용계약',
  service: '용역/도급계약',
  unknown: '계약서'
};

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function truncate(text: string, max: number): string {
  return text.length <= max ? text : `${text.slice(0, max - 1)}…`;
}

function wrap(text: string, maxChars: number, maxLines: number): string[] {
  const lines: string[] = [];
  let rest = text.trim();
  while (rest.length > 0 && lines.length < maxLines) {
    if (rest.length <= maxChars) {
      lines.push(rest);
      break;
    }
    lines.push(rest.slice(0, maxChars));
    rest = rest.slice(maxChars);
  }
  if (rest.length > 0 && lines.length === maxLines) {
    lines[maxLines - 1] = `${lines[maxLines - 1]!.slice(0, maxChars - 1)}…`;
  }
  return lines;
}

export function createReportCardSvg(result: AnalysisResult): string {
  const band = PALETTE[gradeColor(result.safety.grade)];
  const top = result.findings.slice(0, 3);
  const redCount = result.findings.filter((f) => f.level === 'red').length;
  const yellowCount = result.findings.filter((f) => f.level === 'yellow').length;

  const bandH = 156;
  const rows: string[] = [];

  rows.push(
    `<text x="40" y="${bandH + 34}" font-size="20" font-weight="700" fill="#111">발견 ${result.findings.length}건 · 위험 ${redCount} · 주의 ${yellowCount} · 누락 ${result.findings.filter((f) => f.kind === 'missing').length}</text>`
  );
  let y = bandH + 74;
  for (const f of top) {
    const dot = f.level === 'red' ? '#E5484D' : '#F5A623';
    const tag = f.kind === 'missing' ? '[누락]' : '[독소]';
    rows.push(`<circle cx="48" cy="${y - 6}" r="7" fill="${dot}"/>`);
    rows.push(`<text x="66" y="${y}" font-size="19" font-weight="700" fill="#111">${esc(truncate(tag + ' ' + f.title, 28))}</text>`);
    y += 25;
    for (const ln of wrap(f.why, 32, 2)) {
      rows.push(`<text x="66" y="${y}" font-size="15" fill="#444">${esc(ln)}</text>`);
      y += 21;
    }
    if (f.caseMatch) {
      const freq = f.caseMatch.frequency === 'high' ? '자주 등장하는 분쟁' : '분쟁 등장 유형';
      rows.push(
        `<text x="66" y="${y}" font-size="14" font-weight="700" fill="#E5484D">🚨 ${freq} · ${esc(f.caseMatch.caseType)}</text>`
      );
      y += 22;
    } else if (f.lawRefs.length > 0) {
      rows.push(
        `<text x="66" y="${y}" font-size="13" fill="#888">근거 ${esc(f.lawRefs.map((r) => r.law + ' ' + r.article).join(', '))}</text>`
      );
      y += 22;
    }
    y += 8;
  }

  rows.push(`<text x="40" y="${y + 6}" font-size="17" font-weight="700" fill="#111">✅ 사인 전 체크</text>`);
  y += 30;
  for (const c of result.checklist.slice(0, 2)) {
    for (const ln of wrap('· ' + c, 36, 2)) {
      rows.push(`<text x="48" y="${y}" font-size="15" fill="#333">${esc(ln)}</text>`);
      y += 21;
    }
  }
  y += 18;
  const footerY = y;
  const H = footerY + 70;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="NanumGothic">
  <rect width="${W}" height="${H}" fill="#FFFFFF"/>
  <rect width="${W}" height="${bandH}" fill="${band}"/>
  <text x="40" y="44" font-size="19" fill="#FFFFFF" opacity="0.95">싸인전에 · 사인하기 전에, 30초 건강검진</text>
  <text x="40" y="104" font-size="44" font-weight="700" fill="#FFFFFF">안전도 ${result.safety.score}점</text>
  <text x="40" y="138" font-size="16" fill="#FFFFFF" opacity="0.95">${esc(TYPE_LABEL[result.contractType] ?? '계약서')}</text>
  <text x="${W - 40}" y="74" text-anchor="end" font-size="18" fill="#FFFFFF" opacity="0.95">등급</text>
  <text x="${W - 40}" y="126" text-anchor="end" font-size="64" font-weight="700" fill="#FFFFFF">${result.safety.grade}</text>
  <text x="${W - 40}" y="148" text-anchor="end" font-size="15" fill="#FFFFFF" opacity="0.95">${esc(result.safety.label)}</text>
  ${rows.join('\n  ')}
  <line x1="40" y1="${footerY}" x2="${W - 40}" y2="${footerY}" stroke="#EEE" stroke-width="1"/>
  <text x="40" y="${footerY + 28}" font-size="12.5" fill="#999">${esc(result.disclaimer)}</text>
  <text x="40" y="${footerY + 50}" font-size="12.5" fill="#666">${esc(result.cta)}</text>
</svg>`;
}
