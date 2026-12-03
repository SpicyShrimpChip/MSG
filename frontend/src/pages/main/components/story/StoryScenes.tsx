import type { ReactNode } from 'react';
import { Check, FileText, Lock } from 'lucide-react';
import { AiNote, Chip, LevelBadge } from '@/components';
import MasteryMeter from '@/pages/analysis/components/MasteryMeter';
import type { MasteryStage } from '@/types';
import { cn } from '@/utils';
import { Dim, MaskSwap, Reveal, SlotItem } from './SceneMotion';

// 스크롤 소개의 오른쪽 장면들 (브라우저 창 틀 안에 들어간다). 모두 화면 소개용 예시라서 끝에 "예시" 표시를 붙인다
// (실제 사용자 데이터가 아니고, 누구나 배운 한국사 조선 후기 세금 제도로 한 사람의 흐름을 보여 준다).
// 장면이 들어오면 안의 요소가 차례로 나타난다 (SceneMotion)

function Caption({ delay, children }: { delay: number; children: ReactNode }) {
  return (
    <Reveal as="p" delay={delay} className="text-caption text-ink-muted">
      {children}
    </Reveal>
  );
}

const SAMPLE_CONVERSATIONS = [
  { title: '대동법이랑 균역법 맨날 헷갈려', keyword: '대동법' },
  { title: '균역법은 뭘 줄여 준 거야?', keyword: '균역법' },
  { title: '삼정의 문란 쉽게 설명해 줘', keyword: '삼정' },
];

export function ImportScene() {
  return (
    <div className="flex flex-col gap-4">
      <Reveal
        delay={0.08}
        className="flex items-center gap-3 rounded-xl border border-dashed border-line-strong px-4 py-3"
      >
        <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
          <FileText size={18} aria-hidden="true" />
        </span>
        <span className="min-w-0">
          <span className="block text-body font-semibold text-heading">
            conversations.json
          </span>
          <span className="text-caption text-ink-muted">
            ChatGPT 내보내기 · 내 브라우저에서 읽는 중
          </span>
        </span>
      </Reveal>
      <ul className="flex flex-col gap-2">
        {SAMPLE_CONVERSATIONS.map((conversation, index) => (
          <Reveal
            as="li"
            key={conversation.title}
            delay={0.22 + index * 0.1}
            className="flex items-center gap-3 rounded-xl border border-line px-3.5 py-3"
          >
            <Reveal
              as="span"
              effect="pop"
              delay={0.52 + index * 0.12}
              className="flex size-5 shrink-0 items-center justify-center rounded-md bg-primary text-on-primary"
            >
              <Check size={12} strokeWidth={3.5} aria-label="선택함" />
            </Reveal>
            <span className="min-w-0 flex-1 truncate text-body text-heading">
              {conversation.title}
            </span>
            <Chip tone="primary" className="shrink-0">
              {conversation.keyword}
            </Chip>
          </Reveal>
        ))}
        <Reveal
          as="li"
          delay={0.52}
          className="flex items-center gap-3 rounded-xl bg-surface-muted px-3.5 py-3"
        >
          <span
            className="size-5 shrink-0 rounded-md border-[1.5px] border-line-strong"
            aria-label="선택 안 함"
          />
          <Dim delay={0.9} className="min-w-0 flex-1 text-body text-ink-soft">
            주말 여행 일정 짜 줘
          </Dim>
          <Dim delay={0.9} className="text-caption text-ink-muted">
            학습과 관련 없음
          </Dim>
        </Reveal>
      </ul>
      <Caption delay={1}>
        예시 · 대화 214개 중 키워드에 맞는 12개를 골랐어요
      </Caption>
    </div>
  );
}

export function MaskScene() {
  return (
    <div className="flex flex-col gap-4.5">
      <Reveal
        as="p"
        delay={0.08}
        className="flex items-center gap-2 text-caption font-semibold text-ink-muted"
      >
        <Lock size={14} aria-hidden="true" />내 브라우저에서 가리는 중
      </Reveal>
      <Reveal delay={0.16} className="flex items-start gap-3">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary-pill text-caption font-semibold text-heading">
          나
        </span>
        <p className="flex-1 rounded-tl-sm rounded-tr-2xl rounded-b-2xl bg-surface-muted px-4.5 py-4 leading-loose text-heading">
          {/* 줄을 미리 나눠 둔다: 긴 원래 글자가 짧은 표시로 바뀌어도 줄바꿈 자리가 바뀌지 않게 */}
          <span className="block">
            스터디 신청은{' '}
            <MaskSwap
              original="student@example.com"
              masked="[이메일]"
              delay={0.65}
            />
            으로 했고,
          </span>
          <span className="block">
            스터디장 번호는{' '}
            <MaskSwap
              original="010-0000-0000"
              masked="[전화번호]"
              delay={1.1}
            />
            이야.
          </span>
          <span className="block">그런데 균역법은 뭘 줄여 준 거야?</span>
        </p>
      </Reveal>
      <div className="flex flex-wrap gap-2 pl-11">
        <Reveal as="span" delay={1.65}>
          <Chip tone="primary">이메일 1개 가림</Chip>
        </Reveal>
        <Reveal as="span" delay={1.75}>
          <Chip tone="primary">전화번호 1개 가림</Chip>
        </Reveal>
        <Reveal as="span" delay={1.85}>
          <Chip>원본 파일은 보내지 않아요</Chip>
        </Reveal>
      </div>
      <div className="pl-11">
        <Caption delay={1.95}>예시 화면이에요</Caption>
      </div>
    </div>
  );
}

// 대시보드처럼 숫자 점수 없이 숙련도 단계만 보여 준다 (근거가 모자란 개념은 "근거 부족")
const SAMPLE_MASTERY: { name: string; level: MasteryStage }[] = [
  { name: '공납과 방납', level: 'strong' },
  { name: '영정법', level: 'normal' },
  { name: '삼정의 문란', level: 'insufficient_evidence' },
  { name: '대동법', level: 'needs_work' },
  { name: '균역법', level: 'needs_work' },
];

export function MasteryScene() {
  return (
    <div className="flex flex-col gap-4.5">
      <Reveal
        delay={0.08}
        className="flex flex-wrap items-baseline justify-between gap-2"
      >
        <p className="text-lg font-semibold text-heading">개념별 숙련도</p>
        <p className="text-caption text-ink-muted">
          한국사 · 대화 9건 · 퀴즈 22문제
        </p>
      </Reveal>
      <ul className="flex flex-col divide-y divide-line">
        {SAMPLE_MASTERY.map((concept, index) => (
          <Reveal
            as="li"
            key={concept.name}
            delay={0.16 + index * 0.1}
            className="flex flex-wrap items-center justify-between gap-2 py-3 text-body"
          >
            <span className="font-medium text-heading">{concept.name}</span>
            <Reveal as="span" effect="pop" delay={0.5 + index * 0.12}>
              <MasteryMeter level={concept.level} size="lg" />
            </Reveal>
          </Reveal>
        ))}
      </ul>
      <Caption delay={1.3}>
        예시 · 퀴즈와 대화를 정해진 규칙으로 계산해 단계로 보여 줘요
      </Caption>
    </div>
  );
}

const SAMPLE_EVIDENCE = [
  {
    date: '10/21',
    source: '대화',
    summary: '균역법을 "특산물 대신 쌀로 내는 제도"라고 설명했다가 다시 질문함',
  },
  { date: '10/22', source: '퀴즈', summary: '2문제 모두 오답' },
];
const SAMPLE_MODELS = ['GPT', 'Claude', 'Gemini'];

export function EvidenceScene() {
  return (
    <div className="flex flex-col gap-3.5">
      <Reveal delay={0.08} className="flex items-center justify-between gap-2">
        <p className="text-lg font-semibold text-heading">균역법</p>
        <LevelBadge level="weakness" />
      </Reveal>
      {/* 세 모델이 같은 기준으로 따로 판단한 결과를 나란히 둔다 (정확도가 아니라 몇 개가 같은지만) */}
      <Reveal
        delay={0.14}
        className="flex flex-wrap items-center gap-1.5 rounded-xl bg-surface-muted px-3.5 py-2"
      >
        {SAMPLE_MODELS.map((model) => (
          <Chip key={model} className="shrink-0">
            {model}
          </Chip>
        ))}
        <span className="text-caption text-ink-soft">
          모두 이해 부족 · 3개 모두 같음
        </span>
      </Reveal>
      <Reveal
        as="p"
        delay={0.16}
        className="text-caption font-semibold text-ink-muted"
      >
        이 기록을 보고 판단했어요
      </Reveal>
      {/* 날짜별 기록을 세로 선 위에 점으로 잇는다 */}
      <ol className="ml-1 border-l-2 border-line">
        {SAMPLE_EVIDENCE.map((evidence, index) => (
          <Reveal
            as="li"
            key={evidence.date}
            delay={0.3 + index * 0.18}
            className="relative flex items-start gap-3 py-1.5 pl-4 text-body text-ink"
          >
            <span
              aria-hidden="true"
              className="absolute top-2.5 -left-[7px] size-3 rounded-full border-2 border-primary bg-surface-raised"
            />
            <span className="w-10 shrink-0 pt-0.5 text-caption text-ink-muted">
              {evidence.date}
            </span>
            <Chip className="shrink-0">{evidence.source}</Chip>
            <span>{evidence.summary}</span>
          </Reveal>
        ))}
      </ol>
      <Reveal delay={0.8}>
        <AiNote title="이렇게 판단한 이유">
          균역법(군포를 2필에서 1필로 줄임)과 대동법(특산물 대신 쌀로 냄)을 바꿔
          기억하고 있어요. 대화와 퀴즈에서 같은 부분이 두 번 막혔어요.
        </AiNote>
      </Reveal>
      <Caption delay={0.95}>
        예시 · 단계는 규칙 코드가, 설명은 AI가 써요
      </Caption>
    </div>
  );
}

// from: 처음 섞여 있던 자리, 배열 순서가 추천 순서다
const SAMPLE_ORDER = [
  { name: '대동법', action: '핵심 개념 → 확인 퀴즈', from: 2 },
  { name: '균역법', action: '퀴즈 다시 풀기', from: 0 },
  { name: '삼정의 문란', action: '확인 퀴즈로 근거 쌓기', from: 1 },
];
// 한 칸 높이(h-14 = 56px) + 칸 사이(10px)
const ORDER_SLOT = 66;

export function OrderScene() {
  return (
    <div className="flex flex-col gap-4">
      <Reveal delay={0.08} className="flex items-center justify-between gap-2">
        <p className="text-lg font-semibold text-heading">추천 학습 순서</p>
        <Reveal
          as="span"
          delay={1.3}
          className="text-caption font-semibold text-primary"
        >
          순서를 다시 짰어요
        </Reveal>
      </Reveal>
      <ol
        className="relative"
        style={{ height: ORDER_SLOT * SAMPLE_ORDER.length - 10 }}
      >
        {SAMPLE_ORDER.map((item, index) => (
          <SlotItem
            key={item.name}
            from={item.from}
            to={index}
            slotHeight={ORDER_SLOT}
            delay={0.45}
            className={cn(
              'absolute inset-x-0 top-0 flex h-14 items-center gap-3 rounded-2xl border px-4',
              index === 0
                ? 'border-primary-pill bg-primary-soft'
                : 'border-line bg-surface-raised',
            )}
          >
            <Reveal
              as="span"
              effect="pop"
              delay={1.2 + index * 0.08}
              className={cn(
                'flex size-7 shrink-0 items-center justify-center rounded-full text-caption font-semibold',
                index === 0
                  ? 'bg-primary text-on-primary'
                  : 'bg-primary-pill text-heading',
              )}
            >
              {index + 1}
            </Reveal>
            <span className="flex-1 font-semibold text-heading">
              {item.name}
            </span>
            <span className="text-caption text-ink-soft">{item.action}</span>
          </SlotItem>
        ))}
      </ol>
      <Reveal delay={1.5}>
        <AiNote title="이 순서인 이유">
          두 제도 모두 백성의 세금 부담을 줄인 개혁이라 헷갈리기 쉬워요.
          대동법이 무엇을 바꿨는지 먼저 정리하고 균역법과 비교하면 구분이
          쉬워요. 삼정의 문란은 이 제도들이 흐트러진 결과라 마지막에 봐요.
        </AiNote>
      </Reveal>
    </div>
  );
}

// 사전평가(주황)와 사후평가(파랑) 정답 비율. 대시보드 맨 위 비교 그래프와 같은 색이다
const SAMPLE_CHECK = [
  { name: '대동법', pre: 33, post: 83, stage: 'normal' as MasteryStage },
  { name: '균역법', pre: 25, post: 50, stage: 'needs_work' as MasteryStage },
];

function CheckBar({
  value,
  tone,
  delay,
}: {
  value: number;
  tone: 'pre' | 'post';
  delay: number;
}) {
  return (
    <span className="flex items-center gap-2">
      <span className="w-8 shrink-0 text-caption text-ink-muted">
        {tone === 'pre' ? '사전' : '사후'}
      </span>
      <span className="h-2 flex-1 overflow-hidden rounded-full bg-surface-muted">
        <span className="block h-full" style={{ width: `${value}%` }}>
          <Reveal
            as="span"
            delay={delay}
            className={cn(
              'block h-full rounded-full',
              tone === 'pre' ? 'bg-chart-pre' : 'bg-chart-post',
            )}
          >
            {null}
          </Reveal>
        </span>
      </span>
      <span className="w-10 shrink-0 text-right text-caption font-semibold text-heading">
        {value}%
      </span>
    </span>
  );
}

export function CheckScene() {
  return (
    <div className="flex flex-col gap-4">
      <Reveal delay={0.08} className="flex items-center justify-between gap-2">
        <p className="text-lg font-semibold text-heading">사전·사후평가 비교</p>
        <span className="text-caption text-ink-muted">
          같은 개념·같은 난이도
        </span>
      </Reveal>
      <ul className="flex flex-col gap-4">
        {SAMPLE_CHECK.map((concept, index) => (
          <Reveal
            as="li"
            key={concept.name}
            delay={0.2 + index * 0.2}
            className="flex flex-col gap-2 rounded-xl border border-line px-4 py-3"
          >
            <span className="flex flex-wrap items-center justify-between gap-2 text-body">
              <span className="font-semibold text-heading">{concept.name}</span>
              <MasteryMeter level={concept.stage} />
            </span>
            <CheckBar
              value={concept.pre}
              tone="pre"
              delay={0.35 + index * 0.2}
            />
            <CheckBar
              value={concept.post}
              tone="post"
              delay={0.6 + index * 0.2}
            />
            <Reveal
              as="span"
              effect="pop"
              delay={1.1 + index * 0.15}
              className="text-caption font-semibold text-primary"
            >
              {concept.stage === 'normal'
                ? '보완 필요에서 한 단계 올랐어요'
                : '아직 부족해요 · 복습 퀴즈로 이어서'}
            </Reveal>
          </Reveal>
        ))}
      </ul>
      <Caption delay={1.4}>
        예시 · 결과는 다시 숙련도 계산과 공부 순서에 반영돼요
      </Caption>
    </div>
  );
}
