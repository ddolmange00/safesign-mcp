// SSRF 방어: 사용자 제공 URL(pdf_url/image_url)을 서버가 fetch하기 전 검증.
// 사설/루프백/링크로컬/메타데이터 대역으로 해석되는 호스트를 차단한다.
// DNS 해석 실패/빈 결과는 fail-closed(차단)로 처리한다 — SSRF 가드는 보수적이어야 안전하다.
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
    if (addrs.length === 0) return false; // 해석 결과 없음 → fail-closed
    return !addrs.some((a) => (a.family === 4 ? isPrivateV4(a.address) : isPrivateV6(a.address)));
  } catch {
    return false; // 해석 불가 → fail-closed(차단)
  }
}

/**
 * 사용자 URL을 안전하게 바이트로 가져온다. SSRF 검증 + 타임아웃 + 리다이렉트 비추적 + 스트리밍 크기 상한.
 * 리다이렉트는 따라가지 않는다(리다이렉트를 통한 사설망 우회 차단). 실패·초과 시 undefined(graceful).
 */
export async function safeFetchBytes(
  url: string,
  opts: { maxBytes: number; timeoutMs?: number; fetcher?: typeof fetch }
): Promise<Uint8Array | undefined> {
  if (!(await isFetchableUrl(url))) return undefined;
  const fetcher = opts.fetcher ?? fetch;
  try {
    const res = await fetcher(url, { redirect: 'manual', signal: AbortSignal.timeout(opts.timeoutMs ?? 8000) });
    if (res.status >= 300 && res.status < 400) return undefined; // 리다이렉트 비추적
    if (!res.ok) return undefined;
    const declared = Number(res.headers.get('content-length'));
    if (Number.isFinite(declared) && declared > opts.maxBytes) return undefined;
    const body = res.body;
    if (!body) {
      const ab = await res.arrayBuffer();
      return ab.byteLength > 0 && ab.byteLength <= opts.maxBytes ? new Uint8Array(ab) : undefined;
    }
    const reader = body.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      total += value.byteLength;
      if (total > opts.maxBytes) {
        await reader.cancel();
        return undefined;
      }
      chunks.push(value);
    }
    if (total === 0) return undefined;
    const out = new Uint8Array(total);
    let off = 0;
    for (const c of chunks) {
      out.set(c, off);
      off += c.byteLength;
    }
    return out;
  } catch {
    return undefined;
  }
}
