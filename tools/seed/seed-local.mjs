#!/usr/bin/env node
// 개발 전용: 로컬 백엔드(localhost:8080)에 테스트 계정·과목(키워드 포함)·가져온 대화·퀴즈를 만든다. 운영에는 쓰지 않는다.
//
// 실행: node tools/seed/seed-local.mjs
//   - 백엔드는 TURNSTILE_SECRET_KEY=(빈 값)로 띄워야 가입 봇 확인을 건너뛴다.
//   - 퀴즈는 AI 모델이 필요하다. 가짜 AI 서버(tools/fake-llm)에 붙여 띄우면 실제 AI를 부르지 않는다(docs/setup.md).
//   - 같은 계정·과목이 이미 있으면 다시 만들지 않고 이어서 쓴다.
// 환경변수: SEED_API(기본 http://localhost:8080), SEED_EMAIL, SEED_PASSWORD
//
// 계정·대화 글은 모두 지어낸 값이다. 실제 개인정보를 넣지 않는다.

import { randomUUID } from 'node:crypto';

const API = process.env.SEED_API || 'http://localhost:8080';
// 고정된 테스트 비밀번호로 계정을 만드므로 이 컴퓨터의 백엔드에만 보낸다 (운영·공유 서버 금지)
const LOCAL_HOSTS = ['localhost', '127.0.0.1', '[::1]'];
if (!LOCAL_HOSTS.includes(new URL(API).hostname)) {
  console.error(`✗ SEED_API(${API})가 이 컴퓨터 주소가 아니에요. 시드는 localhost 백엔드에만 써요.`);
  process.exit(1);
}
const EMAIL = process.env.SEED_EMAIL || 'seed-user@example.com';
// 로컬 전용 테스트 비밀번호 (8자 이상, 영문·숫자·특수문자)
const PASSWORD = process.env.SEED_PASSWORD || 'LocalSeed-2026!';

const COURSE = {
  name: '컴퓨터 네트워크 (시드)',
  semester: '2026-2',
  keywords: ['TCP', 'UDP', 'NAT', '라우팅', '서브넷'],
};

// 키워드가 들어간 지어낸 학습 대화 (분석 확인용)
const CONVERSATION = {
  clientId: 'seed-conversation-1',
  source: 'chatgpt',
  title: '전송 계층 복습 (시드)',
  createdAt: null,
  messages: [
    { role: 'user', text: 'TCP는 연결을 먼저 맺고 순서와 재전송을 보장하는 거라고 이해했어. 맞아?' },
    { role: 'assistant', text: '맞아요. TCP는 3-way handshake로 연결을 맺고, 순서 번호와 확인 응답으로 신뢰성을 보장해요.' },
    { role: 'user', text: 'UDP는 왜 쓰는지 모르겠어. 손실이 나면 안 좋은 거 아니야?' },
    { role: 'assistant', text: 'UDP는 연결 설정이 없어 지연이 짧아서 실시간 음성·영상처럼 늦게 오는 것보다 빨리 오는 게 중요한 곳에 써요.' },
    { role: 'user', text: 'NAT는 사설 주소를 공인 주소 하나로 바꿔서 여러 기기가 같이 인터넷을 쓰게 하는 거지?' },
  ],
};

// 브라우저와 같은 헤더 (로그인·가입은 Origin·X-Requested-With가 없으면 403)
const BASE_HEADERS = {
  'content-type': 'application/json; charset=utf-8',
  origin: 'http://localhost:5174',
  'x-requested-with': 'XMLHttpRequest',
};

let token = null;

async function call(method, path, body) {
  const headers = { ...BASE_HEADERS };
  if (token) headers.authorization = `Bearer ${token}`;
  const res = await fetch(API + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    // 본문이 JSON이 아니면 상태 코드만 본다
  }
  return { status: res.status, json };
}

function fail(step, res) {
  console.error(`✗ ${step}: ${res.status} ${res.json?.message ?? ''}`);
  process.exit(1);
}

async function main() {
  try {
    await fetch(`${API}/api/auth/social/providers`);
  } catch {
    console.error(`✗ 백엔드(${API})에 닿지 않아요. 먼저 띄워 주세요(docs/setup.md).`);
    process.exit(1);
  }

  // 1. 계정: 가입하고, 이미 있으면 로그인만
  const signup = await call('POST', '/api/auth/signup', {
    email: EMAIL,
    name: '시드 사용자',
    password: PASSWORD,
    passwordConfirm: PASSWORD,
    agreedTerms: true,
    agreedPrivacy: true,
    agreedAiAnalysis: true,
    agreedAiQuiz: true,
    learningPurpose: 'exam_prep',
  });
  if (signup.status === 201) console.log(`✓ 계정 만듦: ${EMAIL}`);
  else if (signup.status === 409) console.log(`· 계정이 이미 있어요: ${EMAIL}`);
  else fail('가입 (TURNSTILE_SECRET_KEY를 비우고 백엔드를 띄웠는지 확인)', signup);

  const login = await call('POST', '/api/auth/login', { email: EMAIL, password: PASSWORD });
  if (login.status !== 200) fail('로그인', login);
  token = login.json.data.accessToken;

  // 이미 있던 계정도 AI 동의를 켠다 (분석·퀴즈 확인용)
  const consent = await call('PATCH', '/api/users/me/consents', { aiAnalysis: true, aiQuiz: true });
  if (consent.status !== 200) fail('AI 동의', consent);

  // 2. 과목
  const courses = await call('GET', '/api/courses');
  if (courses.status !== 200) fail('과목 목록', courses);
  let course = courses.json.data.find((c) => c.name === COURSE.name);
  if (course) {
    console.log(`· 과목이 이미 있어요: ${course.name} (id ${course.id})`);
  } else {
    const created = await call('POST', '/api/courses', COURSE);
    if (created.status !== 201 && created.status !== 200) fail('과목 만들기', created);
    course = created.json.data;
    console.log(`✓ 과목 만듦: ${course.name} (id ${course.id}), 키워드 ${course.keywords.join(', ')}`);
  }

  // 3. 가져온 대화 (분석 확인용). 같은 대화를 다시 보내도 서버가 중복을 처리한다
  const imported = await call('POST', '/api/conversations', {
    importId: randomUUID(),
    requestIndex: 1,
    requestCount: 1,
    courseId: course.id,
    conversations: [CONVERSATION],
  });
  if (imported.status >= 200 && imported.status < 300) console.log('✓ 대화 1개 가져옴');
  else console.warn(`! 대화 가져오기 실패: ${imported.status} ${imported.json?.message ?? ''}`);

  // 4. 퀴즈 (AI 필요: 가짜 AI 서버에 붙여 띄우세요)
  const quiz = await call('POST', '/api/quizzes', {
    requestKey: randomUUID(),
    courseId: course.id,
    mode: 'exam_prep',
    questionTypes: ['multiple_choice', 'short_answer', 'essay'],
    questionCount: 3,
    difficulty: 'medium',
  });
  if (quiz.status === 201 || quiz.status === 200) {
    console.log(`✓ 퀴즈 만듦: ${quiz.json.data.title ?? ''} (id ${quiz.json.data.id}), 문제 ${quiz.json.data.questions?.length ?? '?'}개`);
  } else {
    console.warn(`! 퀴즈 만들기 실패: ${quiz.status} ${quiz.json?.message ?? ''} (AI 모델이 연결됐는지 확인)`);
  }

  console.log(`\n로그인: ${EMAIL} / ${PASSWORD}  (로컬 전용 테스트 계정)`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
