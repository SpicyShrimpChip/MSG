// 크기가 작은 zod/mini를 쓴다 (규칙은 .check()로 붙이고, 뜻은 일반 zod의 같은 이름 메서드와 같다)
import * as z from 'zod/mini';
import {
  DASHBOARD_COMPONENT_IDS,
  type DashboardLayout,
  type LayoutItem,
} from '@/types';

// LLM은 화면 코드를 만들지 않고, 정해진 영역 id·순서·크기·이유만 JSON으로 준다
const LAYOUT_REASON_MAX_LENGTH = 80;
const LAYOUT_SUMMARY_MAX_LENGTH = 120;

const count = z.int().check(z.nonnegative());

// 앞뒤 공백을 지운 뒤 길이를 본다
const trimmedText = (maxLength: number) =>
  z.string().check(z.trim(), z.minLength(1), z.maxLength(maxLength));

const layoutItemSchema = z.object({
  component: z.enum(DASHBOARD_COMPONENT_IDS),
  order: z.int().check(z.gte(1), z.lte(DASHBOARD_COMPONENT_IDS.length)),
  size: z.enum(['wide', 'normal']),
  aiReason: trimmedText(LAYOUT_REASON_MAX_LENGTH),
});

const layoutSchema = z.object({
  aiSummary: trimmedText(LAYOUT_SUMMARY_MAX_LENGTH),
  basis: z.object({
    notUnderstoodCount: count,
    disagreementCount: count,
    conversationCount: count,
  }),
  items: z.array(layoutItemSchema).check(
    z.minLength(1),
    z.maxLength(DASHBOARD_COMPONENT_IDS.length),
    z.refine(
      (items) =>
        new Set(items.map((item) => item.component)).size === items.length,
      '같은 영역이 두 번 나왔어요',
    ),
    z.refine(
      (items) => new Set(items.map((item) => item.order)).size === items.length,
      '순서 번호가 겹쳐요',
    ),
  ),
});

// 검증 실패·배치 없음일 때 쓰는 기본 배치 (이유 없음)
export const DEFAULT_LAYOUT: DashboardLayout = {
  explanation: null,
  items: [
    { component: 'summary', order: 1, size: 'wide', aiReason: null },
    { component: 'concepts', order: 2, size: 'wide', aiReason: null },
    { component: 'models', order: 3, size: 'wide', aiReason: null },
  ],
};

// 서버가 준 배치 JSON(unknown)을 검증한다. 통과하면 순서대로 정렬하고,
// 빠진 영역은 기본 순서로 뒤에 붙인다. 통과하지 못하면 기본 배치를 돌려준다
export function parseDashboardLayout(raw: unknown): DashboardLayout {
  if (raw === undefined || raw === null) return DEFAULT_LAYOUT;

  const result = layoutSchema.safeParse(raw);
  if (!result.success) {
    if (import.meta.env.DEV) {
      console.warn(
        '배치 JSON 검증 실패, 기본 배치를 씁니다',
        result.error.issues,
      );
    }
    return DEFAULT_LAYOUT;
  }

  const sorted: LayoutItem[] = [...result.data.items].sort(
    (a, b) => a.order - b.order,
  );
  const missing = DEFAULT_LAYOUT.items.filter(
    (item) => !sorted.some((placed) => placed.component === item.component),
  );
  const items = [...sorted, ...missing].map((item, index) => ({
    ...item,
    order: index + 1,
  }));

  return {
    items,
    explanation: { aiSummary: result.data.aiSummary, basis: result.data.basis },
  };
}
