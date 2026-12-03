import { Sparkles } from 'lucide-react';
import { useMockData } from '@/store';

// AI가 만든 내용이 있는 화면에 두는 안내 한 줄 (frontend/CLAUDE.md 색 규칙)
function AiLegend() {
  const mockData = useMockData();
  return (
    <p className="flex items-center gap-1.5 text-caption text-ai">
      <Sparkles size={14} aria-hidden="true" />
      {/* 체험 모드는 AI를 쓰지 않으므로 AI 자리에 있는 글도 미리 써 둔 예시다 */}
      {mockData
        ? '체험 모드에서는 AI 표시가 있는 내용도 미리 써 둔 예시예요'
        : 'AI 표시가 있는 내용은 AI가 작성했어요'}
    </p>
  );
}

export default AiLegend;
