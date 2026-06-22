import { describe, expect, it } from 'vitest';
import { computeSafety, gradeColor } from './safetyGrade.js';
import type { Finding } from './types.js';

const f = (level: 'red' | 'yellow'): Finding => ({ id: 'x', kind: 'toxic', level, title: '', why: '', lawRefs: [], checkItem: '' });

describe('safetyGrade · 건강검진 점수', () => {
  it('위험 없으면 100점 A등급', () => {
    const s = computeSafety([]);
    expect(s.score).toBe(100);
    expect(s.grade).toBe('A');
  });

  it('red/yellow가 점수를 깎는다', () => {
    expect(computeSafety([f('red')]).score).toBe(78);
    expect(computeSafety([f('red'), f('yellow'), f('yellow')]).score).toBe(64);
  });

  it('위험 누적 시 등급이 떨어진다', () => {
    expect(computeSafety([f('red'), f('red'), f('red')]).grade).toBe('F');
    expect(computeSafety([f('red'), f('yellow'), f('yellow')]).grade).toBe('C');
  });

  it('red가 1건이라도 있으면 "안전/대체로 안전"으로 보지 않는다(회귀)', () => {
    const s = computeSafety([f('red')]); // 점수 78이지만 위험조항 존재 → 최소 C
    expect(s.grade).toBe('C');
    expect(s.label).toBe('주의 필요');
  });

  it('등급 색 매핑', () => {
    expect(gradeColor('A')).toBe('green');
    expect(gradeColor('C')).toBe('yellow');
    expect(gradeColor('F')).toBe('red');
  });
});
