import { ArrowLeft, ChevronRight, Lock } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { Button, Card, Notice, SubPage } from '@/components';
import NotFoundPage from '@/pages/NotFoundPage';
import { cn } from '@/utils';

// 회사별 대화 내보내기 도움말. 로그인 없이 열린다(가입 전에 미리 신청해 둘 수 있게)
// 다른 회사 화면 캡처는 넣지 않고 메뉴 이름만 글자로 보여 준다. 화면·메일·파일 구성은 공식 보장이 없어서
// 실제로 받아 본 날짜를 checkedAt에 적고, 바뀌면 다시 받아 보고 고친다

interface HelpStep {
  title: string;
  description?: string;
  // 설정 메뉴 경로. 마지막 칸이 누를 버튼
  path?: string[];
  // 메일함에서 찾기 쉽게 메일 제목은 원문 그대로
  mailSubject?: string;
}

interface ExportHelp {
  name: string;
  summary: string;
  facts: { label: string; value: string; note: string }[];
  steps: HelpStep[];
  // 주의할 점. 걱정되는 사람만 읽도록 단계와 따로 모은다
  cautions: string[];
  checkedAt: string;
  officialUrl: string;
  // 공식 도움말을 한국어로 볼 수 있는지 (링크 이름에 영어인지 알린다)
  officialInKorean?: boolean;
}

const EXPORT_HELP: Record<string, ExportHelp> = {
  // 2026-12-02 OpenAI 한국어 도움말로 확인(24시간·최대 7일·Business·Enterprise 불가).
  // 2026-12-03 한국어 웹 화면·Windows 앱·신청 메일로 확인(메뉴 이름 "데이터 관리", 확인 창, 앱은 다시 로그인 요구).
  // 2026-12-04 준비 완료 메일로 확인(제목·버튼 이름), 받은 zip의 대화 6개로 Work 대화가 빠지는 것을 확인.
  chatgpt: {
    name: 'ChatGPT',
    summary: 'ChatGPT에서 내 대화 파일을 받는 방법이에요.',
    facts: [
      {
        label: '어디서',
        value: '웹 · 모바일 앱',
        note: 'PC 브라우저가 가장 쉬워요',
      },
      {
        label: '기다리는 시간',
        value: '메일이 올 때까지',
        note: '길면 7일까지 걸려요',
      },
      {
        label: '받는 링크',
        value: '24시간 동안',
        note: '지나면 다시 신청해야 해요',
      },
    ],
    steps: [
      {
        title: '설정에서 데이터 내보내기를 눌러요',
        description: '"데이터 내보내기" 줄의 [내보내기] 버튼이에요.',
        path: ['설정', '데이터 관리', '내보내기'],
      },
      {
        title: '확인 창에서 [내보내기 확인]을 눌러요',
        description:
          '바로 오는 "데이터 내보내기가 시작되었습니다" 메일은 신청 확인이에요. 파일은 준비가 끝나면 다음 메일로 와요.',
      },
      {
        title: '메일이 오면 [데이터 내보내기 다운로드]를 눌러요',
        description: 'zip 파일 하나가 받아져요.',
        mailSubject: 'ChatGPT - 데이터 내보내기 준비를 마쳤습니다',
      },
      {
        title: '받은 zip 파일을 그대로 올려요',
        description: '압축은 풀지 않아도 돼요.',
      },
    ],
    cautions: [
      '링크는 메일을 받은 뒤 24시간이 지나면 열리지 않아요. 1번부터 다시 신청해 주세요.',
      'Windows용 ChatGPT 앱에서는 다시 로그인하라는 안내가 뜨고 신청이 안 될 수 있어요. 그럴 때는 PC 브라우저에서 신청해 주세요.',
      '회사용(Business·Enterprise) 계정은 직접 내보낼 수 없어요.',
      '지운 대화는 내보내기에 들어 있지 않아요.',
      'ChatGPT 앱의 Work로 만든 대화는 내보내기 파일에 들어가지 않을 수 있어요.',
      'zip 안의 사진·첨부 파일은 읽지 않고, 대화 글만 읽어요.',
      '메일이 안 보이면 스팸함도 확인해 주세요.',
    ],
    checkedAt: '2026년 12월 4일',
    officialUrl:
      'https://help.openai.com/ko-kr/articles/7260999-exporting-your-chatgpt-history-and-data',
    officialInKorean: true,
  },
  // 2026-11-02 한국어 화면·메일로 확인. [Download data]는 zip이 아니라 링크 목록(manifest-....json, 6개)을 준다(2026-10-31 실제 파일). 공식 도움말: 웹·데스크톱만, 링크 24시간, Team·Enterprise는 소유자가 허용
  claude: {
    name: 'Claude',
    summary: 'Claude에서 내 대화 파일을 받는 방법이에요.',
    facts: [
      {
        label: '어디서',
        value: '웹 · 데스크톱 앱',
        note: '모바일 앱에서는 안 돼요',
      },
      {
        label: '기다리는 시간',
        value: '보통 몇 시간',
        note: '길면 12시간까지 걸려요',
      },
      {
        label: '받는 링크',
        value: '24시간 동안',
        note: '지나면 다시 신청해야 해요',
      },
    ],
    steps: [
      {
        title: '설정에서 데이터 내보내기를 눌러요',
        path: ['설정', '개인정보보호', '내 데이터', '데이터 내보내기'],
      },
      {
        title: '메일이 오면 [Download data]를 눌러요',
        description: 'json 파일 하나가 받아져요.',
        mailSubject: 'Your data is ready for download',
      },
      {
        title: '받은 json 파일을 가져오기 화면에 올려요',
        description:
          '대화 파일을 받는 버튼이 나와요. 링크는 서버로 보내지 않아요.',
      },
      {
        title: '버튼으로 받은 zip 파일을 올려요',
        description: '압축은 풀지 않아도 돼요.',
      },
    ],
    cautions: [
      '링크는 이 사이트 서버로 보내지 않아요. 파일은 브라우저에서만 읽고, 버튼을 누르면 claude.ai에서 바로 받아져요.',
      '링크는 24시간 동안만 열리고, 한 번 열면 닫힐 수 있어요. 받기가 끝날 때까지 창을 닫지 마세요.',
      '모바일 앱에서는 신청할 수 없어요.',
      '학교·회사 계정은 관리자가 허용해야 버튼이 보여요.',
      '메일은 영어로 와요. 안 보이면 스팸함도 확인해 주세요.',
      '대화에 올렸던 파일 내용은 내보내기에 들어 있지 않아요.',
      '링크가 열리지 않으면 1번부터 다시 신청해 주세요.',
    ],
    checkedAt: '2026년 11월 2일',
    officialUrl:
      'https://support.claude.com/en/articles/9450526-export-your-claude-data',
  },
  // 2026-12-02 한국어 계정 테이크아웃 화면·메일·실제 파일로 확인(형식 기본값 HTML, 크기 기본값 2GB)
  gemini: {
    name: 'Gemini',
    summary: 'Google 테이크아웃에서 Gemini 대화 파일을 받는 방법이에요.',
    facts: [
      {
        label: '어디서',
        value: 'PC 브라우저',
        note: 'takeout.google.com에서 해요',
      },
      {
        label: '기다리는 시간',
        value: '몇 분에서 며칠',
        note: '대화가 적으면 금방 와요',
      },
      {
        label: '받는 링크',
        value: '7일 동안',
        note: '지나면 다시 신청해야 해요',
      },
    ],
    steps: [
      {
        title: 'Google 테이크아웃에서 [모두 선택 해제]를 눌러요',
        description: '제품 목록 오른쪽 위에 있어요.',
      },
      {
        title: '[내 활동]만 체크하고 Gemini 앱만 남겨요',
        description: '버튼 글자가 "제품 1개 선택됨"으로 바뀌면 돼요.',
        path: [
          '모든 활동 데이터 포함됨',
          '모두 선택 해제',
          'Gemini 앱',
          '확인',
        ],
      },
      {
        title: '맨 아래 [다음 단계]를 누르고 [내보내기 생성]을 눌러요',
        description: '파일 형식·크기는 기본값 그대로 두면 돼요.',
      },
      {
        title: '메일이 오면 파일을 받아 zip 그대로 올려요',
        description:
          '메일의 [Google 테이크아웃 요청 관리]를 누르고 [다운로드]로 받아요. 여러 개로 나뉘었으면 함께 올려 주세요.',
        mailSubject: 'Google 데이터 다운로드 가능',
      },
    ],
    cautions: [
      '"Workspace의 Gemini"나 "Gemini"가 아니라 "내 활동" 안의 "Gemini 앱"을 골라야 대화가 들어 있어요.',
      '신청하자마자 오는 "Google 데이터 보관처리 요청됨" 메일은 신청 확인이에요. 파일은 다음 메일로 와요.',
      '[보고서 보기]로 받은 파일에는 대화가 없어요. [다운로드]로 받은 zip을 올려 주세요.',
      '"여러 형식"에서 활동 기록을 JSON으로 바꾸면 읽지 못해요. 기본값(HTML)으로 두세요.',
      'Gemini 기록에는 대화 제목이 없어서 첫 질문이 제목이 돼요.',
      '대화에 올렸던 사진·파일은 읽지 않고, 대화 글만 읽어요.',
      '학교·회사 계정은 관리자가 내보내기를 막아 두었을 수 있어요.',
    ],
    checkedAt: '2026년 12월 2일',
    officialUrl: 'https://support.google.com/gemini/answer/16920332?hl=ko',
    officialInKorean: true,
  },
};

// 서비스 바꾸기
const SERVICES = [
  { id: 'chatgpt', name: 'ChatGPT' },
  { id: 'claude', name: 'Claude' },
  { id: 'gemini', name: 'Gemini' },
];

function StepItem({ step, number }: { step: HelpStep; number: number }) {
  return (
    <li className="flex gap-4 border-b border-line py-5 last:border-b-0">
      <span
        aria-hidden="true"
        className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary font-semibold text-on-primary"
      >
        {number}
      </span>
      <div className="flex min-w-0 flex-col gap-2.5">
        <p className="font-semibold text-heading">
          <span className="sr-only">{number}단계. </span>
          {step.title}
        </p>
        {step.description && (
          <p className="text-body leading-relaxed text-ink-soft">
            {step.description}
          </p>
        )}
        {step.path && (
          <p className="flex flex-wrap items-center gap-1.5 text-body">
            {step.path.map((item, index) => {
              const last = index === step.path!.length - 1;
              return (
                <span key={item} className="flex items-center gap-1.5">
                  {index > 0 && (
                    <ChevronRight
                      size={14}
                      className="text-ink-muted"
                      aria-hidden="true"
                    />
                  )}
                  <span
                    className={cn(
                      'rounded-lg px-2.5 py-1 font-medium',
                      last
                        ? 'bg-primary font-semibold text-on-primary'
                        : 'bg-surface-muted text-heading',
                    )}
                  >
                    {item}
                  </span>
                </span>
              );
            })}
          </p>
        )}
        {step.mailSubject && (
          <p className="rounded-lg border border-line-strong px-3.5 py-2.5 text-body font-medium text-heading">
            메일 제목 · {step.mailSubject}
          </p>
        )}
      </div>
    </li>
  );
}

function ExportHelpPage() {
  const { service = '' } = useParams();
  const help = Object.hasOwn(EXPORT_HELP, service)
    ? EXPORT_HELP[service]
    : undefined;
  if (!help) return <NotFoundPage />;

  return (
    <SubPage
      narrow="reading"
      title={`${help.name} 대화 내보내기`}
      description={help.summary}
    >
      <div className="-mt-4 flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/analysis/import"
          className="inline-flex items-center gap-1 text-body font-medium text-ink-soft hover:text-primary"
        >
          <ArrowLeft size={16} aria-hidden="true" />
          대화 가져오기
        </Link>
        <nav
          aria-label="AI 서비스 고르기"
          className="flex gap-1 rounded-xl border border-line-strong bg-surface-raised p-1"
        >
          {SERVICES.map(({ id, name }) =>
            id === service ? (
              <span
                key={id}
                aria-current="page"
                className="rounded-lg bg-primary px-4 py-1.5 text-body font-semibold text-on-primary"
              >
                {name}
              </span>
            ) : (
              <Link
                key={id}
                to={`/analysis/import/help/${id}`}
                className="rounded-lg px-4 py-1.5 text-body font-medium text-ink-soft hover:text-primary"
              >
                {name}
              </Link>
            ),
          )}
        </nav>
      </div>

      <div className="flex flex-col gap-10">
        <section aria-labelledby="help-before" className="flex flex-col gap-3">
          <h2 id="help-before" className="text-lg font-semibold text-heading">
            시작하기 전에
          </h2>
          <ul className="grid gap-3 sm:grid-cols-3">
            {help.facts.map((fact) => (
              <li
                key={fact.label}
                className="flex flex-col gap-1.5 rounded-xl border border-line bg-surface-muted p-4"
              >
                <span className="text-caption font-semibold text-ink-soft">
                  {fact.label}
                </span>
                <span className="font-semibold text-heading">{fact.value}</span>
                <span className="text-caption text-ink-soft">{fact.note}</span>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="help-steps" className="flex flex-col gap-3">
          <h2 id="help-steps" className="text-lg font-semibold text-heading">
            받는 순서
          </h2>
          <Card className="px-5 md:px-6">
            <ol>
              {help.steps.map((step, index) => (
                <StepItem key={step.title} step={step} number={index + 1} />
              ))}
            </ol>
          </Card>
          <Button to="/analysis/import" size="lg" className="mt-2">
            받은 파일 올리러 가기
          </Button>
        </section>

        <section aria-labelledby="help-caution" className="flex flex-col gap-3">
          <h2 id="help-caution" className="text-lg font-semibold text-heading">
            주의할 점
          </h2>
          <ul className="flex list-disc flex-col gap-2 rounded-xl border border-line-strong py-4 pr-4 pl-9 text-body leading-relaxed text-ink-soft">
            {help.cautions.map((caution) => (
              <li key={caution}>{caution}</li>
            ))}
          </ul>
        </section>

        <Notice icon={Lock} iconClassName="text-primary">
          <p>
            원본 파일은 서버로 보내지 않아요. 내가 고른 대화만 개인정보를 가린
            뒤 보내요.
          </p>
        </Notice>

        <footer className="flex flex-col gap-1.5 border-t border-line pt-5 text-caption text-ink-soft">
          <p className="font-semibold">마지막 확인 · {help.checkedAt}</p>
          <p className="leading-relaxed">
            화면이 다르게 보이면{' '}
            <a
              href={help.officialUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-primary hover:underline"
            >
              {help.name} 공식 도움말({help.officialInKorean ? '' : '영어, '}새
              탭)
            </a>
            을 확인해 주세요.
          </p>
        </footer>
      </div>
    </SubPage>
  );
}

export default ExportHelpPage;
