// PII 마스킹. 계약서는 가장 민감한 개인정보 덩어리다.
// 도메인에 넘기기 전·로그·카드·LLM 전송·근거 인용 전에 이 함수를 통과시킨다.
// 기본 원칙: 원문 PII는 영속 저장하지 않는다(server 레벨에서 보장).

const PATTERNS: Array<{ re: RegExp; replace: (m: string) => string }> = [
  // 주민등록번호 (뒷자리 마스킹). 성별코드 1~8(내국인·외국인, 1900/2000년대대) 포함.
  { re: /\b(\d{6})[-\s]?([1-8]\d{6})\b/g, replace: (_m) => `${_m.slice(0, 6)}-*******` },
  // 신용카드 16자리
  { re: /\b(?:\d{4}[-\s]?){3}\d{4}\b/g, replace: () => '****-****-****-****' },
  // 휴대폰/전화
  { re: /\b01[016789][-\s]?\d{3,4}[-\s]?\d{4}\b/g, replace: () => '010-****-****' },
  { re: /\b0\d{1,2}[-\s]?\d{3,4}[-\s]?\d{4}\b/g, replace: () => '0**-***-****' },
  // 계좌번호류(하이픈 포함 10자리 이상 숫자열)
  { re: /\b\d{2,6}[-\s]\d{2,6}[-\s]\d{2,8}\b/g, replace: () => '***-****-******' },
  // 계좌번호류(구분자 없는 11~14자리 숫자열) — RRN/카드/전화/하이픈계좌 패턴 뒤에 둬 그쪽이 먼저 매칭.
  { re: /\b\d{11,14}\b/g, replace: (m) => '*'.repeat(m.length) },
  // 이메일
  { re: /\b[\w.+-]+@[\w-]+\.[\w.-]+\b/g, replace: () => '***@***' }
];

/** 텍스트의 PII를 마스킹해 반환. 원문은 변형하지 않는다(불변). */
export function maskPII(text: string): string {
  let out = text;
  for (const { re, replace } of PATTERNS) {
    out = out.replace(re, (m) => replace(m));
  }
  return out;
}

/** PII가 남아있는지 빠르게 검사(테스트/감사용). */
export function hasPII(text: string): boolean {
  return PATTERNS.some(({ re }) => {
    re.lastIndex = 0;
    return re.test(text);
  });
}
