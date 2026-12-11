// 상단바 주 메뉴 구성. 경로는 router와 같은 값을 쓴다
// 순서는 학습 흐름: 모으기(학습자료) → 진단(학습분석) → 공부·확인(맞춤학습).
// 하위 메뉴가 없는 묶음(children 빈 배열)은 펼치지 않고 바로 그 화면으로 간다
export interface MenuItem {
  label: string;
  path: string;
  // 펼침 메뉴에서 이름 아래 한 줄 설명
  description?: string;
  // 이 묶음의 시작점: "여기서 시작" 표시를 달고 나머지 항목과 줄로 나눈다
  start?: boolean;
}

export interface MenuGroup {
  label: string;
  path: string;
  children: MenuItem[];
}

export const MENU: MenuGroup[] = [
  {
    label: '학습자료',
    path: '/materials',
    children: [
      {
        label: '내 과목',
        path: '/courses',
        description: '과목·시험 날짜·키워드',
      },
      {
        label: '내 학습자료',
        path: '/materials',
        description: '올린 자료와 요약',
      },
      {
        label: '자료 올리기',
        path: '/materials/upload',
        description: 'PDF·PPTX·TXT 파일',
      },
      // 주소는 /analysis 아래지만 기록을 모으는 단계라 여기 둔다 (현재 위치 표시는 menuActive.currentMenuPath)
      {
        label: 'AI 대화 가져오기',
        path: '/analysis/import',
        description: 'ChatGPT·Claude·Gemini 기록',
      },
    ],
  },
  // 화면이 대시보드 하나라 펼치지 않는다
  { label: '학습분석', path: '/analysis', children: [] },
  {
    label: '맞춤학습',
    path: '/curriculum',
    // 사전평가 → 개념 공부 → 확인 퀴즈 → 사후평가 한 흐름이 커리큘럼 한 화면에 있어 대표로 맨 위에 둔다
    children: [
      {
        label: '맞춤 커리큘럼',
        path: '/curriculum',
        description: '사전평가 → 개념 공부 → 확인 퀴즈 → 사후평가',
        start: true,
      },
      {
        label: '사전·사후평가',
        path: '/assessments',
        description: '평가만 따로 풀기',
      },
      {
        label: '퀴즈',
        path: '/quizzes',
        description: '만든 퀴즈 풀기·새로 만들기',
      },
    ],
  },
  // 이용약관·개인정보 처리방침은 푸터에 있어 상단에는 서비스 소개만 둔다
  { label: '서비스 소개', path: '/about', children: [] },
];
