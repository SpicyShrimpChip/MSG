// README 그림(배너·흐름도)을 다시 만든다. 사용법은 같은 폴더의 README.md
// - 배너: banner-*.src.svg(글자가 살아 있는 원본)를 고친 뒤 실행
// - 흐름도: 아래 study()·arch()의 카드 내용을 고친 뒤 실행
// - 결과는 docs/images/에 쓰고, 글자는 Pretendard 외곽선으로 바꾼다(GitHub는 README 그림에서 웹 글꼴을 못 불러와
//   보는 사람 컴퓨터의 글꼴로 그리기 때문)
// - --og: og.src.svg를 Chrome으로 찍어 frontend/public/og.png(1200×630)를 만든다
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../../..');
const out = path.join(root, 'docs/images');
// opentype.js와 Pretendard는 frontend/node_modules에서 읽는다(opentype.js는 --no-save로 잠깐 설치)
const requireFront = createRequire(path.join(root, 'frontend/package.json'));
let opentype;
try {
  opentype = requireFront('opentype.js');
} catch {
  console.error(
    'opentype.js가 없어요. 먼저 실행: cd frontend && npm install --no-save opentype.js@1.3.4',
  );
  process.exit(1);
}
const pretendard = path.dirname(
  requireFront.resolve('pretendard/package.json'),
);
const fontFiles = {
  400: 'Regular',
  500: 'Medium',
  600: 'SemiBold',
  700: 'Bold',
  800: 'ExtraBold',
};
const fonts = {};
const font = (w) =>
  (fonts[w] ??= opentype.loadSync(
    path.join(pretendard, `dist/public/static/Pretendard-${fontFiles[w]}.otf`),
  ));

// ---------- 글자 → 외곽선 ----------
const decode = (s) =>
  s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&');
const attr = (a, n) =>
  (a.match(new RegExp('(?:^|[ ])' + n + '="([^"]*)"')) || [])[1];

function textToPath(attrs, raw) {
  const f = font(Number(attr(attrs, 'font-weight') || 400));
  const size = Number(attr(attrs, 'font-size'));
  const spacing = Number(attr(attrs, 'letter-spacing') || 0);
  const scale = size / f.unitsPerEm;
  const glyphs = f.stringToGlyphs(decode(raw));
  const adv = glyphs.map(
    (g, i) =>
      g.advanceWidth * scale +
      (i < glyphs.length - 1
        ? f.getKerningValue(g, glyphs[i + 1]) * scale
        : 0) +
      spacing,
  );
  const width = adv.reduce((a, b) => a + b, 0);
  let x = Number(attr(attrs, 'x'));
  const y = Number(attr(attrs, 'y'));
  const anchor = attr(attrs, 'text-anchor');
  if (anchor === 'middle') x -= width / 2;
  else if (anchor === 'end') x -= width;
  let d = '';
  glyphs.forEach((g, i) => {
    d += g.getPath(x, y, size).toPathData(1);
    x += adv[i];
  });
  const style = attr(attrs, 'style');
  return `<path d="${d}"${style ? ` style="${style}"` : ''}/>`;
}

function outline(svg) {
  return svg
    .replace(/<text(\s[^>]*)>([^<]*)<\/text>/g, (_, a, t) => textToPath(a, t))
    .replace(/<style>\.f\{[^<]*\}<\/style>\n?/, '');
}

// ---------- 흐름도 ----------
const semi = () => font(600);
const measure = (t, size) => semi().getAdvanceWidth(t, size);

// 색은 화면 규칙과 같다: 회색 = 내 브라우저, 파랑 = 코드, 보라 = AI. 색만으로 구분하지 않게 카드마다 꼬리표 글자를 단다
const LIGHT =
  '--bg:#ffffff;--frame:#e3e9f3;--ink:#0f1b33;--body:#45526b;--arrow:#9aa8c0;--loopbg:#ffffff;' +
  '--b-fill:#f4f7fd;--b-line:#cfd8e6;--b-acc:#45526b;--b-tag:#e3e9f3;' +
  '--c-fill:#eef2fa;--c-line:#b9c7e2;--c-acc:#23407a;--c-tag:#dbe4f5;' +
  '--a-fill:#f8f5ff;--a-line:#ddd2fb;--a-acc:#6d28d9;--a-tag:#ece4ff';
const DARK =
  '--bg:#0f141e;--frame:#2b3448;--ink:#f1f4f9;--body:#b4bdcc;--arrow:#5d6a82;--loopbg:#0f141e;' +
  '--b-fill:#1a212e;--b-line:#354159;--b-acc:#c3ccdb;--b-tag:#2a3343;' +
  '--c-fill:#152038;--c-line:#2f4a7d;--c-acc:#a9bfee;--c-tag:#22335a;' +
  '--a-fill:#1f1934;--a-line:#4c3a85;--a-acc:#c4b5fd;--a-tag:#33285a';

function card({ x, y, w, h, kind, tag, title, lines, body = 16 }) {
  const k = { browser: 'b', code: 'c', ai: 'a' }[kind];
  const tw = measure(tag, 14) + 34;
  let s = `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="14" style="fill:var(--${k}-fill);stroke:var(--${k}-line)" stroke-width="1.5"/>`;
  s += `<rect x="${x + 18}" y="${y + 18}" width="${tw}" height="26" rx="13" style="fill:var(--${k}-tag)"/>`;
  s += `<circle cx="${x + 31}" cy="${y + 31}" r="4" style="fill:var(--${k}-acc)"/>`;
  s += `<text x="${x + 41}" y="${y + 36}" font-size="14" font-weight="600" style="fill:var(--${k}-acc)">${tag}</text>`;
  s += `<text x="${x + 20}" y="${y + 82}" font-size="23" font-weight="700" style="fill:var(--ink)">${title}</text>`;
  lines.forEach((l, i) => {
    s += `<text x="${x + 20}" y="${y + 116 + i * 26}" font-size="${body}" font-weight="500" style="fill:var(--body)">${l}</text>`;
  });
  return s;
}
const arrow = (x1, x2, y) =>
  `<path d="M${x1} ${y}H${x2 - 2}" style="stroke:var(--arrow)" stroke-width="2" fill="none"/>` +
  `<path d="M${x2 - 9} ${y - 6}L${x2} ${y}L${x2 - 9} ${y + 6}" style="stroke:var(--arrow)" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
const frame = (
  w,
  h,
  vars,
  title,
  desc,
  inner,
) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-labelledby="t d" style="${vars}">
<title id="t">${title}</title>
<desc id="d">${desc}</desc>
<rect x=".5" y=".5" width="${w - 1}" height="${h - 1}" rx="20" style="fill:var(--bg);stroke:var(--frame)"/>
${inner}
</svg>
`;

// "이렇게 공부합니다" 흐름. desc는 README의 그림 대체 글로도 쓴다
function study(vars) {
  const W = 192,
    G = 42,
    Y = 36,
    H = 186;
  const X = (i) => 36 + i * (W + G);
  const cards = [
    {
      kind: 'browser',
      tag: '내 브라우저',
      title: '① 모으기',
      lines: ['자료·AI 대화를', '가려서 보냄'],
    },
    {
      kind: 'ai',
      tag: 'AI',
      title: '② 진단',
      lines: ['세 AI가', '서로 모르게 판단'],
    },
    {
      kind: 'code',
      tag: '규칙 코드',
      title: '숙련도',
      lines: ['퀴즈와 대화로', '4단계 계산'],
    },
    {
      kind: 'code',
      tag: '규칙 코드',
      title: '③ 공부',
      lines: ['숙련도 순서로', '핵심 개념 학습'],
    },
    {
      kind: 'code',
      tag: '규칙 코드',
      title: '④ 확인',
      lines: ['확인 퀴즈와', '사후평가 채점'],
    },
  ];
  let s = cards
    .map((c, i) => card({ ...c, x: X(i), y: Y, w: W, h: H, body: 17 }))
    .join('\n');
  for (let i = 0; i < 4; i++) s += arrow(X(i) + W + 8, X(i + 1) - 8, Y + H / 2);
  const from = X(4) + W / 2,
    to = X(2) + W / 2,
    by = Y + H + 46;
  s += `<path d="M${from} ${Y + H + 6}V${by - 12}a12 12 0 0 1 -12 12H${to + 12}a12 12 0 0 1 -12 -12V${Y + H + 10}" style="stroke:var(--arrow)" stroke-width="2" fill="none" stroke-dasharray="6 6"/>`;
  s += `<path d="M${to - 6} ${Y + H + 17}L${to} ${Y + H + 8}L${to + 6} ${Y + H + 17}" style="stroke:var(--arrow)" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
  const label = '퀴즈 결과를 숙련도에 다시 반영';
  const lw = measure(label, 15) + 24,
    lx = (from + to) / 2;
  s += `<rect x="${lx - lw / 2}" y="${by - 15}" width="${lw}" height="30" rx="15" style="fill:var(--loopbg)"/>`;
  s += `<text x="${lx}" y="${by + 5}" text-anchor="middle" font-size="15" font-weight="600" style="fill:var(--body)">${label}</text>`;
  return frame(
    1200,
    300,
    vars,
    '이렇게 공부합니다',
    '공부 흐름. 1 모으기: 내 브라우저에서 자료와 AI 대화를 가려서 보낸다. 2 진단: 세 AI가 서로 모르게 판단한다. 숙련도: 규칙 코드가 퀴즈와 대화로 4단계를 계산한다. 3 공부: 숙련도 순서로 핵심 개념을 학습한다. 4 확인: 확인 퀴즈와 사후평가를 채점하고, 퀴즈 결과를 숙련도에 다시 반영한다.',
    s,
  );
}

// "전체 구조" 그림
function arch(vars) {
  const W = 220,
    G = 83,
    Y = 36,
    H = 182;
  const X = (i) => 36 + i * (W + G);
  const cards = [
    {
      kind: 'browser',
      tag: '내 브라우저',
      title: '대화 파일 처리',
      lines: ['읽기 · 고르기 · 가리기', 'Web Worker + Rust WASM'],
    },
    {
      kind: 'code',
      tag: 'Vercel',
      title: '화면',
      lines: ['화면 배포', '/api를 서버로 전달'],
    },
    {
      kind: 'code',
      tag: 'AWS EC2',
      title: '서버',
      lines: ['Spring Boot · PostgreSQL', 'Caddy · Docker Compose'],
    },
    {
      kind: 'ai',
      tag: '외부 AI',
      title: '세 모델',
      lines: ['GPT · Claude · Gemini', '서로 모르게 판단'],
    },
  ];
  let s = cards
    .map((c, i) => card({ ...c, x: X(i), y: Y, w: W, h: H, body: 15 }))
    .join('\n');
  const labels = ['고른 대화만', '/api 요청', '같은 요청'];
  for (let i = 0; i < 3; i++) {
    const x1 = X(i) + W + 8,
      x2 = X(i + 1) - 8,
      y = Y + H / 2 + 14;
    s += arrow(x1, x2, y);
    s += `<text x="${(x1 + x2) / 2}" y="${y - 12}" text-anchor="middle" font-size="14" font-weight="600" style="fill:var(--body)">${labels[i]}</text>`;
  }
  return frame(
    1200,
    254,
    vars,
    '전체 구조',
    '전체 구조. 내 브라우저가 Web Worker와 Rust WASM으로 대화 파일을 읽고 고르고 가린 뒤 고른 대화만 Vercel로 보낸다. Vercel은 화면을 배포하고 /api 요청을 AWS EC2 서버로 넘긴다. 서버는 Spring Boot, PostgreSQL, Caddy, Docker Compose로 돌고 같은 요청을 GPT, Claude, Gemini에 따로 보내 서로 모르게 판단하게 한다.',
    s,
  );
}

// ---------- 실행 ----------
const write = (name, svg) => {
  fs.writeFileSync(path.join(out, name), outline(svg));
  console.log('docs/images/' + name);
};
for (const v of ['light', 'dark'])
  write(
    `banner-${v}.svg`,
    fs.readFileSync(path.join(here, `banner-${v}.src.svg`), 'utf8'),
  );
write('study-flow-light.svg', study(LIGHT));
write('study-flow-dark.svg', study(DARK));
write('architecture-light.svg', arch(LIGHT));
write('architecture-dark.svg', arch(DARK));

if (process.argv.includes('--og')) {
  // 카톡 공유 사진은 PNG라 외곽선 없이 Pretendard 웹 글꼴로 찍는다
  const chrome =
    process.env.CHROME ||
    [
      'C:/Program Files/Google/Chrome/Application/chrome.exe',
      '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    ].find((p) => fs.existsSync(p));
  if (!chrome) {
    console.error(
      'Chrome을 찾지 못했어요. CHROME 환경변수에 실행 파일 경로를 넣어 주세요.',
    );
    process.exit(1);
  }
  const woff2 = pathToFileURL(
    path.join(pretendard, 'dist/web/variable/woff2/PretendardVariable.woff2'),
  ).href;
  const html = path.join(os.tmpdir(), 'msg-og-render.html');
  fs.writeFileSync(
    html,
    `<!doctype html><meta charset=utf-8><style>@font-face{font-family:Pretendard;src:url('${woff2}') format('woff2');font-weight:45 920}html,body{margin:0;width:1200px;height:630px;overflow:hidden}svg{display:block}</style>\n` +
      fs.readFileSync(path.join(here, 'og.src.svg'), 'utf8'),
  );
  const png = path.join(root, 'frontend/public/og.png');
  execFileSync(
    chrome,
    [
      '--headless=new',
      '--disable-gpu',
      '--hide-scrollbars',
      '--allow-file-access-from-files',
      '--virtual-time-budget=3000',
      '--window-size=1200,630',
      `--screenshot=${png}`,
      pathToFileURL(html).href,
    ],
    { stdio: 'ignore' },
  );
  console.log('frontend/public/og.png');
}
