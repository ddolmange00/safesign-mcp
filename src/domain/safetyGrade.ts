// 계약 "건강검진" 안전도 점수·등급(결정론적). 위험 점수를 양(+)의 안전도로 뒤집어 공유성을 높인다.
// "내 전세계약 62점 ㄷㄷ"처럼 점수가 퍼지게 만드는 게 목적.
import type { Finding, SafetyGrade, SafetyScore } from './types.js';

const RED_PENALTY = 22;
const YELLOW_PENALTY = 7;

const GRADE_LABEL: Record<SafetyGrade, string> = {
  A: '안전',
  B: '대체로 안전',
  C: '주의 필요',
  D: '위험',
  F: '매우 위험'
};

function gradeOf(score: number): SafetyGrade {
  if (score >= 90) return 'A';
  if (score >= 75) return 'B';
  if (score >= 55) return 'C';
  if (score >= 35) return 'D';
  return 'F';
}

/** finding 목록으로부터 안전도 점수를 직접 산정(위험 점수와 별개의 "건강검진" 척도). */
export function computeSafety(findings: Finding[]): SafetyScore {
  const red = findings.filter((f) => f.level === 'red').length;
  const yellow = findings.filter((f) => f.level === 'yellow').length;
  const score = Math.max(0, 100 - red * RED_PENALTY - yellow * YELLOW_PENALTY);
  let grade = gradeOf(score);
  // 위험(red) 조항이 하나라도 있으면 "안전/대체로 안전"으로 보이지 않게 최소 '주의 필요'(C)로 내린다.
  if (red >= 1 && (grade === 'A' || grade === 'B')) grade = 'C';
  return { score, grade, label: GRADE_LABEL[grade] };
}

export function gradeColor(grade: SafetyGrade): 'green' | 'yellow' | 'red' {
  return grade === 'A' || grade === 'B' ? 'green' : grade === 'C' ? 'yellow' : 'red';
}
