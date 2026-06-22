// 계약 용어 사전(explain_term용). 평이한 설명 + 주의. 결정론적·순수.
// 설명은 1차 출처 기반 큐레이션. 법률 자문이 아닌 참고용.
export interface TermEntry {
  term: string;
  aliases?: string[];
  plain: string;
  caution?: string;
}

export const GLOSSARY: TermEntry[] = [
  {
    term: '확정일자',
    plain: '계약서에 법적으로 "이 날짜에 존재했다"는 도장을 받는 것. 전입신고와 함께 갖추면 보증금을 다른 채권자보다 먼저 돌려받을 권리(우선변제권)가 생겨요.',
    caution: '입주·전입신고 당일에 함께 받아두는 게 안전해요.'
  },
  {
    term: '대항력',
    plain: '집이 다른 사람에게 넘어가도 임차인이 계속 살 권리를 주장할 수 있는 힘. 주택 인도(이사) + 전입신고를 하면 다음 날 0시부터 생겨요.',
    caution: '전입신고를 미루면 대항력 발생도 미뤄져요.'
  },
  {
    term: '제소전화해',
    aliases: ['제소전 화해'],
    plain: '분쟁이 생기면 재판 없이 바로 강제집행(예: 명도)을 할 수 있도록 미리 법원에서 합의해두는 절차.',
    caution: '임차인에게 매우 불리할 수 있어 신중히 검토하세요.'
  },
  {
    term: '묵시적 갱신',
    aliases: ['묵시적갱신'],
    plain: '계약 만료 전 일정 기간 내에 양쪽 모두 별말이 없으면 같은 조건으로 계약이 자동 연장되는 것.',
    caution: '갱신 거절·조건 변경은 정해진 기간 안에 통지해야 해요.'
  },
  {
    term: '포괄임금제',
    aliases: ['포괄임금'],
    plain: '연장·야간·휴일근로 수당을 미리 급여에 포함해 정액으로 지급하는 방식.',
    caution: '실제 근로시간 대비 수당이 부족하지 않은지 확인이 필요해요.'
  }
];

export function explainTerm(query: string): TermEntry | undefined {
  const q = query.replace(/\s+/g, '');
  if (q.length < 2) return undefined;
  // 용어/별칭을 질의의 부분일치로 찾는다("포괄임금이 뭐야" → 별칭 "포괄임금" 매칭).
  return GLOSSARY.find((e) => {
    const term = e.term.replace(/\s+/g, '');
    if (term === q || q.includes(term)) return true;
    return (e.aliases ?? []).some((a) => {
      const aa = a.replace(/\s+/g, '');
      return aa.length >= 2 && (aa === q || q.includes(aa));
    });
  });
}
