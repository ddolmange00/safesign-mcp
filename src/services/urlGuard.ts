// SSRF 방어: 사용자 제공 URL(pdf_url/image_url)을 서버가 fetch하기 전 검증.
// 사설/루프백/링크로컬/메타데이터 대역으로 해석되는 호스트를 차단한다.
// DNS 해석 실패 시엔 통과시킨다(어차피 fetch가 실패하며, 차단 대상은 "사설로 해석되는" 호스트).
import { lookup } from 'node:dns/promises';

function isPrivateV4(ip: string): boolean {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return true;
  const [a, b] = parts as [number, number, number, number];
  if (a === 10 || a === 127 || a === 0) return true;
  if (a === 169 && b === 254) return true; // link-local / 클라우드 메타데이터
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
  return false;
}

function isPrivateV6(ip: string): boolean {
  const x = ip.toLowerCase().replace(/^\[|\]$/g, '');
  if (x === '::1' || x === '::') return true;
  if (x.startsWith('fe80') || x.startsWith('fc') || x.startsWith('fd')) return true;
  const mapped = x.match(/::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (mapped && mapped[1]) return isPrivateV4(mapped[1]);
  return false;
}

/** http(s)이고 사설/루프백 대역으로 해석되지 않으면 true. 차단 대상이면 false. */
export async function isFetchableUrl(raw: string): Promise<boolean> {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return false;
  }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') return false;

  const host = u.hostname;
  if (!host || host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) return false;

  if (/^\d+\.\d+\.\d+\.\d+$/.test(host)) return !isPrivateV4(host);
  if (host.includes(':')) return !isPrivateV6(host);

  try {
    const addrs = await lookup(host, { all: true });
    if (addrs.length === 0) return true; // 해석 결과 없음 → fetch가 자연 실패
    return !addrs.some((a) => (a.family === 4 ? isPrivateV4(a.address) : isPrivateV6(a.address)));
  } catch {
    return true; // 해석 불가 → 통과(차단 대상은 "사설로 해석되는" 경우)
  }
}
