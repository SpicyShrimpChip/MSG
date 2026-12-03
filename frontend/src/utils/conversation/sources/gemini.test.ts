import { describe, expect, it } from 'vitest';
import { parseConversationExport } from '../parse';
import { geminiHtmlToMarkdown } from './gemini';

// 실제 기록이 아니라 2026-12-02 실제 테이크아웃(한국어 계정, HTML)에서 확인한 구조를 흉내 낸 가짜 데이터다

const NBSP = '\u00a0';

interface FakeActivity {
  conversation?: string;
  question: string;
  attachments?: string[];
  date: string;
  answer?: string;
}

function activity({
  conversation,
  question,
  attachments = [],
  date,
  answer = '',
}: FakeActivity) {
  const attached =
    attachments.length > 0
      ? `<br>파일 ${attachments.length}개 첨부됨.${attachments
          .map(
            (name) =>
              `<br>- ${NBSP}<a href="${name}-0123456789abcdef">${name}</a>`,
          )
          .join('')}`
      : '';
  const details = conversation
    ? `<b>세부정보:</b><br>&emsp;https://gemini.google.com/app/${conversation}<br>`
    : '';
  return `<div class="outer-cell mdl-cell mdl-cell--12-col mdl-shadow--2dp"><div class="mdl-grid"><div class="header-cell mdl-cell mdl-cell--12-col"><p class="mdl-typography--title">Gemini 앱<br></p></div><div class="content-cell mdl-cell mdl-cell--6-col mdl-typography--body-1">${question}${attached}<br>${date}<br>${answer}</div><div class="content-cell mdl-cell mdl-cell--6-col mdl-typography--body-1 mdl-typography--text-right"></div><div class="content-cell mdl-cell mdl-cell--12-col mdl-typography--caption"><b>제품:</b><br>&emsp;Gemini 앱<br>${details}<b>이 활동이 기록된 이유</b><br>&emsp;설정이 켜져 있었어요.</div></div></div>`;
}

// 파일은 최신 활동이 위다
function activityFile(activities: FakeActivity[]) {
  return `<html><head><style>.mdl-cell{}</style></head><body><div class="mdl-grid">${activities
    .map(activity)
    .join('')}</div></body></html>`;
}

describe('Gemini 테이크아웃 활동 기록', () => {
  const file = activityFile([
    {
      conversation: 'aaa111',
      question: '행렬식은 왜 0이 되나요?',
      date: '2026. 10. 30. 오후 2:15:20 KST',
      answer:
        '<p>두 행이 &#39;같으면&#39; <strong>0</strong>이에요.</p>\n<ul>\n<li>행 교환</li>\n<li>상수배</li>\n</ul>',
    },
    {
      conversation: 'aaa111',
      question: `역행렬 개념이 헷갈려요<br>예시도 보여 주세요${NBSP}항목을 검색함`,
      attachments: ['필기.pdf', 'board.png'],
      date: '2026. 10. 30. 오전 12:41:09 KST',
      answer: '<h3>역행렬</h3>\n<p>곱해서 단위행렬이 되는 행렬이에요.</p>',
    },
    // 대화 링크가 없는 활동(캔버스 생성·의견 삭제)은 대화가 아니다
    {
      question: '이전 의견을 삭제했습니다.',
      date: '2026. 10. 29. 오후 6:00:00 KST',
    },
    {
      conversation: 'bbb222',
      question: `답이 없는 질문${NBSP}항목을 검색함`,
      date: '2026. 7. 31. 오후 6:54:56 KST',
    },
  ]);

  it('대화 링크로 묶고 오래된 활동부터 질문·답 순서로 만든다', () => {
    const result = parseConversationExport(
      'Takeout/내 활동/Gemini 앱/내활동.html',
      file,
    );
    if (!result.ok) throw new Error(result.message);
    expect(result.source).toBe('gemini');
    expect(result.skippedCount).toBe(0);

    const linear = result.conversations.find((c) => c.id === 'aaa111');
    expect(linear).toMatchObject({
      source: 'gemini',
      // 기록에 제목이 없어 첫 질문으로 만든다
      title: '역행렬 개념이 헷갈려요 예시도 보여 주세요 [이미지] [첨부 파일]',
      createdAt: '2026-10-29T15:41:09.000Z',
    });
    expect(linear?.messages).toEqual([
      {
        role: 'user',
        text: '역행렬 개념이 헷갈려요\n예시도 보여 주세요\n[이미지]\n[첨부 파일]',
      },
      {
        role: 'assistant',
        text: '### 역행렬\n\n곱해서 단위행렬이 되는 행렬이에요.',
      },
      { role: 'user', text: '행렬식은 왜 0이 되나요?' },
      {
        role: 'assistant',
        text: "두 행이 '같으면' **0**이에요.\n\n- 행 교환\n- 상수배",
      },
    ]);
  });

  it('답변이 없는 활동은 질문만 남긴다', () => {
    const result = parseConversationExport('내활동.html', file);
    if (!result.ok) throw new Error(result.message);
    const unanswered = result.conversations.find((c) => c.id === 'bbb222');
    expect(unanswered?.messages).toEqual([
      { role: 'user', text: '답이 없는 질문' },
    ]);
    expect(unanswered?.createdAt).toBe('2026-07-31T09:54:56.000Z');
  });

  it('분기한 대화는 표시 글을 지우고 제목 앞에 (분기)를 붙인다', () => {
    // 분기하면 원래 대화 전체가 복사되고 복사본 활동마다 "분기된"이 붙는다
    const branched = activityFile([
      {
        conversation: 'branch',
        question: `분기된${NBSP}두 번째 질문`,
        date: '2026. 7. 12. 오전 9:00:01 KST',
        answer: '<p>두 번째 답</p>',
      },
      {
        conversation: 'branch',
        question: `분기된${NBSP}처음 질문`,
        date: '2026. 7. 12. 오전 9:00:00 KST',
        answer: '<p>처음 답</p>',
      },
      {
        conversation: 'origin',
        question: '처음 질문',
        date: '2026. 7. 11. 오후 3:00:00 KST',
        answer: '<p>처음 답</p>',
      },
    ]);
    const result = parseConversationExport('내활동.html', branched);
    if (!result.ok) throw new Error(result.message);
    const branch = result.conversations.find((c) => c.id === 'branch');
    expect(branch?.title).toBe('(분기) 처음 질문');
    expect(branch?.messages.map((message) => message.text)).toEqual([
      '처음 질문',
      '처음 답',
      '두 번째 질문',
      '두 번째 답',
    ]);
    const origin = result.conversations.find((c) => c.id === 'origin');
    expect(origin?.title).toBe('처음 질문');
  });

  it('Gemini가 아닌 HTML은 대화 기록으로 보지 않는다', () => {
    const result = parseConversationExport(
      'archive_browser.html',
      '<html><body><h1>보관 파일 둘러보기</h1></body></html>',
    );
    expect(result).toMatchObject({
      ok: false,
      title: '대화 기록 파일이 아니에요',
    });
  });
});

describe('geminiHtmlToMarkdown', () => {
  it('번호 목록·코드 블록·표·인용을 마크다운으로 되돌린다', () => {
    const html = [
      '<ol>\n<li><p>첫째</p>\n<ul>\n<li>안쪽</li>\n</ul>\n</li>\n<li>둘째</li>\n</ol>',
      '<pre><code>if (a &lt; b) {\n  return;\n}\n</code></pre>',
      '<table><thead><tr><th>개념</th><th>뜻</th></tr></thead><tbody><tr><td>행렬</td><td>수의 배열</td></tr></tbody></table>',
      '<blockquote>\n<p>인용</p>\n</blockquote>',
      '<hr>',
      '<p>코드 <code>x</code>와 <em>기울임</em></p>',
    ].join('\n');
    expect(geminiHtmlToMarkdown(html)).toBe(
      [
        '1. 첫째',
        '  - 안쪽',
        '2. 둘째',
        '',
        '```',
        'if (a < b) {',
        '  return;',
        '}',
        '```',
        '',
        '| 개념 | 뜻 |',
        '| --- | --- |',
        '| 행렬 | 수의 배열 |',
        '',
        '> 인용',
        '',
        '---',
        '',
        '코드 `x`와 *기울임*',
      ].join('\n'),
    );
  });
});
