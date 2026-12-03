import {
  ATTACHMENT_PLACEHOLDER,
  IMAGE_PLACEHOLDER,
  type ConversationMessage,
  type ConversationSourceReader,
  type ParsedConversation,
} from '../types';
import { titleFromMessages } from '../shared';

// Gemini 대화는 Google 테이크아웃 "내 활동 › Gemini 앱"의 활동 기록(HTML, 기본 형식)으로 읽는다.
// 2026-12-02 실제 내보내기(한국어 계정, HTML)로 확인함. 공식 형식 문서가 없어 바뀔 수 있다.
// - zip 안 경로는 Takeout/내 활동/Gemini 앱/내활동.html. 같은 폴더의 다른 파일은 올린 첨부(이름-16자리 해시)다
// - 활동 하나(outer-cell)가 질문 하나와 답변 하나다. 최신이 위로 온다
// - 대화 묶음은 "세부정보"의 gemini.google.com/app/<id> 링크로만 알 수 있고, 대화 제목은 없다
// - 질문 칸: 질문 줄들 <br> [파일 N개 첨부됨.<br> - <a>이름</a> …] <br> 날짜 줄. 그 뒤 첫 블록 태그부터가 답변 HTML
// - 질문 앞뒤에 기록 종류 글이 붙는다: "질문 항목을 검색함", "분기된 질문"(대화 분기로 복사된 활동)
//   (질문과는 줄바꿈 없는 공백 U+00A0로 붙는다). 다른 언어 계정의 글은 확인하지 못했다
// - 대화 링크가 없는 활동(캔버스 생성, 의견 삭제, 답안 선택)은 대화가 아니라서 건너뛴다
// - JSON 형식으로 받은 기록은 확인하지 못해 읽지 않는다(archive.ts가 안내한다)

const NBSP = '\u00a0';
// TODO(미결): 다른 언어 계정의 기록 종류 글은 실제 파일로 확인한 뒤 더한다
// 앞에 붙는 글은 지금은 분기 표시뿐이다. 분기하면 원래 대화 전체가 새 대화로 복사되고
// 복사본 활동마다 이 글이 붙는다(시각도 분기한 순간). 원래 대화가 기록에 없을 수도 있다
const BRANCHED_LABELS = ['분기된'];
// 분기한 대화는 원래 대화와 첫 질문이 같아 목록에서 구분되도록 제목 앞에 붙인다
const BRANCHED_TITLE_PREFIX = '(분기) ';
const LABEL_SUFFIXES = ['항목을 검색함'];

const IMAGE_EXTENSIONS = new Set([
  'png',
  'jpg',
  'jpeg',
  'gif',
  'webp',
  'heic',
  'bmp',
]);

const OUTER_CELL = '<div class="outer-cell';
const TITLE = /<p class="mdl-typography--title">([^<]*)/;
const BODY_CELL =
  /<div class="content-cell[^"]*mdl-typography--body-1">([\s\S]*?)<\/div>/;
const CONVERSATION_LINK = /https:\/\/gemini\.google\.com\/app\/([0-9a-z]+)/i;
// 답변이 시작되는 블록 태그 (질문 칸에는 <br>·<a>만 있다)
const BLOCK_START =
  /<(?:p|h[1-6]|ul|ol|pre|table|blockquote|hr|details)[\s>/]/i;
// 첨부 목록 한 줄: "- <a href="...">이름</a>"
const ATTACHMENT_LINE = /^-\s*\u00a0?\s*<a href="[^"]*">([^<]*)<\/a>\s*$/;
// 한국어 계정 날짜: 2026. 10. 30. 오전 2:15:20 KST
const KOREAN_DATE =
  /^(\d{4})\. (\d{1,2})\. (\d{1,2})\. (오전|오후) (\d{1,2}):(\d{2}):(\d{2}) ([A-Z]{2,5})$/;
const ZONE_OFFSETS: Record<string, string> = {
  KST: '+09:00',
  UTC: 'Z',
  GMT: 'Z',
};

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: NBSP,
  emsp: ' ',
  ensp: ' ',
};

function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (whole, name: string) => {
    if (name.startsWith('#')) {
      const code =
        name[1] === 'x' || name[1] === 'X'
          ? parseInt(name.slice(2), 16)
          : parseInt(name.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : '';
    }
    return NAMED_ENTITIES[name.toLowerCase()] ?? whole;
  });
}

function toIso(line: string): string | undefined {
  const match = KOREAN_DATE.exec(line.trim());
  if (!match) return undefined;
  const [, year, month, day, half, hour, minute, second, zone] = match;
  const offset = ZONE_OFFSETS[zone];
  if (!offset) return undefined;
  let hour24 = Number(hour) % 12;
  if (half === '오후') hour24 += 12;
  const pad = (value: string | number) => String(value).padStart(2, '0');
  const time = Date.parse(
    `${year}-${pad(month)}-${pad(day)}T${pad(hour24)}:${minute}:${second}${offset}`,
  );
  return Number.isNaN(time) ? undefined : new Date(time).toISOString();
}

// 답변 HTML(마크다운을 그린 것)을 화면에서 쓰는 마크다운 글로 되돌린다.
// Web Worker에서 읽어서 DOMParser 없이 태그를 차례로 본다. 모르는 태그는 버리고 글자만 남긴다
export function geminiHtmlToMarkdown(html: string): string {
  let out = '';
  const lists: { ordered: boolean; count: number }[] = [];
  let inPre = false;
  let quoteDepth = 0;
  let rowCells = 0;
  let headerCells = 0;
  let inHead = false;

  const newline = () => {
    if (out && !out.endsWith('\n')) out += '\n';
  };
  const blankLine = () => {
    newline();
    if (out && !out.endsWith('\n\n')) out += '\n';
  };
  const quotePrefix = () => (quoteDepth > 0 ? '> '.repeat(quoteDepth) : '');

  const token = /<(\/?)([a-z][a-z0-9]*)\b[^>]*>|([^<]+)/gi;
  for (const match of html.matchAll(token)) {
    const [, closing, rawName, text] = match;
    if (text !== undefined) {
      const decoded = decodeEntities(text);
      if (inPre) out += decoded;
      else if (decoded.trim()) out += decoded.replace(/\s*\n\s*/g, ' ');
      else if (decoded && !out.endsWith('\n') && !out.endsWith(' ')) out += ' ';
      continue;
    }
    const name = rawName.toLowerCase();
    const open = !closing;
    switch (name) {
      case 'p':
      case 'div':
      case 'summary':
      case 'details':
        if (lists.length > 0) break; // 목록 안 문단은 줄을 나누지 않는다
        if (open) {
          blankLine();
          out += quotePrefix();
        } else blankLine();
        break;
      case 'br':
        out += `\n${quotePrefix()}`;
        break;
      case 'h1':
      case 'h2':
      case 'h3':
      case 'h4':
      case 'h5':
      case 'h6':
        if (open) {
          blankLine();
          out += `${'#'.repeat(Number(name[1]))} `;
        } else blankLine();
        break;
      case 'ul':
      case 'ol':
        if (open) {
          newline();
          lists.push({ ordered: name === 'ol', count: 0 });
        } else {
          lists.pop();
          if (lists.length === 0) blankLine();
        }
        break;
      case 'li': {
        const list = lists[lists.length - 1];
        if (!open || !list) {
          if (!open) newline();
          break;
        }
        newline();
        list.count += 1;
        out += `${quotePrefix()}${'  '.repeat(lists.length - 1)}${list.ordered ? `${list.count}.` : '-'} `;
        break;
      }
      case 'strong':
      case 'b':
        out += '**';
        break;
      case 'em':
      case 'i':
        out += '*';
        break;
      case 'code':
        if (!inPre) out += '`';
        break;
      case 'pre':
        if (open) {
          blankLine();
          out += '```\n';
          inPre = true;
        } else {
          newline();
          out += '```';
          inPre = false;
          blankLine();
        }
        break;
      case 'blockquote':
        // 안의 문단(<p>)이 "> "를 붙인다
        quoteDepth = Math.max(0, quoteDepth + (open ? 1 : -1));
        blankLine();
        break;
      case 'hr':
        blankLine();
        out += '---';
        blankLine();
        break;
      case 'table':
        blankLine();
        break;
      case 'thead':
        inHead = open;
        break;
      case 'tr':
        if (open) {
          newline();
          rowCells = 0;
          out += '|';
        } else if (inHead || (headerCells === 0 && rowCells > 0)) {
          // 머리글 줄 뒤에 나눔 줄을 넣는다 (표마다 한 번)
          if (headerCells === 0) {
            headerCells = rowCells;
            out += `\n|${' --- |'.repeat(rowCells)}`;
          }
        }
        break;
      case 'th':
      case 'td':
        if (open) {
          rowCells += 1;
          out += ' ';
        } else out += ' |';
        break;
      case 'img':
        out += IMAGE_PLACEHOLDER;
        break;
      default:
        break;
    }
    if (name === 'table' && closing) headerCells = 0;
  }

  return out
    .split('\n')
    .map((line) => line.trimEnd())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function isBranched(lines: string[]): boolean {
  return BRANCHED_LABELS.some((label) => lines[0]?.startsWith(label + NBSP));
}

function stripLabels(lines: string[]): string[] {
  const result = [...lines];
  if (result.length === 0) return result;
  for (const label of BRANCHED_LABELS) {
    if (result[0].startsWith(label + NBSP)) {
      result[0] = result[0].slice(label.length + 1);
      break;
    }
  }
  const last = result.length - 1;
  for (const label of LABEL_SUFFIXES) {
    if (result[last].endsWith(NBSP + label)) {
      result[last] = result[last].slice(0, -(label.length + 1));
      break;
    }
  }
  return result;
}

function extensionOf(name: string): string | undefined {
  return name.includes('.') ? name.split('.').pop()!.toLowerCase() : undefined;
}

interface Activity {
  conversationId: string;
  time?: string;
  branched: boolean;
  messages: ConversationMessage[];
}

function readActivity(cell: string): Activity | null {
  const link = CONVERSATION_LINK.exec(cell);
  const body = BODY_CELL.exec(cell)?.[1];
  if (!link || body === undefined) return null;

  const blockAt = body.search(BLOCK_START);
  const head = blockAt >= 0 ? body.slice(0, blockAt) : body;
  const response = blockAt >= 0 ? body.slice(blockAt) : '';

  // 질문 칸의 마지막 줄이 날짜다
  const lines = head.split(/<br\s*\/?>/i);
  while (lines.length > 0 && !lines[lines.length - 1].trim()) lines.pop();
  const dateLine = lines.pop() ?? '';

  // 첨부 목록 ("파일 N개 첨부됨." 줄과 그 아래 이름 줄)
  const firstAttachment = lines.findIndex((line) => ATTACHMENT_LINE.test(line));
  const attachments =
    firstAttachment >= 0
      ? lines
          .slice(firstAttachment)
          .map((line) => ATTACHMENT_LINE.exec(line)?.[1])
          .filter((name): name is string => name !== undefined)
      : [];
  const questionLines =
    firstAttachment >= 0
      ? lines.slice(0, Math.max(0, firstAttachment - 1))
      : lines;

  const plainLines = questionLines.map((line) =>
    decodeEntities(line.replace(/<[^>]*>/g, '')),
  );
  const question = stripLabels(plainLines)
    .join('\n')
    .replaceAll(NBSP, ' ')
    .trim();

  const userLines = question ? [question] : [];
  const hasImage = attachments.some((name) =>
    IMAGE_EXTENSIONS.has(extensionOf(decodeEntities(name)) ?? ''),
  );
  const hasOther = attachments.some(
    (name) => !IMAGE_EXTENSIONS.has(extensionOf(decodeEntities(name)) ?? ''),
  );
  if (hasImage) userLines.push(IMAGE_PLACEHOLDER);
  if (hasOther) userLines.push(ATTACHMENT_PLACEHOLDER);

  const messages: ConversationMessage[] = [];
  if (userLines.length > 0)
    messages.push({ role: 'user', text: userLines.join('\n') });
  const answer = geminiHtmlToMarkdown(response).replaceAll(NBSP, ' ');
  if (answer) messages.push({ role: 'assistant', text: answer });

  return {
    conversationId: link[1],
    time: toIso(decodeEntities(dateLine)),
    branched: isBranched(plainLines),
    messages,
  };
}

function readGeminiActivity(html: string): (ParsedConversation | null)[] {
  // 파일은 최신 활동이 위라서 거꾸로 읽어 오래된 순서로 만든다
  const cells = html.split(OUTER_CELL).slice(1).reverse();
  const byConversation = new Map<string, Activity[]>();
  for (const cell of cells) {
    const activity = readActivity(cell);
    if (!activity) continue;
    const list = byConversation.get(activity.conversationId) ?? [];
    list.push(activity);
    byConversation.set(activity.conversationId, list);
  }

  return [...byConversation].map(([id, activities]) => {
    const messages = activities.flatMap((activity) => activity.messages);
    if (messages.length === 0) return null;
    return {
      id,
      source: 'gemini',
      // 기록에 대화 제목(Gemini가 자동으로 붙인 이름)이 없어 첫 질문으로 만든다.
      // 분기한 대화가 아니면 공통 단계(parse.ts)가 채운다
      title: activities.some((activity) => activity.branched)
        ? BRANCHED_TITLE_PREFIX + titleFromMessages(messages)
        : '',
      createdAt: activities.find((activity) => activity.time)?.time,
      messages,
    };
  });
}

export const geminiReader: ConversationSourceReader = {
  source: 'gemini',
  matches: ({ json, text }) =>
    json === undefined &&
    text.includes(OUTER_CELL) &&
    (TITLE.exec(text)?.[1] ?? '').startsWith('Gemini'),
  read: ({ text }) => readGeminiActivity(text),
};
