// 사용자 테스트 동안 받는 의견·오류 신고 폼 주소(구글 폼, 공개 주소). 비어 있으면 의견 단추·링크를 모두 숨긴다.
// 테스트가 끝나면 코드는 그대로 두고 Vercel 환경변수 VITE_FEEDBACK_URL만 지운다(제출본에 설문 단추가 보이지 않게)
export const FEEDBACK_URL = import.meta.env.VITE_FEEDBACK_URL ?? '';
