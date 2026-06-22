import { describe, expect, it } from 'vitest';
import { hasPII, maskPII } from './privacy.js';

describe('privacy · PII 마스킹', () => {
  it('주민등록번호 뒷자리를 가린다', () => {
    const masked = maskPII('임차인 901201-1234567');
    expect(masked).not.toContain('1234567');
    expect(masked).toContain('901201-*******');
  });

  it('휴대폰·이메일·계좌를 가린다', () => {
    const masked = maskPII('연락처 010-1234-5678, 이메일 hong@test.com, 계좌 110-123-456789');
    expect(masked).not.toContain('1234');
    expect(masked).not.toContain('hong@test.com');
    expect(masked).not.toContain('456789');
  });

  it('외국인·2000년대생 주민번호(성별코드 5~8)도 마스킹한다(P1 회귀)', () => {
    expect(maskPII('050101-7234567')).not.toContain('7234567');
    expect(maskPII('900101-5234567')).not.toContain('5234567');
  });

  it('구분자 없는 계좌번호(11~14자리)도 마스킹한다(회귀)', () => {
    const masked = maskPII('신한 110123456789 입금');
    expect(masked).not.toContain('110123456789');
  });

  it('마스킹 후엔 PII가 남지 않는다', () => {
    const masked = maskPII('901201-1234567 / 010-1234-5678 / hong@test.com');
    expect(hasPII(masked)).toBe(false);
  });

  it('원문은 변형하지 않는다(불변)', () => {
    const original = '010-1234-5678';
    maskPII(original);
    expect(original).toBe('010-1234-5678');
  });
});
