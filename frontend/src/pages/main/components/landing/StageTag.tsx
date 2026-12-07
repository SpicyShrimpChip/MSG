import {
  CircleAlert,
  CircleCheck,
  CircleHelp,
  Contrast,
  type LucideIcon,
} from 'lucide-react';
import type { ReactNode } from 'react';

// 예시 카드의 단계·판단 표시. 색과 아이콘은 앱의 숙련도(MasteryMeter)·판단(UnderstandingBadge)과 같다.
// weak = 보완 필요·이해 부족, mid = 보통·부분 이해, strong = 강점·이해, none = 근거 부족
export type Tone = 'weak' | 'mid' | 'strong' | 'none';

const ICON: Record<Tone, LucideIcon> = {
  weak: CircleAlert,
  mid: Contrast,
  strong: CircleCheck,
  none: CircleHelp,
};
const FILLED: Record<Tone, number> = { weak: 1, mid: 2, strong: 3, none: 0 };

// 아이콘 + 이름. 색만으로 뜻을 전하지 않게 늘 둘을 같이 쓴다
export function StageTag({
  tone,
  size = 14,
  children,
}: {
  tone: Tone;
  size?: number;
  children: ReactNode;
}) {
  const Icon = ICON[tone];
  return (
    <span className={`stg ${tone}`}>
      <Icon size={size} aria-hidden="true" />
      {children}
    </span>
  );
}

// 세 칸 단계 막대. 숫자 점수 없이 칸 수와 색으로만 보여 준다
export function StageBar({ tone }: { tone: Tone }) {
  return (
    <div className={`seg ${tone}`} aria-hidden="true">
      {[0, 1, 2].map((index) => (
        <i key={index} className={index < FILLED[tone] ? 'f' : undefined} />
      ))}
    </div>
  );
}
