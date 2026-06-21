#!/usr/bin/env python3
# src/domain/lawdCodes.ts 재생성기.
# 입력: 행정표준코드관리시스템(code.go.kr) "법정동코드 전체자료.zip" (cp949 tab-separated).
# 사용: python3 scripts/gen-lawdcodes.py [zip경로]
#   기본 zip경로 = ~/Downloads/법정동코드 전체자료.zip
# 시군구 레벨(법정동코드 끝 5자리=00000, 시군구부≠000, 폐지여부=존재)만 추려 LAWD_CD(5자리) 표 생성.
import zipfile, os, sys

zip_path = sys.argv[1] if len(sys.argv) > 1 else os.path.expanduser('~/Downloads/법정동코드 전체자료.zip')
SUFFIX = ['특별자치도', '특별자치시', '특별시', '광역시', '도']


def sido_key(tok: str) -> str:
    for s in SUFFIX:
        if tok.endswith(s):
            return tok[: -len(s)]
    return tok


def main() -> None:
    z = zipfile.ZipFile(zip_path)
    raw = z.read(z.namelist()[0]).decode('cp949')
    seen, out = set(), []
    for ln in raw.splitlines()[1:]:
        p = ln.split('\t')
        if len(p) < 3:
            continue
        code, name, status = p[0], p[1], p[2]
        if status != '존재' or len(code) != 10:
            continue
        if code[2:5] == '000' or code[5:] != '00000':
            continue  # 시도 제외 / 시군구 레벨만
        if code[:5] in seen:
            continue
        seen.add(code[:5])
        toks = name.split(' ')
        sido = sido_key(toks[0])
        sgg = ' '.join(toks[1:]) if len(toks) > 1 else toks[0]
        out.append((code[:5], sido, sgg))

    lines = [
        '// 전국 시군구 법정동코드(LAWD_CD 5자리). 행정표준코드관리시스템 "법정동코드 전체자료"에서 자동 생성(존재 시군구만).',
        '// 손으로 수정 금지 — scripts/gen-lawdcodes.py 로 재생성. code=LAWD_CD, sido=시도 약칭, sgg=시군구명.',
        'export interface Sigungu { code: string; sido: string; sgg: string; }',
        'export const SIGUNGU: Sigungu[] = [',
    ]
    for c, s, g in out:
        lines.append(f'  {{ code: "{c}", sido: "{s}", sgg: "{g}" }},')
    lines.append('];')
    dst = os.path.join(os.path.dirname(__file__), '..', 'src', 'domain', 'lawdCodes.ts')
    with open(dst, 'w') as f:
        f.write('\n'.join(lines) + '\n')
    print(f'생성: {os.path.normpath(dst)} (시군구 {len(out)}개)')


if __name__ == '__main__':
    main()
