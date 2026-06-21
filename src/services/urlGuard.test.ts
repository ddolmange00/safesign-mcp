import { describe, expect, it } from 'vitest';
import { isFetchableUrl } from './urlGuard.js';

describe('urlGuard · SSRF 방어', () => {
  it('사설/루프백/메타데이터/링크로컬 IP를 차단한다', async () => {
    expect(await isFetchableUrl('http://127.0.0.1/x')).toBe(false);
    expect(await isFetchableUrl('http://169.254.169.254/latest/meta-data')).toBe(false);
    expect(await isFetchableUrl('http://10.0.0.5/x')).toBe(false);
    expect(await isFetchableUrl('http://192.168.0.1/x')).toBe(false);
    expect(await isFetchableUrl('http://172.16.5.5/x')).toBe(false);
    expect(await isFetchableUrl('http://[::1]/x')).toBe(false);
  });

  it('localhost·내부 도메인·비 http(s) 스킴을 차단한다', async () => {
    expect(await isFetchableUrl('http://localhost:6379')).toBe(false);
    expect(await isFetchableUrl('http://redis.internal/x')).toBe(false);
    expect(await isFetchableUrl('file:///etc/passwd')).toBe(false);
    expect(await isFetchableUrl('ftp://example.com/x')).toBe(false);
    expect(await isFetchableUrl('not a url')).toBe(false);
  });

  it('공인 IP 리터럴은 허용한다', async () => {
    expect(await isFetchableUrl('https://8.8.8.8/x')).toBe(true);
  });
});
