// 개인정보 구역(PrivacyFlow) 예시의 가린 표시 글자. 앱의 대화 가져오기가 실제로 넣는 글자(MASK_LABELS)와 같아야 한다.
// MASK_LABELS를 바로 가져오면 대화 처리 모듈(WASM 로더)이 첫 화면 묶음에 딸려 와서 값만 옮겨 두고,
// 같은지는 privacyExample.test.ts가 지킨다
export const EXAMPLE_MASKS = {
  name: '[이름]',
} as const;
