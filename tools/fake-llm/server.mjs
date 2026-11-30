#!/usr/bin/env node
// 개발 전용 가짜 AI 서버. 운영에는 쓰지 않는다.
// OpenAI·Anthropic·Gemini의 응답 모양만 흉내 내고, 백엔드 파서(ModelOutputParser·QuizGenerationParser·
// MaterialSummaryParser 등)를 통과하는 가짜 답을 만든다. 실제 모델이 아니라 판단 내용에는 의미가 없다.
//
// 실행: node tools/fake-llm/server.mjs   (포트: FAKE_LLM_PORT, 기본 4010)
// 붙이는 법·제공사별 동작 바꾸기는 docs/setup.md "가짜 AI 서버".
//
// 외부 패키지 없이 Node 기본 모듈만 쓴다.

import http from 'node:http';

const PORT = Number(process.env.FAKE_LLM_PORT || 4010);
// 실수로 외부에 열리지 않게 이 컴퓨터에서만 받는다
const HOST = '127.0.0.1';

const PROVIDERS = ['openai', 'anthropic', 'gemini'];
const FEATURES = ['analysis', 'quiz', 'grading', 'concepts', 'conceptNote', 'summary', 'unknown'];

const modes = Object.fromEntries(PROVIDERS.map((p) => [p, 'ok']));
let calls = emptyCalls();

function emptyCalls() {
  return Object.fromEntries(
    PROVIDERS.map((p) => [p, Object.fromEntries(FEATURES.map((f) => [f, 0]))]),
  );
}

// ---------- 기능 구분 (지시문 글자로) ----------

// 백엔드 지시문의 첫 줄에 있는 고정 글자. 지시문이 바뀌면 여기를 같이 고친다
function featureOf(system) {
  if (system.includes('학습 진단 보조자')) return 'analysis'; // AnalysisPrompt
  if (system.includes('출제자다')) return 'quiz'; // QuizPrompt
  if (system.includes('채점 보조자')) return 'grading'; // AnswerGradingService
  if (system.includes('핵심 개념을 고르는 조교')) return 'concepts'; // MaterialConceptService.SYSTEM
  if (system.includes('개념을 깊이 공부하도록')) return 'conceptNote'; // MaterialConceptService.NOTE_SYSTEM
  if (system.includes('학습용 요약')) return 'summary'; // MaterialSummaryService
  return 'unknown';
}

// ---------- 공통 도우미 ----------

const MARKER = /^\[(p\. \d+|슬라이드 \d+|문단 \d+)]\s*$/;

// 자료 발췌를 위치 표시와 함께 줄 단위로 나눈다. 인용은 이 줄에서 글자 그대로 잘라 쓴다
function excerptLines(excerpt) {
  const lines = [];
  let location = null;
  for (const raw of String(excerpt || '').split(/\r?\n/)) {
    const line = raw.trim();
    const marker = line.match(MARKER);
    if (marker) {
      location = marker[1];
      continue;
    }
    if (line.length >= 10) lines.push({ text: line, location });
  }
  return lines;
}

// 원문 줄에서 max자 안쪽의 부분을 그대로 자른다 (around가 있으면 그 글자가 들어가게)
function cut(text, max, around) {
  if (text.length <= max) return text;
  let start = 0;
  if (around) {
    const at = text.toLowerCase().indexOf(around.toLowerCase());
    if (at > 0) start = Math.max(0, Math.min(at - 10, text.length - max));
  }
  return text.slice(start, start + max).trim();
}

function quoteAt(lines, i, max = 150) {
  if (lines.length === 0) return null;
  const line = lines[i % lines.length];
  return { quote: cut(line.text, max), location: line.location };
}

function lineWith(lines, word) {
  const lower = word.toLowerCase();
  return lines.find((line) => line.text.toLowerCase().includes(lower));
}

const compact = (s) => String(s || '').toLowerCase().replace(/\s+/g, '');

// ---------- 기능별 가짜 답 ----------

// 대화 분석: 사용자 메시지에 개념 이름이 나오면 그 메시지를 근거로 든다
function analysisAnswer(user, provider, disagree) {
  const conceptLine = user.split('\n').find((l) => l.startsWith('평가할 개념')) || '';
  const concepts = [...conceptLine.matchAll(/"([^"]+)"/g)].map((m) => m[1]);
  const messages = [];
  for (const line of user.split('\n')) {
    const m = line.match(/^\[m(\d+)] \((사용자|AI)\) (.*)$/);
    if (m) messages.push({ id: Number(m[1]), user: m[2] === '사용자', text: m[3] });
    else if (messages.length > 0 && !line.startsWith('=== ')) messages.at(-1).text += `\n${line}`;
  }
  return {
    concepts: concepts.map((concept) => {
      const lower = concept.toLowerCase();
      const userMsg = messages.find((m) => m.user && m.text.toLowerCase().includes(lower));
      const aiMsg = messages.find((m) => !m.user && m.text.toLowerCase().includes(lower));
      if (!userMsg) {
        return {
          concept,
          status: 'insufficient_evidence',
          evidence: aiMsg ? [{ messageId: aiMsg.id, kind: 'ai_explanation', note: '가짜 AI: AI 설명만 있음' }] : [],
          reason: '가짜 AI: 사용자 글에 이 개념이 없어요.',
          misconception: '',
          needsCheck: '확인 퀴즈로 확인해 보세요.',
          recommendedActivity: '개념을 자기 말로 설명해 보기',
        };
      }
      const confused = /모르|헷갈|이해가 안/.test(userMsg.text);
      let status = confused ? 'not_understood' : 'understood';
      if (disagree) {
        // 제공사마다 다른 의견을 내서 모델 비교 화면을 확인한다
        if (provider === 'anthropic') status = 'partial';
        if (provider === 'gemini') status = confused ? 'partial' : 'not_understood';
      }
      const behavior =
        status === 'not_understood' && !confused
          ? 'incorrect_explanation'
          : confused
            ? 'confusion_expressed'
            : 'correct_explanation';
      const evidence = [
        { messageId: userMsg.id, kind: 'user_explanation', behavior, note: '가짜 AI: 개념 이름이 나온 사용자 메시지' },
      ];
      if (aiMsg) evidence.push({ messageId: aiMsg.id, kind: 'ai_explanation', note: '가짜 AI: 관련 AI 설명' });
      return {
        concept,
        status,
        evidence,
        reason: `가짜 AI(${provider}) 판단: 사용자 메시지 m${userMsg.id}를 근거로 봤어요.`,
        misconception: behavior === 'incorrect_explanation' ? `가짜 AI: ${concept}의 원리를 혼동` : '',
        needsCheck: status === 'understood' ? '' : '확인 퀴즈로 다시 확인해 보세요.',
        recommendedActivity: `${concept} 확인 퀴즈 풀기`,
      };
    }),
  };
}

const NON_CREATE = ['remember', 'understand', 'apply', 'analyze', 'evaluate'];

// 퀴즈: typeCounts·bloomTargets·minDistinctLevels를 지키고, 발췌가 있으면 문제마다 원문 인용을 붙인다
function quizAnswer(input) {
  const concepts = input.concepts?.length ? input.concepts : ['개념'];
  const counts = input.typeCounts || {};
  const targets = input.bloomTargets || [];
  const lines = excerptLines(input.materialExcerpt);
  const used = new Set();
  const types = [];
  // 서술형을 먼저 둔다 (create는 서술형만 쓸 수 있다)
  for (const type of ['essay', 'short_answer', 'multiple_choice']) {
    for (let i = 0; i < (counts[type] || 0); i++) types.push(type);
  }
  const questions = types.map((type, i) => {
    const concept = concepts[i % concepts.length];
    let bloomLevel = null;
    if (targets.length > 0) {
      // 서술형은 create(서술형만 가능)를 먼저 써서 다른 유형이 쓸 수준을 남긴다
      const allowed =
        type === 'essay'
          ? [...targets.filter((t) => t === 'create'), ...targets.filter((t) => t !== 'create')]
          : targets.filter((t) => t !== 'create');
      const pool = allowed.length > 0 ? allowed : NON_CREATE;
      bloomLevel = pool.find((t) => !used.has(t)) || pool[i % pool.length];
      used.add(bloomLevel);
    }
    const q = {
      type,
      concepts: [concept],
      bloomLevel,
      objective: `${concept}을(를) 설명할 수 있다`,
      text: `[가짜 AI ${i + 1}] ${concept}에 대해 답하시오.`,
      explanation: `가짜 AI 해설: ${concept}의 핵심을 다시 확인하세요.`,
    };
    if (input.mode === 'work') {
      q.scenario = `가짜 업무 상황: 팀에서 ${concept}을(를) 적용해야 한다.`;
      q.role = '담당자';
    }
    if (type === 'multiple_choice') {
      q.choices = [`${concept} 설명 A`, `${concept} 설명 B`, `${concept} 설명 C`, `${concept} 설명 D`];
      q.answerIndex = 0;
    } else if (type === 'short_answer') {
      q.acceptedAnswers = [concept];
      q.guide = '용어 하나로 답하세요.';
    } else {
      q.rubric = [
        { criterion: `${concept}의 정의를 쓴다`, points: 3 },
        { criterion: `${concept}의 예를 든다`, points: 2 },
      ];
      q.modelAnswer = `${concept}은(는) 가짜 AI가 만든 모범 답안이에요. 정의와 예를 함께 씁니다.`;
      q.guide = '두세 문장으로 쓰세요.';
    }
    if (input.materialExcerpt) {
      const source = quoteAt(lines, i);
      if (source) q.source = source;
    }
    return q;
  });
  const answer = { questions };
  if (input.mode === 'self_development') {
    answer.suggestions = [
      { kind: 'next', concept: `${concepts[0]} 심화`, reason: '가짜 AI 제안' },
      { kind: 'prerequisite', concept: `${concepts[0]} 기초`, reason: '가짜 AI 제안' },
    ];
  }
  return answer;
}

// 채점: 주관식은 허용 답이 들어 있으면 correct, 서술형은 답 길이로 수준을 정한다
function gradingAnswer(input, provider, disagree) {
  const levels = ['not_met', 'partial', 'met'];
  return {
    items: (input.items || []).map((item) => {
      const answer = compact(item.answer);
      if (item.type === 'short_answer') {
        let verdict = (item.acceptedAnswers || []).some((a) => answer.includes(compact(a))) ? 'correct' : 'incorrect';
        if (disagree && provider === 'gemini') verdict = verdict === 'correct' ? 'incorrect' : 'correct';
        if (disagree && provider === 'anthropic') verdict = 'unsure';
        return { id: item.id, verdict, reason: `가짜 AI(${provider}) 채점` };
      }
      let base = answer.length >= 40 ? 2 : answer.length >= 10 ? 1 : 0;
      if (disagree && provider !== 'openai') base = Math.max(0, base - 1);
      return {
        id: item.id,
        rubric: (item.rubric || []).map((r) => ({
          index: r.index,
          level: levels[base],
          reason: `가짜 AI(${provider}): 답 길이로 정한 수준`,
        })),
        strengths: '가짜 AI: 핵심 용어를 썼어요.',
        missing: base < 2 ? '가짜 AI: 예시가 빠졌어요.' : '',
        improvements: '가짜 AI: 근거를 한 문장 더 쓰면 좋아요.',
        practical: '',
      };
    }),
  };
}

// 자료 개념: 과목 키워드 중 자료에 나오는 것, 모자라면 자료 줄의 첫 낱말
function conceptsAnswer(input) {
  const lines = excerptLines(input.materialExcerpt);
  const picked = [];
  const seen = new Set();
  const add = (name, line) => {
    if (!line || seen.has(name.toLowerCase()) || picked.length >= 10) return;
    seen.add(name.toLowerCase());
    picked.push({ name, description: `가짜 AI 설명: 자료에 나온 ${name}`, quote: cut(line.text, 110, name) });
  };
  for (const keyword of input.courseKeywords || []) add(keyword, lineWith(lines, keyword));
  for (const line of lines) {
    if (picked.length >= 3) break;
    const word = line.text.match(/[A-Za-z가-힣]{2,20}/)?.[0];
    if (word) add(word, line);
  }
  return { concepts: picked };
}

function conceptNoteAnswer(input) {
  const name = input.concept?.name || '개념';
  const quote = input.concept?.quote || '';
  return {
    explanation: `가짜 AI 설명: ${name}의 정의, 동작 원리, 헷갈리기 쉬운 점을 차례로 적은 개발용 글이에요.`,
    materialContext: `가짜 AI: 이 자료에서 ${name}은(는) ${(input.otherConcepts || []).slice(0, 2).join(', ') || '다른 개념'}과 이어져요.`,
    contextQuote: quote.length <= 120 ? quote : '',
    importance: `가짜 AI: ${name}은(는) 다른 개념의 바탕이에요.`,
    example: '가짜 AI 예시: 일상의 비유 한 줄.',
  };
}

function summaryAnswer(input) {
  const lines = excerptLines(input.materialExcerpt);
  const q = (i) => quoteAt(lines, i)?.quote || '';
  const concepts = conceptsAnswer({ materialExcerpt: input.materialExcerpt, courseKeywords: [] }).concepts;
  return {
    overview: { text: `가짜 AI 개요(${input.purpose || '목적 없음'})`, basis: 'material', quote: q(0) },
    concepts: concepts.map((c) => ({ name: c.name, definition: c.description, basis: 'material', quote: c.quote })),
    principles: [{ text: '가짜 AI 원리', basis: 'material', quote: q(1) }],
    relations: [],
    examples: [{ text: '가짜 AI가 덧붙인 예시', basis: 'supplement', quote: '' }],
    confusions: [],
    keyPoints: [
      { text: '가짜 AI 핵심 1', basis: 'material', quote: q(2) },
      { text: '가짜 AI 핵심 2', basis: 'material', quote: q(3) },
    ],
    selfCheck: [
      { question: '가짜 AI 질문 1', hint: '자료 첫 부분' },
      { question: '가짜 AI 질문 2', hint: '자료 끝부분' },
    ],
  };
}

function answerFor(feature, user, provider, disagree) {
  const json = () => JSON.parse(user);
  switch (feature) {
    case 'analysis':
      return analysisAnswer(user, provider, disagree);
    case 'quiz':
      return quizAnswer(json());
    case 'grading':
      return gradingAnswer(json(), provider, disagree);
    case 'concepts':
      return conceptsAnswer(json());
    case 'conceptNote':
      return conceptNoteAnswer(json());
    case 'summary':
      return summaryAnswer(json());
    default:
      return { error: '가짜 AI가 모르는 지시문이에요. tools/fake-llm/server.mjs featureOf를 고쳐 주세요.' };
  }
}

// ---------- 제공사별 요청 읽기·응답 모양 ----------

function readRequest(provider, body) {
  if (provider === 'openai') {
    const msgs = body.messages || [];
    return {
      system: msgs.find((m) => m.role === 'system')?.content || '',
      user: msgs.find((m) => m.role === 'user')?.content || '',
    };
  }
  if (provider === 'anthropic') {
    const system = Array.isArray(body.system) ? body.system.map((b) => b.text).join('') : body.system || '';
    const content = body.messages?.[0]?.content;
    const user = Array.isArray(content) ? content.map((b) => b.text).join('') : content || '';
    return { system, user };
  }
  return {
    system: (body.systemInstruction?.parts || []).map((p) => p.text).join(''),
    user: (body.contents?.[0]?.parts || []).map((p) => p.text).join(''),
  };
}

function envelope(provider, text, model, inTokens) {
  const outTokens = Math.ceil(text.length / 3);
  if (provider === 'openai') {
    return {
      id: 'chatcmpl-fake',
      object: 'chat.completion',
      model,
      choices: [{ index: 0, message: { role: 'assistant', content: text }, finish_reason: 'stop' }],
      usage: { prompt_tokens: inTokens, completion_tokens: outTokens, total_tokens: inTokens + outTokens },
    };
  }
  if (provider === 'anthropic') {
    return {
      id: 'msg_fake',
      type: 'message',
      role: 'assistant',
      model,
      content: [{ type: 'text', text }],
      stop_reason: 'end_turn',
      usage: { input_tokens: inTokens, output_tokens: outTokens, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 },
    };
  }
  return {
    candidates: [{ content: { role: 'model', parts: [{ text }] }, finishReason: 'STOP' }],
    usageMetadata: { promptTokenCount: inTokens, candidatesTokenCount: outTokens },
  };
}

// ---------- HTTP ----------

function send(res, status, body) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(body, null, 2));
}

function providerOf(method, path) {
  if (method !== 'POST') return null;
  if (path === '/v1/chat/completions') return { provider: 'openai' };
  if (path === '/v1/messages') return { provider: 'anthropic' };
  const gemini = path.match(/^\/v1beta\/models\/([^/:]+):generateContent$/);
  if (gemini) return { provider: 'gemini', model: decodeURIComponent(gemini[1]) };
  return null;
}

function validMode(value) {
  return /^(ok|fail|429|badjson|disagree|slow:\d+)$/.test(value);
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${HOST}:${PORT}`);

  if (url.pathname === '/__state') {
    return send(res, 200, { modes, calls });
  }
  if (url.pathname === '/__reset') {
    calls = emptyCalls();
    PROVIDERS.forEach((p) => (modes[p] = 'ok'));
    return send(res, 200, { modes, calls });
  }
  if (url.pathname === '/__set') {
    const changes = {};
    for (const [key, value] of url.searchParams) {
      const targets = key === 'all' ? PROVIDERS : [key];
      if (!targets.every((p) => PROVIDERS.includes(p)) || !validMode(value)) {
        return send(res, 400, {
          error: `알 수 없는 값: ${key}=${value}`,
          usage: '/__set?openai=ok|fail|429|badjson|disagree|slow:<ms> (anthropic·gemini·all도 같음)',
        });
      }
      targets.forEach((p) => (changes[p] = value));
    }
    Object.assign(modes, changes);
    return send(res, 200, { modes });
  }

  const route = providerOf(req.method, url.pathname);
  if (!route) return send(res, 404, { error: '가짜 AI 서버에 없는 주소예요.' });

  const chunks = [];
  req.on('data', (c) => chunks.push(c));
  req.on('end', () => {
    let body;
    try {
      body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    } catch {
      return send(res, 400, { error: '요청 본문이 JSON이 아니에요.' });
    }
    const { provider } = route;
    const model = route.model || body.model || 'fake-model';
    const { system, user } = readRequest(provider, body);
    const feature = featureOf(system);
    calls[provider][feature]++;

    const mode = modes[provider];
    const respond = () => {
      if (mode === 'fail') return send(res, 500, { error: { message: '가짜 AI 서버 오류' } });
      if (mode === '429') return send(res, 429, { error: { message: '가짜 한도 초과' } });
      let text;
      if (mode === 'badjson') {
        text = '가짜 AI: JSON이 아닌 답이에요.';
      } else {
        try {
          text = JSON.stringify(answerFor(feature, user, provider, mode === 'disagree'));
        } catch {
          // 오류 메시지(JSON.parse 등)에는 받은 글 일부가 들어갈 수 있어 고정 문구만 돌려준다
          return send(res, 500, { error: { message: `가짜 AI가 ${feature} 답을 만들지 못했어요.` } });
        }
      }
      send(res, 200, envelope(provider, text, model, Math.ceil((system.length + user.length) / 3)));
    };
    const slow = mode.match(/^slow:(\d+)$/);
    if (slow) setTimeout(respond, Number(slow[1]));
    else respond();
  });
});

server.listen(PORT, HOST, () => {
  console.log(`가짜 AI 서버(개발 전용): http://${HOST}:${PORT}  상태 /__state  바꾸기 /__set?openai=fail`);
});
