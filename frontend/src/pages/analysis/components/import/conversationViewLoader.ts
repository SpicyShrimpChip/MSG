import type ConversationView from './ConversationView';

// 대화 보기(ConversationView)는 마크다운 해석기(react-markdown·remark-gfm)를 같이 불러와 크다.
// 가져오기 화면 첫 묶음에서 빼고, 대화를 고르는 단계가 열릴 때 미리 받아 둔다(LazyConversationView)

type ConversationViewComponent = typeof ConversationView;

// 다 받은 뒤의 컴포넌트. 받아 둔 뒤 처음 그릴 때 기다림 없이 바로 그리려고 따로 둔다
let loaded: ConversationViewComponent | null = null;
let pending: Promise<ConversationViewComponent> | null = null;

export function loadConversationView(): Promise<ConversationViewComponent> {
  pending ??= import('./ConversationView').then(
    (module) => (loaded = module.default),
    (error: unknown) => {
      // 받지 못했으면 다음에 다시 시도한다
      pending = null;
      throw error;
    },
  );
  return pending;
}

export const loadedConversationView = () => loaded;
