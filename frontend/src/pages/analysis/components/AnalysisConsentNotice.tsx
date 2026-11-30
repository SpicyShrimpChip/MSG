import { ShieldCheck } from 'lucide-react';
import { Button, Notice } from '@/components';
import { useMe } from '@/hooks';

// 이 버튼이 가리키는 마이페이지 칸 (MyPage의 AiConsentSection이 이 주소로 오면 그 칸으로 내려간다)
export const AI_CONSENT_PATH = '/mypage#mypage-ai-consent';

const DETAIL = {
  dashboard:
    '동의해야 AI와 공부한 대화를 가져와 분석할 수 있어요. 가입할 때 선택 항목이라 건너뛰었을 수 있어요. 학습자료와 퀴즈는 동의하지 않아도 쓸 수 있어요.',
  import:
    '동의해야 대화를 보낼 수 있어요. 파일 읽기와 개인정보 가리기는 지금도 해 볼 수 있어요.',
} as const;

// AI 대화 분석 동의가 꺼져 있으면 화면 맨 위에서 알려 준다(서버는 동의 없이 대화를 받거나 분석하지 않는다, 403).
// 체험 중이거나 내 정보를 아직 못 받았으면 보여 주지 않는다
function AnalysisConsentNotice({ where }: { where: keyof typeof DETAIL }) {
  const { data: me } = useMe();
  if (!me || me.aiAnalysisConsent) return null;
  return (
    <Notice icon={ShieldCheck} iconClassName="text-primary">
      <p className="font-semibold text-heading">
        AI 대화 분석 동의가 꺼져 있어요
      </p>
      <p>{DETAIL[where]}</p>
      <Button
        to={AI_CONSENT_PATH}
        variant="secondary"
        className="mt-3 self-start"
      >
        마이페이지에서 동의하기
      </Button>
    </Notice>
  );
}

export default AnalysisConsentNotice;
