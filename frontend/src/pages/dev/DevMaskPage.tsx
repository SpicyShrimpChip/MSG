import { useEffect, useMemo, useState } from 'react';
import { CircleCheck, CircleAlert, FlaskConical } from 'lucide-react';
import { ApiError, request } from '@/api/request';
import {
  Button,
  Card,
  Chip,
  FIELD_CLASS,
  FormRow,
  Notice,
  SubPage,
  TextInput,
} from '@/components';
import { useMockData } from '@/store';
import { cn } from '@/utils';
import { loadConversationCore } from '@/utils/conversation/core';
import { buildMaskReport } from './maskReport';

// 개발 서버에서만 있는 화면 (router/index.tsx가 import.meta.env.DEV일 때만 넣는다. 운영 빌드에는 없다).
// 글을 실제 가져오기와 같은 WASM 가리기·키워드 고르기에 넣어 보고, 백엔드가 켜 둔 개발 API로 서버 재검사도 해 본다.
// 넣은 글은 이 화면의 메모리에만 두고, 서버 재검사 버튼을 누를 때만 가린 글을 로컬 백엔드로 보낸다

// 백엔드 PersonalInfoCheckResponse와 같은 모양 (개발 전용이라 types/에 두지 않는다)
interface ServerCheck {
  blockedOnImport: boolean;
  blockedAsLearningText: boolean;
  kinds: string[];
}

type ServerState =
  | { status: 'idle' }
  | { status: 'checking' }
  | { status: 'done'; text: string; result: ServerCheck }
  | { status: 'error'; message: string };

const SAMPLE = `안녕하세요, 김민준입니다. TCP 3-way handshake를 다시 설명해 줘.
메일은 minjun@example.com, 전화 010-1234-5678이에요.
환불 계좌는 110-123-456789, 집 공유기는 192.168.0.1이에요.`;

const LABEL_CLASS = 'text-body font-semibold text-heading';

function serverErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 401) {
      return '로그인해야 서버 재검사를 할 수 있어요. 실제 API 모드에서 로그인한 뒤 다시 눌러 주세요.';
    }
    if (error.status === 404 || error.status === 403) {
      return '백엔드에 개발 전용 API가 없어요. 백엔드를 기본 프로필(H2)과 DEV_TOOLS_ENABLED=true로 띄워 주세요(docs/setup.md).';
    }
    return error.message;
  }
  return '서버 재검사를 하지 못했어요.';
}

function DevMaskPage() {
  const mockData = useMockData();
  const [text, setText] = useState(SAMPLE);
  const [keywords, setKeywords] = useState('TCP, handshake');
  const [names, setNames] = useState('김민준');
  const [coreReady, setCoreReady] = useState(false);
  const [coreError, setCoreError] = useState(false);
  const [server, setServer] = useState<ServerState>({ status: 'idle' });

  useEffect(() => {
    loadConversationCore().then(
      () => setCoreReady(true),
      () => setCoreError(true),
    );
  }, []);

  const report = useMemo(
    () => (coreReady ? buildMaskReport(text, keywords, names) : null),
    [coreReady, text, keywords, names],
  );

  const checkServer = async (masked: string) => {
    setServer({ status: 'checking' });
    try {
      const result = await request<ServerCheck>({
        method: 'POST',
        url: '/dev/personal-info-check',
        data: { text: masked },
      });
      setServer({ status: 'done', text: masked, result });
    } catch (error) {
      setServer({ status: 'error', message: serverErrorMessage(error) });
    }
  };

  // 글을 바꾸면 이전 재검사 결과는 지금 글의 결과가 아니다
  const serverStale =
    server.status === 'done' &&
    report !== null &&
    server.text !== report.masked;

  return (
    <SubPage
      title="가리기 확인 (개발 전용)"
      description="글과 과목 키워드를 넣으면 실제 가리기·키워드 고르기 결과를 보여 줘요. 운영 빌드에는 이 화면이 없어요."
      narrow="reading"
    >
      <Notice icon={FlaskConical} size="caption">
        지어낸 값으로만 시험해 주세요. 가리기 전 글자는 이 화면에만 보이고
        서버로 보내지 않아요.
      </Notice>

      <div className="flex flex-col gap-6">
        <FormRow label="글 (대화 메시지)" htmlFor="dev-mask-text">
          <textarea
            id="dev-mask-text"
            rows={6}
            value={text}
            onChange={(e) => setText(e.target.value)}
            className={cn('p-3 leading-relaxed', FIELD_CLASS)}
          />
        </FormRow>
        <div className="grid gap-6 sm:grid-cols-2">
          <FormRow
            label="과목 키워드"
            htmlFor="dev-mask-keywords"
            hint="쉼표로 나눠요."
          >
            <TextInput
              id="dev-mask-keywords"
              value={keywords}
              onChange={(e) => setKeywords(e.target.value)}
            />
          </FormRow>
          <FormRow
            label="내 이름 (선택)"
            htmlFor="dev-mask-names"
            hint="가져오기 화면의 이름 칸과 같아요. 쉼표로 나눠요."
          >
            <TextInput
              id="dev-mask-names"
              value={names}
              onChange={(e) => setNames(e.target.value)}
            />
          </FormRow>
        </div>
      </div>

      {coreError && (
        <p className="text-danger">
          가리기 모듈(WASM)을 불러오지 못했어요. 새로 고쳐 주세요.
        </p>
      )}
      {!coreReady && !coreError && (
        <p className="text-ink-soft">가리기 모듈을 불러오는 중이에요.</p>
      )}

      {report && (
        <>
          <Card as="section" aria-labelledby="dev-mask-result" className="p-6">
            <h2 id="dev-mask-result" className={LABEL_CLASS}>
              1. 가린 결과 (WASM, 가린 곳 {report.spots.length}개)
            </h2>
            <pre className="mt-3 rounded-xl bg-surface-muted p-4 font-sans text-body leading-relaxed break-words whitespace-pre-wrap text-ink">
              {report.masked}
            </pre>
            {report.spots.length > 0 && (
              <table className="mt-4 w-full text-left text-body">
                <thead className="text-caption text-ink-muted">
                  <tr>
                    <th className="py-1 pr-4 font-medium">종류</th>
                    <th className="py-1 pr-4 font-medium">표시</th>
                    <th className="py-1 font-medium">
                      가리기 전 (이 화면에만)
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {report.spots.map((spot) => (
                    <tr key={spot.start} className="border-t border-line">
                      <td className="py-2 pr-4 font-mono text-caption">
                        {spot.kind}
                      </td>
                      <td className="py-2 pr-4">{spot.label}</td>
                      <td className="py-2 break-all text-ink-soft">
                        {spot.original}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Card>

          <Card as="section" aria-labelledby="dev-mask-keyword" className="p-6">
            <h2 id="dev-mask-keyword" className={LABEL_CLASS}>
              2. 키워드 고르기 (filter.ts · 서버 TermMatch와 같은 규칙)
            </h2>
            <div className="mt-3 flex flex-col gap-3 text-body">
              <KeywordLine
                label="가리기 전 글"
                hint="가져오기 화면이 대화를 고를 때"
                matched={report.matchedBefore}
              />
              <KeywordLine
                label="가린 글"
                hint="서버 분석이 메시지를 고를 때"
                matched={report.matchedAfter}
              />
              <Verdict ok={report.matchedAfter.length > 0}>
                {report.keywords.length === 0
                  ? '과목 키워드를 넣어 주세요.'
                  : report.matchedAfter.length > 0
                    ? '이 글은 분석에 들어가요.'
                    : '가린 글에 키워드가 없어 분석에서 빠져요.'}
              </Verdict>
              {report.matchedBefore.length !== report.matchedAfter.length && (
                <p className="text-caption text-ink-soft">
                  가리기 전후로 찾은 키워드가 달라요. 가린 표시가 키워드를
                  덮었는지 확인해 주세요.
                </p>
              )}
            </div>
          </Card>

          <Card as="section" aria-labelledby="dev-mask-server" className="p-6">
            <h2 id="dev-mask-server" className={LABEL_CLASS}>
              3. 서버 재검사 (PersonalInfoDetector)
            </h2>
            <p className="mt-2 text-caption text-ink-soft">
              가린 글을 로컬 백엔드의 개발 전용 API로 보내요. 백엔드를
              DEV_TOOLS_ENABLED=true로 띄우고, 실제 API 모드에서 로그인해야
              해요.
            </p>
            <div className="mt-4 flex flex-col items-start gap-3">
              <Button
                disabled={mockData || server.status === 'checking'}
                onClick={() => checkServer(report.masked)}
              >
                {server.status === 'checking'
                  ? '검사하는 중'
                  : '가린 글로 서버 재검사'}
              </Button>
              {mockData && (
                <p className="text-caption text-ink-soft">
                  지금은 목업 모드라 서버를 부르지 않아요.
                  .env.development.local에 VITE_USE_MOCK=false를 넣고 다시 띄워
                  주세요.
                </p>
              )}
              {server.status === 'error' && (
                <p className="text-caption text-danger">{server.message}</p>
              )}
              {server.status === 'done' && (
                <div className="flex flex-col gap-2 text-body">
                  <Verdict ok={!server.result.blockedOnImport}>
                    {server.result.blockedOnImport
                      ? `대화 가져오기에서 거절돼요 (${server.result.kinds.join(', ')})`
                      : '대화 가져오기 검사를 통과해요.'}
                  </Verdict>
                  <p className="text-caption text-ink-soft">
                    퀴즈 답·시험 범위 검사(사설 IP 허용):{' '}
                    {server.result.blockedAsLearningText ? '거절' : '통과'}
                  </p>
                  {serverStale && (
                    <p className="text-caption text-ink-soft">
                      글이 바뀌었어요. 다시 눌러 지금 글로 검사해 주세요.
                    </p>
                  )}
                </div>
              )}
            </div>
          </Card>
        </>
      )}
    </SubPage>
  );
}

function KeywordLine({
  label,
  hint,
  matched,
}: {
  label: string;
  hint: string;
  matched: string[];
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-ink">{label}</span>
      <span className="text-caption text-ink-muted">({hint})</span>
      {matched.length === 0 ? (
        <span className="text-ink-soft">찾은 키워드 없음</span>
      ) : (
        matched.map((keyword) => <Chip key={keyword}>{keyword}</Chip>)
      )}
    </div>
  );
}

function Verdict({ ok, children }: { ok: boolean; children: string }) {
  const Icon = ok ? CircleCheck : CircleAlert;
  return (
    <p className="flex items-center gap-2 text-ink">
      <Icon
        size={18}
        aria-hidden="true"
        className={ok ? 'text-primary' : 'text-danger'}
      />
      {children}
    </p>
  );
}

export default DevMaskPage;
