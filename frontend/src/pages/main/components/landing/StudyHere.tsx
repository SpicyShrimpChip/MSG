import {
  useEffect,
  useId,
  useRef,
  useState,
  type ComponentType,
  type KeyboardEvent,
} from 'react';
import { FileText, ListChecks, MessagesSquare } from 'lucide-react';
import { detailEnd } from '../../detailEnd';
import { stuckScroll, TAB_BUILD, TAB_SPAN, tabScrollY } from '../../studyTabs';
import ExampleNote from './ExampleNote';
import { SHOW_CHATBOT } from './landingFeatures';

const ALL_TOOLS = [
  {
    id: 'sum',
    name: '요약',
    desc: '문장마다 자료의 어디에서 왔는지 표시해요.',
    Icon: FileText,
  },
  {
    id: 'quiz',
    name: '퀴즈',
    desc: '헷갈린 지점을 그대로 물어요.',
    Icon: ListChecks,
  },
  {
    id: 'bot',
    name: '챗봇',
    desc: '내 자료와 기록을 아는 채로 답해요.',
    Icon: MessagesSquare,
  },
] as const;

type ToolId = (typeof ALL_TOOLS)[number]['id'];
// 화면에 보이는 탭(챗봇은 스위치가 꺼져 있으면 뺀다. 예시 패널 코드는 그대로 둔다)
const TOOLS = SHOW_CHATBOT
  ? ALL_TOOLS
  : ALL_TOOLS.filter((tool) => tool.id !== 'bot');

function SummaryPanel() {
  return (
    <>
      <div className="sum">
        <h4>빛을 섞을 때와 물감을 섞을 때</h4>
        <p>
          빛은 빨강·초록·파랑을 섞을수록 밝아지고, 셋을 다 섞으면 흰색이 돼요.
          <sup>1</sup>
        </p>
        <p>
          물감과 잉크는 섞을수록 어두워져요. 인쇄에는 청록·자홍·노랑을 써요.
          <sup>2</sup>
        </p>
      </div>
      <p className="src">1 내 필기 3쪽 · 2 내 필기 5쪽</p>
      <div className="cite">
        <small>1 · 내 필기 3쪽에서</small>
        <p>빛의 삼원색 — 빨강·초록·파랑. 섞을수록 밝아짐, 다 섞으면 흰색</p>
      </div>
      <div className="cite two2">
        <small>2 · 내 필기 5쪽에서</small>
        <p>
          색의 삼원색 — <mark>청록·자홍·노랑.</mark> 섞을수록 어두워짐. 검정
          잉크는 따로 씀
        </p>
      </div>
    </>
  );
}

function QuizPanel() {
  return (
    <>
      <p className="tq2">빨강 빛과 초록 빛을 섞으면 무슨 색이 될까?</p>
      <div className="qz">
        <span>갈색</span>
        <span className="sel">노랑</span>
        <span>보라</span>
      </div>
      <p className="qfb">
        <b>맞았어요.</b> 갈색처럼 어두워지는 건 물감을 섞을 때예요.
      </p>
    </>
  );
}

function BotPanel() {
  return (
    <div className="ch">
      <span className="me">셋을 다 섞으면 왜 흰색이야?</span>
      <span className="ai">
        세 빛이 한꺼번에 눈에 들어오면 흰색으로 보여요. 내 필기 3쪽에도 &quot;다
        섞으면 흰색&quot;이라고 적혀 있어요.
      </span>
      <span className="me">프린터에는 왜 검정 잉크가 따로 있어?</span>
      <span className="ai">
        세 잉크를 섞어도 진한 검정이 잘 안 나와서 검정을 따로 써요. 내 필기
        5쪽에 적혀 있어요.
      </span>
    </div>
  );
}

const PANELS: Record<ToolId, ComponentType> = {
  sum: SummaryPanel,
  quiz: QuizPanel,
  bot: BotPanel,
};

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

// 9. "헷갈린 개념은 요약과 퀴즈로 공부해요." 요약·퀴즈·챗봇을 한꺼번에 깔지 않고 탭으로 하나씩 보여 준다.
// 왼쪽 목록이 탭이고, 위아래·좌우 화살표로 옮긴다. 패널은 한 칸에 겹쳐 두어 탭을 바꿔도 구역 높이가 변하지 않게 한다.
// - 넓은 화면·움직임 켜짐(linked): 구역이 화면에 붙박이고 더 내린 만큼 탭이 요약 → 퀴즈 → 챗봇으로 넘어간다(studyTabs.ts).
//   고른 탭 아래 막대가 다음 탭까지 남은 양을 보여 주고, 퀴즈·챗봇 패널의 세부도 내린 만큼 나온다.
//   탭을 누르거나 화살표로 옮기면 그 탭 자리로 스크롤한다(스크롤 위치와 고른 탭이 늘 같다)
// - 그 밖에는 시간으로 넘기지 않는다(읽는 중에 바뀌면 놓친다). 누른 탭만 바뀐다
function StudyHere({ linked = false }: { linked?: boolean }) {
  const baseId = useId();
  const [selected, setSelected] = useState<ToolId>('sum');
  // 사용자가 탭을 바꾼 뒤에만 패널 등장 움직임을 재생한다(처음 나타날 때는 구역 움직임이 맡는다)
  const [switched, setSwitched] = useState(false);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const sectionRef = useRef<HTMLElement>(null);
  const roomRef = useRef<HTMLDivElement>(null);
  // 탭을 눌러(또는 화살표로) 그 자리로 스크롤하는 동안 지나가는 탭을 고르지 않게 목표 탭을 기억한다
  const targetRef = useRef<number | null>(null);
  const targetTimer = useRef(0);
  const select = (index: number) => {
    const section = sectionRef.current;
    if (linked && section) {
      targetRef.current = index;
      setSelected(TOOLS[index].id);
      setSwitched(true);
      window.scrollTo({ top: tabScrollY(section, index), behavior: 'smooth' });
      // 도착하지 못하고 끝나도(사용자가 다른 곳으로 스크롤) 잠시 뒤에는 스크롤 위치를 다시 따른다
      window.clearTimeout(targetTimer.current);
      targetTimer.current = window.setTimeout(() => {
        targetRef.current = null;
        window.dispatchEvent(new Event('scroll'));
      }, 1500);
      return;
    }
    const id = TOOLS[index].id;
    if (id === selected) return;
    setSelected(id);
    setSwitched(true);
  };

  const handleKeyDown = (event: KeyboardEvent, index: number) => {
    const offset = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[
      event.key
    ];
    if (!offset) return;
    event.preventDefault();
    const next = (index + offset + TOOLS.length) % TOOLS.length;
    select(next);
    tabRefs.current[next]?.focus({ preventScroll: true });
  };

  // 스크롤 위치로 탭을 고르고, 탭 막대(--tabp)와 퀴즈·챗봇 패널의 세부 시간선(--dt)을 넣는다
  useEffect(() => {
    const section = sectionRef.current;
    const room = roomRef.current;
    if (!linked || !section || !room) return;
    const panels = [...section.querySelectorAll<HTMLElement>('.sp-panel')];
    const tabs = tabRefs.current;
    // 패널 세부가 끝나는 시각. 조각 시각(--dd)은 구역 스크롤 연동이 넣으므로 처음 필요할 때 잰다
    const ends: number[] = [];
    // 지금 고른 탭에서 시작한다(그 뒤로는 스크롤이 정한다)
    let current = tabs.findIndex(
      (tab) => tab?.getAttribute('aria-selected') === 'true',
    );
    let frame = 0;
    const update = () => {
      frame = 0;
      const span = window.innerHeight * TAB_SPAN;
      room.style.height = `${TOOLS.length * span}px`;
      const position = Math.max(0, stuckScroll(section)) / span;
      const index = Math.min(TOOLS.length - 1, Math.floor(position));
      if (targetRef.current === index) targetRef.current = null;
      const shown = targetRef.current ?? index;
      if (shown !== current) {
        current = shown;
        setSelected(TOOLS[shown].id);
        setSwitched(true);
      }
      tabs.forEach((tab, k) =>
        tab?.style.setProperty('--tabp', clamp01(position - k).toFixed(3)),
      );
      panels.forEach((panel, k) => {
        if (k === 0) return;
        ends[k] ||= detailEnd(panel, false);
        const build = clamp01((position - k) / TAB_BUILD);
        panel.style.setProperty('--dt', (build * ends[k]).toFixed(3));
      });
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    schedule();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      window.cancelAnimationFrame(frame);
      window.clearTimeout(targetTimer.current);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      room.style.removeProperty('height');
      for (const tab of tabs) tab?.style.removeProperty('--tabp');
      for (const panel of panels) panel.style.removeProperty('--dt');
    };
  }, [linked]);

  return (
    <section
      ref={sectionRef}
      className="sec"
      data-area="study"
      data-tabs={linked ? TOOLS.length : undefined}
    >
      <div className="sp-stick">
        <div className="head">
          <h2 className="h2">
            <span>헷갈린 개념은</span>요약과 퀴즈로 공부해요
          </h2>
        </div>
        <div className="sp" data-switched={switched || undefined}>
          <div role="tablist" aria-label="공부 도구" className="sp-tabs">
            {TOOLS.map((tool, index) => (
              <button
                key={tool.id}
                ref={(element) => {
                  tabRefs.current[index] = element;
                }}
                type="button"
                role="tab"
                id={`${baseId}-tab-${tool.id}`}
                aria-selected={tool.id === selected}
                aria-controls={`${baseId}-panel-${tool.id}`}
                tabIndex={tool.id === selected ? 0 : -1}
                onClick={() => select(index)}
                onKeyDown={(event) => handleKeyDown(event, index)}
              >
                <tool.Icon size={18} aria-hidden="true" />
                <b>{tool.name}</b>
                <span>{tool.desc}</span>
              </button>
            ))}
          </div>
          <div className="sp-panels">
            {TOOLS.map((tool) => {
              const Panel = PANELS[tool.id];
              const on = tool.id === selected;
              return (
                <div
                  key={tool.id}
                  role="tabpanel"
                  id={`${baseId}-panel-${tool.id}`}
                  aria-labelledby={`${baseId}-tab-${tool.id}`}
                  className="card sp-panel"
                  data-on={on || undefined}
                  // 겹쳐 둔 다른 패널은 보이지 않게 하고 화면 낭독기·키보드에서도 뺀다
                  inert={!on}
                >
                  <p className="sp-lead" aria-hidden="true">
                    <b>{tool.name}.</b> {tool.desc}
                  </p>
                  <Panel />
                </div>
              );
            })}
          </div>
        </div>
        <ExampleNote
          screen={SHOW_CHATBOT ? '요약, 퀴즈, 챗봇' : '요약, 퀴즈'}
        />
      </div>
      {/* 붙박인 동안 탭을 넘길 스크롤 길이(넓은 화면에서만, 높이는 위 효과가 넣는다) */}
      {linked && <div ref={roomRef} className="sp-room" aria-hidden="true" />}
    </section>
  );
}

export default StudyHere;
