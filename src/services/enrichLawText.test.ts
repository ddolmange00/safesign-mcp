import { describe, expect, it } from 'vitest';
import { enrichLawText } from './enrichLawText.js';
import type { AnalysisResult } from '../domain/types.js';

function resultWith(refText: string | undefined): AnalysisResult {
  return {
    contractType: 'lease',
    overall: 'red',
    score: 30,
    safety: { score: 70, grade: 'C', label: '주의 필요' },
    findings: [
      {
        id: 'x',
        kind: 'toxic',
        level: 'red',
        title: 't',
        why: 'w',
        lawRefs: [{ law: '근로기준법', article: '제50조(근로시간)', ...(refText ? { text: refText } : {}) }],
        checkItem: 'c'
      }
    ],
    checklist: ['c'],
    disclaimer: 'd',
    cta: 'q'
  };
}

describe('enrichLawText · 조문 원문 보강', () => {
  it('원문이 없는 ref를 API로 채운다', async () => {
    const out = await enrichLawText(resultWith(undefined), {
      lawArticles: { fetchArticleText: async () => '제50조 근로시간은 휴게시간을 제외하고 1주 40시간을...' }
    });
    expect(out.findings[0]!.lawRefs[0]!.text).toContain('40시간');
  });

  it('이미 원문이 있으면 덮어쓰지 않는다', async () => {
    const out = await enrichLawText(resultWith('기존 원문'), {
      lawArticles: { fetchArticleText: async () => 'API 원문' }
    });
    expect(out.findings[0]!.lawRefs[0]!.text).toBe('기존 원문');
  });

  it('클라이언트가 없으면 원본 그대로', async () => {
    const input = resultWith(undefined);
    expect(await enrichLawText(input, {})).toBe(input);
  });
});
