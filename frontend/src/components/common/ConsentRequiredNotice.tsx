import { ShieldCheck } from 'lucide-react';
import { useMe } from '@/hooks';
import Button from './Button';
import Notice from './Notice';

// 선택 동의 두 가지. 마이페이지의 각 동의 칸 id로 바로 내려간다(MyPage가 주소의 #id를 보고 스크롤)
const CONSENTS = {
  analysis: {
    title: 'AI 대화 분석 동의가 꺼져 있어요',
    path: '/mypage#mypage-ai-consent',
  },
  quiz: {
    title: 'AI 퀴즈 처리 동의가 꺼져 있어요',
    path: '/mypage#mypage-ai-quiz-consent',
  },
} as const;

type ConsentKind = keyof typeof CONSENTS;

// 화면마다 "동의하지 않으면 여기서 무엇을 못 하는지" 한두 문장
const CONSENT_DETAIL = {
  dashboard:
    '동의해야 AI와 공부한 대화를 가져와 분석할 수 있어요. 가입할 때 선택 항목이라 건너뛰었을 수 있어요. 학습자료와 퀴즈는 이 동의 없이도 쓸 수 있어요.',
  import:
    '동의해야 대화를 보낼 수 있어요. 파일 읽기와 개인정보 가리기는 지금도 해 볼 수 있어요.',
  materialUpload:
    '자료는 올릴 수 있지만, 올린 자료로 요약·핵심 개념·퀴즈를 만들려면 동의가 필요해요. 가입할 때 선택 항목이라 건너뛰었을 수 있어요.',
  materialDetail:
    '동의해야 이 자료로 요약·핵심 개념·퀴즈를 만들 수 있어요. 지금은 올린 파일을 보관만 해요.',
  quizCreate:
    '동의해야 AI로 퀴즈를 만들 수 있어요(AI 대화 분석 동의와 별도예요).',
  quizSolve:
    '객관식은 그대로 채점되지만, 주관식·서술형 답은 동의해야 AI로 채점해요. 동의 전에 낸 답은 채점 대기로 남고, 동의한 뒤 다시 채점할 수 있어요.',
  assessment: '동의해야 사전·사후평가 문제를 만들 수 있어요.',
  curriculum:
    '동의해야 사전 테스트·확인 퀴즈·사후 평가를 만들 수 있어요. 핵심 개념 공부와 학습 완료 기록은 지금도 할 수 있어요.',
} as const;

/**
 * 선택 동의가 꺼져 있으면 화면 맨 위에서 알려 준다(서버는 동의 없이 외부 AI로 보내지 않는다, 403).
 * 동의하지 않으면 그 기능을 쓸 수 없는데 고장으로 착각하지 않게, 동의가 필요한 화면마다 같은 모양으로 둔다.
 * 체험 중이거나 내 정보를 아직 못 받았으면 보여 주지 않는다
 */
function ConsentRequiredNotice({
  kind,
  where,
}: {
  kind: ConsentKind;
  where: keyof typeof CONSENT_DETAIL;
}) {
  const { data: me } = useMe();
  if (!me) return null;
  const consented =
    kind === 'analysis' ? me.aiAnalysisConsent : me.aiQuizConsent;
  if (consented) return null;
  const consent = CONSENTS[kind];
  return (
    <Notice icon={ShieldCheck} iconClassName="text-primary">
      <p className="font-semibold text-heading">{consent.title}</p>
      <p>{CONSENT_DETAIL[where]}</p>
      <Button to={consent.path} variant="secondary" className="mt-3 self-start">
        마이페이지에서 동의하기
      </Button>
    </Notice>
  );
}

export default ConsentRequiredNotice;
