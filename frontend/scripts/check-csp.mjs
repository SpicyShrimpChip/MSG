// index.html의 인라인 스크립트(다크 모드 먼저 적용)가 vercel.json CSP의 sha256 해시와 맞는지 확인한다 (CI용).
// 스크립트를 한 글자라도 고치면 해시가 바뀌고, 맞지 않으면 운영에서 브라우저가 그 스크립트를 막는다(어두운 화면이 흰색으로 번쩍인다).
// 실패하면 출력된 해시로 vercel.json의 script-src를 고친다
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const vercel = JSON.parse(
  readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'),
);

const csp = vercel.headers
  .flatMap((rule) => rule.headers)
  .find((header) => header.key === 'Content-Security-Policy')?.value;
if (!csp) {
  console.error('vercel.json에 Content-Security-Policy 헤더가 없어요.');
  process.exit(1);
}
const scriptSrc =
  csp
    .split(';')
    .find((directive) => directive.trim().startsWith('script-src')) ?? '';

const inline = [
  ...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g),
].map(
  (match) =>
    `'sha256-${createHash('sha256').update(match[1]).digest('base64')}'`,
);
const missing = inline.filter((hash) => !scriptSrc.includes(hash));
if (missing.length > 0) {
  console.error(
    `index.html 인라인 스크립트의 해시가 vercel.json CSP script-src에 없어요: ${missing.join(' ')}`,
  );
  process.exit(1);
}
console.log(
  `index.html 인라인 스크립트 ${inline.length}개가 CSP 해시와 맞아요.`,
);
