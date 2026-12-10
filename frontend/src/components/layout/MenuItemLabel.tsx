import type { MenuItem } from '@/constants';

// 하위 메뉴 이름과 설명 한 줄. 시작점이면 "여기서 시작"을 붙인다(넓은 화면·휴대폰 메뉴가 같이 쓴다)
function MenuItemLabel({ item }: { item: MenuItem }) {
  return (
    <>
      <span className="flex items-center gap-1.5">
        {item.label}
        {item.start && (
          <span className="rounded-full bg-primary px-1.5 text-xs leading-5 font-medium text-on-primary">
            여기서 시작
          </span>
        )}
      </span>
      {item.description && (
        <span className="mt-0.5 block text-xs text-ink-soft">
          {item.description}
        </span>
      )}
    </>
  );
}

export default MenuItemLabel;
