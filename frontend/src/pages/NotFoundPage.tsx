// 첫 화면에 실리는 파일이라 묶음(index.ts) 대신 파일을 직접 가져온다 (묶음을 거치면 다른 화면 코드까지 첫 화면에 실린다)
import Button from '@/components/common/Button';

function NotFoundPage() {
  return (
    <div className="mx-auto flex max-w-page flex-col items-center gap-4 px-6 py-32 text-center">
      <h1 className="text-3xl font-semibold text-heading">
        페이지를 찾을 수 없어요
      </h1>
      <p className="text-ink-soft">
        주소가 잘못됐거나 페이지가 옮겨졌을 수 있어요.
      </p>
      <Button to="/" size="lg">
        메인으로 가기
      </Button>
    </div>
  );
}

export default NotFoundPage;
