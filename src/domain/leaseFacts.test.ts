import { describe, expect, it } from 'vitest';
import { extractLeaseFacts, parseKoreanMoney } from './leaseFacts.js';

describe('leaseFacts · 보증금/지역 추출', () => {
  it('억·만·원 표기를 원 단위로 환산한다', () => {
    expect(parseKoreanMoney('3억원')).toBe(300_000_000);
    expect(parseKoreanMoney('3억 5,000만원')).toBe(350_000_000);
    expect(parseKoreanMoney('5000만원')).toBe(50_000_000);
    expect(parseKoreanMoney('300,000,000원')).toBe(300_000_000);
  });

  it('소수점 억·천만 표기도 정확히 환산한다(P0 회귀)', () => {
    expect(parseKoreanMoney('3.5억')).toBe(350_000_000);
    expect(parseKoreanMoney('2.7억')).toBe(270_000_000);
    expect(parseKoreanMoney('5천만원')).toBe(50_000_000);
    expect(parseKoreanMoney('3억 5천만원')).toBe(350_000_000);
  });

  it('보증금이 "없음"이면 뒤따르는 월세를 흡수하지 않는다(P1 회귀)', () => {
    const f = extractLeaseFacts('보증금 없음, 월세 50만원');
    expect(f.deposit).toBeUndefined();
    expect(f.rent).toBe(500_000);
  });

  it('보증금·전세여부·자치구→법정동코드를 뽑는다', () => {
    const f = extractLeaseFacts('서울 강서구 화곡동 주택임대차계약. 전세 보증금 3억원.');
    expect(f.deposit).toBe(300_000_000);
    expect(f.isJeonse).toBe(true);
    expect(f.gu).toBe('강서구');
    expect(f.lawdCd).toBe('11500');
  });

  it('월세가 있으면 전세로 보지 않는다', () => {
    const f = extractLeaseFacts('보증금 1,000만원 월세 60만원');
    expect(f.deposit).toBe(10_000_000);
    expect(f.rent).toBe(600_000);
    expect(f.isJeonse).toBe(false);
  });

  it('전국 시군구를 법정동코드로 해석한다(부산·경기)', () => {
    expect(extractLeaseFacts('부산광역시 해운대구 우동 전세 보증금 3억').lawdCd).toBe('26350');
    expect(extractLeaseFacts('경기도 성남시 분당구 전세 보증금 5억').lawdCd).toBe('41135');
    expect(extractLeaseFacts('제주특별자치도 제주시 전세 보증금 2억').lawdCd).toBe('50110');
  });

  it('동명 시군구는 시도로 구분한다(서울 강서구 vs 부산 강서구)', () => {
    expect(extractLeaseFacts('서울 강서구 전세 보증금 3억').lawdCd).toBe('11500');
    expect(extractLeaseFacts('부산 강서구 전세 보증금 3억').lawdCd).toBe('26440');
  });
});
