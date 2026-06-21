// 도메인 공용 타입. 여기엔 I/O가 없다 — 순수 데이터/판정 타입만.

export type RiskLevel = 'red' | 'yellow' | 'green';

export type ContractType = 'lease' | 'employment' | 'terms' | 'service' | 'unknown';

export type SafetyGrade = 'A' | 'B' | 'C' | 'D' | 'F';

/** 계약 "건강검진" 점수 — 높을수록 안전(0~100) + 등급 + 한 줄 라벨. 공유의 핵심. */
export interface SafetyScore {
  score: number;
  grade: SafetyGrade;
  label: string;
}

/** 분쟁 다발 유형 매칭(큐레이션 패턴 기반). 통계가 아닌 "자주 등장하는 유형"이라는 순서형 표시. */
export interface CaseMatch {
  /** 분쟁에서의 등장 빈도(순서형 라벨 — 통계 수치 아님) */
  frequency: 'high' | 'medium';
  caseType: string;
  predictedHarm: string[];
  recommendedFix?: string;
}

export interface LawRef {
  /** 법령명. 예: '주택임대차보호법' */
  law: string;
  /** 조문. 예: '제3조의2(보증금의 회수)' */
  article: string;
  note?: string;
  /** 조문 원문(요지). 큐레이션 또는 국가법령정보센터 API로 채운다. */
  text?: string;
}

/** 한 건의 위험 발견. green(문제없음)은 finding으로 만들지 않는다. */
export interface Finding {
  id: string;
  /** 독소/불리 조항(toxic) vs 있어야 하는데 없는 보호장치(missing 역탐지) */
  kind: 'toxic' | 'missing';
  level: 'red' | 'yellow';
  title: string;
  /** 왜 사용자에게 불리한가(비단정 표현) */
  why: string;
  /** 원문 인용 근거(있을 때만, PII 마스킹 후). 근거 없는 LLM 주장은 여기에 못 들어온다. */
  evidence?: string;
  lawRefs: LawRef[];
  /** 사인 전 확인 포인트 */
  checkItem: string;
  /** 즉시 쓸 수 있는 요구·협상 문구 */
  negotiation?: string;
  /** 분쟁 다발 유형 일치·예상 피해·권장 수정안 */
  caseMatch?: CaseMatch;
}

export interface AnalysisInput {
  /** 추출/입력된 계약 원문 텍스트 */
  text: string;
  docTypeHint?: ContractType;
}

export interface AnalysisResult {
  contractType: ContractType;
  /** 종합 신호등 */
  overall: RiskLevel;
  /** 위험 점수 0~100 (높을수록 위험) */
  score: number;
  /** 계약 안전도 점수·등급(건강검진) — 화면 헤드라인 */
  safety: SafetyScore;
  findings: Finding[];
  /** 사인 전 체크리스트 */
  checklist: string[];
  disclaimer: string;
  cta: string;
}
