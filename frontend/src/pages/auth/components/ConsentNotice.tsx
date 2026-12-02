import type { Notice } from './consentNotices';

// 개인정보 안내 항목(consentNotices.ts)을 항목·내용 표로 보여 준다.
// 휴대폰에서는 항목 이름 칸이 내용 칸을 좁혀 한 칸이 여러 줄로 접히므로, 이름 아래에 내용을 쌓는다
export function NoticeList({ items }: { items: Notice[] }) {
  return (
    <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1.5 rounded-xl bg-surface-muted px-4 py-3 text-body max-sm:grid-cols-1 max-sm:gap-y-0.5 max-sm:px-3 max-sm:[&>div:first-child>dt]:mt-0">
      {items.map((item) => (
        <div key={item.label} className="contents">
          <dt className="font-semibold text-heading max-sm:mt-2">
            {item.label}
          </dt>
          <dd className="text-ink-soft">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}
