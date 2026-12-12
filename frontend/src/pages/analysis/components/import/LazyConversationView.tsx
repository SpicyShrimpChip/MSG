import { useEffect, useState, type ComponentProps } from 'react';
import { Skeleton } from '@/components';
import type ConversationView from './ConversationView';
import {
  loadConversationView,
  loadedConversationView,
} from './conversationViewLoader';

type ConversationViewComponent = typeof ConversationView;

// ConversationView를 필요할 때 불러와 그린다. 이미 받아 두었으면(SelectStep이 열릴 때 미리 받는다) 처음부터 바로 그린다.
// React.lazy는 버튼을 눌러 처음 그릴 때 받아 둔 뒤에도 대체 화면을 한 번 그리므로 쓰지 않는다
function LazyConversationView(
  props: ComponentProps<ConversationViewComponent>,
) {
  const [state, setState] = useState<{
    View: ConversationViewComponent | null;
    error?: unknown;
  }>(() => ({ View: loadedConversationView() }));

  useEffect(() => {
    if (state.View || state.error) return;
    let active = true;
    loadConversationView().then(
      (View) => {
        if (active) setState({ View });
      },
      (error: unknown) => {
        if (active) setState({ View: null, error });
      },
    );
    return () => {
      active = false;
    };
  }, [state.View, state.error]);

  // 배포 뒤 옛 코드를 못 받았을 때 등은 화면 오류 처리(RouteErrorPage)로 넘긴다
  if (state.error) throw state.error;
  if (!state.View) return <Skeleton className="h-40 rounded-xl" />;
  return <state.View {...props} />;
}

export default LazyConversationView;
