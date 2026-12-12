import type { CSSProperties } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ExternalLink } from 'lucide-react';
// 첫 화면에 실리는 파일이라 묶음(index.ts) 대신 파일을 직접 가져온다 (묶음을 거치면 다른 화면 코드까지 첫 화면에 실린다)
import FeedbackLink from '@/components/common/FeedbackLink';
import { FEEDBACK_URL } from '@/constants';
import { cn } from '@/utils/cn';

// 소스 저장소(공개 레포). 체험 링크로 들어온 사람이 코드·PR 기록으로 바로 갈 수 있게 둔다
const REPOSITORY_URL = 'https://github.com/SpicyShrimpChip/MSG';

// 넓은 화면 오른쪽 아래에 떠 있는 단추 줄(맨 위로 44px, 그 위 의견 단추)이 화면 오른쪽 끝에서 차지하는 폭(여유 포함).
// 앱 화면의 의견 단추는 글자 두 줄 알약(약 190px), 랜딩은 동그라미라 맨 위로 단추와 같은 폭이다
const FLOAT_WIDE = '14.5rem';
const FLOAT_ROUND = '5.5rem';

function Footer() {
  const onLanding = useLocation().pathname === '/';
  const floatWidth = FEEDBACK_URL && !onLanding ? FLOAT_WIDE : FLOAT_ROUND;
  return (
    <footer className="bg-footer print:hidden">
      <div
        // 넓은 화면: 떠 있는 단추 줄은 오른쪽 끝 한 줄만 차지하므로, 아래를 띄우지 않고 그 폭만큼 오른쪽을 비운다.
        // 본문 바깥 여백((100vw - 75rem) / 2)이 그 폭보다 넓으면 비울 것이 없다. 좁은 화면은 링크가 줄바꿈되어 아래를 띄운다
        style={{ '--float-w': floatWidth } as CSSProperties}
        className={cn(
          'mx-auto flex max-w-page flex-wrap justify-between gap-4 px-6 pt-8 pb-20 text-sm text-heading',
          'lg:pr-[max(1.5rem,calc(var(--float-w)_-_max(0px,(100vw_-_75rem)/2)))] lg:pb-8',
        )}
      >
        <div className="flex flex-col gap-1.5">
          <span className="font-semibold">MSG · My Study Guide</span>
          <span>© 2026 Team SSC</span>
        </div>
        <nav
          aria-label="하단 메뉴"
          className="flex flex-wrap items-start gap-5"
        >
          <Link to="/about" className="hover:underline">
            서비스 소개
          </Link>
          <Link to="/terms" className="hover:underline">
            이용약관
          </Link>
          <Link to="/privacy" className="font-semibold hover:underline">
            개인정보 처리방침
          </Link>
          <FeedbackLink className="hover:underline" />
          <a
            href={REPOSITORY_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 hover:underline"
          >
            GitHub
            <ExternalLink size={13} aria-hidden="true" />
            <span className="sr-only">(새 탭에서 열림)</span>
          </a>
        </nav>
      </div>
    </footer>
  );
}

export default Footer;
