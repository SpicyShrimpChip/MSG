import { useId } from 'react';

interface LogoMarkProps {
  className?: string;
}

// 로고 원본은 docs/brand/(구성·색은 그 README). 모양을 바꾸면 docs/brand/와 public/favicon.svg도 같이 고친다.
const BIG_QUOTE =
  'M120.9 304.2A129.9 129.9 0 1 1 315.7 191.8A259.7 259.7 0 0 1 83.2 450.1A285.7 285.7 0 0 0 120.9 304.2Z';
const SMALL_QUOTE =
  'M307.9 331.8A98.7 98.7 0 1 1 456 246.3A197.4 197.4 0 0 1 279.2 442.6A217.1 217.1 0 0 0 307.9 331.8Z';

// MSG 로고 표시: 큰 따옴표(나)와 작은 따옴표(AI)가 겹친 대화 = 인용한 근거.
// 큰 따옴표는 글자색(heading), 작은 따옴표는 클래식 블루(logo)라 화면 모드에 따라 같이 바뀐다.
// 작은 따옴표 둘레만큼 큰 따옴표를 틈으로 비운다(mask). 한 화면에 여러 개 그려도 id가 겹치지 않게 useId를 쓴다.
function LogoMark({ className = 'size-8' }: LogoMarkProps) {
  const maskId = `logo-gap-${useId()}`;
  return (
    <svg viewBox="0 0 512 512" aria-hidden="true" className={className}>
      <defs>
        <mask
          id={maskId}
          maskUnits="userSpaceOnUse"
          x="0"
          y="0"
          width="512"
          height="512"
        >
          <rect width="512" height="512" fill="white" />
          <path
            d={SMALL_QUOTE}
            fill="black"
            stroke="black"
            strokeWidth="28.6"
            strokeLinejoin="round"
          />
        </mask>
      </defs>
      <path d={BIG_QUOTE} mask={`url(#${maskId})`} className="fill-heading" />
      <path d={SMALL_QUOTE} className="fill-logo" />
    </svg>
  );
}

export default LogoMark;
