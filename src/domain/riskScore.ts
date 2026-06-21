// 신호등 위험도 산정(결정론적).
import type { Finding, RiskLevel } from './types.js';

export interface RiskSummary {
  score: number; // 0~100, 높을수록 위험
  overall: RiskLevel;
  redCount: number;
  yellowCount: number;
}

export function scoreFindings(findings: Finding[]): RiskSummary {
  const redCount = findings.filter((f) => f.level === 'red').length;
  const yellowCount = findings.filter((f) => f.level === 'yellow').length;
  const score = Math.min(100, redCount * 30 + yellowCount * 12);
  // red 하나라도 있거나 누적 위험이 높으면 종합 빨강. 노랑만 있으면 노랑. 없으면 초록.
  const overall: RiskLevel = redCount > 0 || score >= 50 ? 'red' : yellowCount > 0 ? 'yellow' : 'green';
  return { score, overall, redCount, yellowCount };
}

export function riskEmoji(level: RiskLevel): string {
  return level === 'red' ? '🔴' : level === 'yellow' ? '🟡' : '🟢';
}
