import { describe, expect, it } from 'vitest';
import { extractWage } from './employmentFacts.js';

describe('employmentFacts · 임금 추출', () => {
  it('시급을 원 단위로 추출', () => {
    expect(extractWage('시급 9,500원').hourly).toBe(9500);
    expect(extractWage('시간급 10000원').hourly).toBe(10000);
  });

  it('월급을 원 단위로 추출(만원·숫자 표기)', () => {
    expect(extractWage('월급 200만원').monthly).toBe(2_000_000);
    expect(extractWage('월 급여 2,000,000원').monthly).toBe(2_000_000);
    expect(extractWage('기본급 1,914,440원').monthly).toBe(1_914_440);
  });

  it('임금 표기가 없으면 비움', () => {
    const w = extractWage('근로계약서 사용자와 근로자');
    expect(w.hourly).toBeUndefined();
    expect(w.monthly).toBeUndefined();
  });
});
