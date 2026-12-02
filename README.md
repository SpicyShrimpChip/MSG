<!-- 영문 README는 준비되면 아래 링크를 다시 연다
<div align="center">
  <strong>KOR</strong> | <a href="README.en.md">ENG</a>
</div>
-->

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/banner-dark.svg">
  <img src="docs/images/banner-light.svg" alt="MSG(My Study Guide) 학습 대시보드 예시: 공부할 순서대로 본 개념 목록에 개념마다 규칙 코드로 계산한 숙련도 단계와 GPT, Claude, Gemini가 따로 내린 판단, AI가 쓴 설명" width="100%">
</picture>

<div align="center">

![React](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black) ![TypeScript](https://img.shields.io/badge/TypeScript-6-3178C6?style=flat-square&logo=typescript&logoColor=white) ![Vite](https://img.shields.io/badge/Vite-8-646CFF?style=flat-square&logo=vite&logoColor=white) ![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white) ![Rust](https://img.shields.io/badge/Rust-WebAssembly-B7410E?style=flat-square&logo=rust&logoColor=white) ![Spring Boot](https://img.shields.io/badge/Spring_Boot-3.5-6DB33F?style=flat-square&logo=springboot&logoColor=white) ![Java](https://img.shields.io/badge/Java-17-ED8B00?style=flat-square&logo=openjdk&logoColor=white) ![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?style=flat-square&logo=postgresql&logoColor=white) ![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?style=flat-square&logo=docker&logoColor=white) ![Vercel](https://img.shields.io/badge/Vercel-Frontend-000000?style=flat-square&logo=vercel&logoColor=white) ![AWS](https://img.shields.io/badge/AWS-EC2-232F3E?style=flat-square) ![GitHub Actions](https://img.shields.io/badge/GitHub_Actions-CI-2088FF?style=flat-square&logo=githubactions&logoColor=white) ![Claude](https://img.shields.io/badge/Claude-Code-D97757?style=flat-square&logo=claude&logoColor=white)

**[체험 바로 시작 (예시 데이터)](https://lms-seven-tawny.vercel.app/?demo=1)** · **[시연 영상 (YouTube)](https://youtu.be/cMIesU6opUY)** · **[문서·발표자료 (Notion)](https://heliotrope-danthus-56e.notion.site/MSG-My-Study-Guide-40f9aac9e83581b096e2cd04f7a6de40)**

</div>

**MSG**(My Study Guide)는 학습 자료와 ChatGPT, Claude, Gemini에서 나눈 공부 대화를 분석해 개념별로 무엇을 알고 무엇이 부족한지 보여 주고,
다음에 공부할 순서를 계속 다시 짜 주는 개인 맞춤형 학습 서비스입니다.

> [!TIP]
> 위 체험 링크는 가입 없이 모든 화면을 예시 데이터로 보여 줍니다(첫 화면의 **로그인 없이 체험해 보기**와 같습니다). 체험 중 입력한 내용은 브라우저에만 저장됩니다.

**[왜 만드나요](#왜-만드나요)** · **[무엇이 다른가요](#무엇이-다른가요)** · **[주요 화면](#주요-화면)** · **[전체 구조](#전체-구조)** · **[진행 현황](#진행-현황)** · **[기술 스택](#기술-스택)** · **[로컬 실행](#로컬-실행)**

## 왜 만드나요

생성형 AI로 공부하는 대학생을 위한 서비스입니다.

- AI로 공부한 기록은 여러 서비스에 흩어지고, 과목이 끝나면 지워지기 쉽습니다.
- 새 대화를 열 때마다 "나는 이 과목을 이만큼 안다"는 배경 설명을 다시 해야 합니다.
- 공부는 많이 했는데 **무엇을 알고 어디가 부족한지**는 스스로 알기 어렵습니다.

팀이 50명(대학생 35명·고등학생 10명·기타 5명)에게 받은 설문에서 50명 중 46명이 주 1회 이상 AI로 공부한다고 답했고, 해당 문항에 답한 49명 중 41명이 새 대화를 열 때 배경을 다시 설명한 적이 있다고 답했습니다. 다만 응답자 50명 중 32명이 공학·IT 계열이라 일반화하기는 어렵습니다.

시작 경로는 가진 데이터에 따라 두 가지입니다.

- **AI 대화 기록이 많다면** ChatGPT, Claude, Gemini(Google 테이크아웃) 공식 내보내기 파일을 가져와 바로 분석합니다.
- **AI 대화 기록이 적다면** 학습 자료를 올려 요약·핵심 개념과 퀴즈로 시작하고, 퀴즈 기록이 쌓이면 같은 숙련도 계산에 들어갑니다.

> [!IMPORTANT]
> 설문에서 찾은 문제가 어떤 기능과 설계로 이어졌는지, 멘토링 피드백을 어떻게 반영했는지는 [프로젝트 문서 (Notion)](https://heliotrope-danthus-56e.notion.site/MSG-My-Study-Guide-40f9aac9e83581b096e2cd04f7a6de40)에 적었습니다. 이 README는 화면과 진행 현황을 빠르게 훑어보는 용도입니다.

## 무엇이 다른가요

<table>
  <tr>
    <th width="33%">원본 대화는 내 브라우저에서만</th>
    <th width="33%">세 AI가 따로 판단하고 비교</th>
    <th width="33%">점수는 코드, 설명은 AI</th>
  </tr>
  <tr>
    <td valign="top">대화 파일은 브라우저에서 읽고 개인정보를 가린 뒤, 내가 고른 대화만 서버로 보냅니다. 원본 파일은 서버로 가지 않습니다.</td>
    <td valign="top">GPT, Claude, Gemini가 서로의 답을 보지 않고 판단합니다. 의견이 갈린 개념은 하나로 정하지 않고 갈렸다고 보여 줍니다.</td>
    <td valign="top">숙련도는 정해진 규칙의 코드가 계산하고, AI는 그 근거를 설명합니다. AI가 쓴 글은 보라색으로 구분합니다.</td>
  </tr>
</table>

<details>
<summary>설계 원칙 자세히 (개인정보·점수·화면 배치·학습 자료·보안)</summary>

- **원본 대화 파일:** 브라우저에서 파싱 → 학습 키워드 필터 → 개인정보 마스킹을 거친 뒤, 사용자가 미리 보기로 확인하고 고른 대화만 보냅니다. 직접 넣은 가릴 단어 목록도 서버로 보내지 않고 브라우저에만 저장합니다. 서버는 받은 대화에 개인정보 형식이 남아 있으면 저장하지 않습니다.
- **점수와 근거:** 숙련도는 대화만으로 단정하지 않고 대화 분류 결과와 퀴즈 결과를 명시적인 규칙으로 계산합니다. 규칙의 숫자(가중치·기준)는 초기값이라 설정값으로 두고, 근거가 적으면 단계를 내지 않고 '근거 부족'으로 보여 줍니다. 여러 모델의 판단이 갈리면 하나로 정하지 않고 갈렸다고 보여 줍니다.
- **학습 자료:** 자료와 그로부터 만든 요약·퀴즈는 다른 사용자와 공유하지 않습니다. 외부 AI(OpenAI, Anthropic, Google)는 보낸 데이터를 학습에 쓰지 않는 조건의 API로 쓰고, Gemini는 결제가 연결된 프로젝트의 키만 씁니다. 제공사·국가·보관 기간은 개인정보 처리방침에 적었습니다.
- **보안:** 비밀번호는 BCrypt로 저장하고, 로그인 유지 토큰은 쓸 때마다 새로 바꾸며 재사용을 감지합니다. 로그인 시도 횟수를 제한하고, 앱과 테이블 변경용 DB 계정을 분리했습니다. 로그인 쿠키는 HttpOnly·SameSite=Strict이고, 허용하는 접속 주소는 목록으로 명시했으며, 관리자 API는 관리자만 부를 수 있습니다. 모든 기능은 로그인한 본인의 데이터만 조회합니다. 비밀값은 환경변수로만 관리합니다. 운영 서버는 HTTPS(TLS 1.2 이상)만 받고, API 문서(Swagger)를 끄며, Vercel을 거친 요청만 백엔드로 넘깁니다. 화면은 CSP로 허용한 스크립트만 실행합니다. 코드를 읽는 보안 점검(11/4)에서 심각한 문제는 찾지 못했지만, 실제 공격을 재현한 점검은 아닙니다.

</details>

## 이렇게 공부합니다

메뉴도 학습자료 → 학습분석 → 맞춤학습 순서로 이 흐름을 따릅니다. 퀴즈로 확인한 결과는 숙련도 계산에 다시 들어갑니다.

```mermaid
flowchart LR
  A["<b>① 모으기</b><br/>자료 · AI 대화<br/>브라우저에서 가림"]:::browser
  B["<b>② 진단</b><br/>세 AI가<br/>따로 판단"]:::ai
  M["<b>숙련도</b><br/>규칙 코드로<br/>4단계 계산"]:::code
  C["<b>③ 공부</b><br/>맞춤 커리큘럼<br/>핵심 개념"]:::code
  D["<b>④ 확인</b><br/>확인 퀴즈<br/>사후평가"]:::code
  A --> B --> M --> C --> D
  D -. "퀴즈 결과 다시 반영" .-> M

  classDef browser fill:#f4f7fd,stroke:#5f6b80,stroke-width:1.5px,color:#0f1b33
  classDef code fill:#e9edf5,stroke:#23407a,stroke-width:1.5px,color:#0f1b33
  classDef ai fill:#f8f5ff,stroke:#6d28d9,stroke-width:1.5px,color:#0f1b33
```

회색은 내 브라우저, 파랑은 코드가 계산하는 단계, 보라는 AI가 맡는 단계입니다.

## 주요 화면

<img src="docs/images/screen-dashboard.png" alt="학습 대시보드의 공부할 순서대로 본 개념 목록: 개념마다 순서, 규칙으로 계산한 숙련도 단계(보완 필요, 보통, 강점, 근거 부족), GPT·Claude·Gemini 판단을 모델마다 이름·아이콘·판단 글자가 든 칸으로 나란히 보여 주는 표식, 몇 개 모델이 같은 판단을 했는지" width="100%"><br>
<b>학습 대시보드: 공부할 순서대로 본 개념</b><br>
더 공부하겠다고 고른 개념을 맨 앞에, 그다음은 숙련도(보완 필요 → 보통 → 강점) 순으로 줄을 세우고(숙련도가 근거 부족이면 모델 판단 순), 줄마다 규칙으로 계산한 숙련도와 모델마다 판단(이름·아이콘·판단 글자가 든 칸)을 나란히 보여 줍니다. 칸 모양이 같으면 의견이 같고, 다르면 갈린 것입니다.

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/images/screen-concept-detail.png" alt="개념 한 줄을 펼친 모습: 세 모델 판단 표식, 판단 검증(모델 의견과 확인 퀴즈 결과가 같은 방향인지), 숙련도 보완 필요와 바로 앞 기록 대비 변화" width="100%"><br>
      <b>개념 펼치기: 숙련도 근거</b><br>
      숫자 점수 대신 단계와 그 근거, 이전 기록 대비 변화를 보여 주고, 모델 의견이 실제 퀴즈 결과와 같은 방향일 때만 '검증 완료'로 표시합니다.
    </td>
    <td width="50%" valign="top">
      <img src="docs/images/screen-import-select.png" alt="공부한 대화 고르기: 내 과목 키워드로 대화를 과목별로 나눈 목록" width="100%"><br>
      <b>공부한 대화 고르기</b><br>
      내 과목 키워드로 공부한 대화만 골라 과목별로 나눕니다.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/images/screen-import-mask.png" alt="가린 내용 확인: 이메일과 전화번호를 가린 개수와 가린 모습의 대화 미리 보기" width="100%"><br>
      <b>가린 내용 확인</b><br>
      이메일, 전화번호를 가린 모습을 보내기 전에 직접 확인합니다.
    </td>
    <td width="50%" valign="top">
      <img src="docs/images/screen-quiz-result.png" alt="퀴즈 문제별 결과: 내 답과 채점 방식, 관련 개념, 왼쪽 보라 선으로 구분한 AI 해설과 출제 목표, 자료 원문 근거" width="100%"><br>
      <b>퀴즈 결과</b><br>
      서버가 채점하고, 문제마다 관련 개념, AI 해설, 자료 원문 근거를 붙입니다. 결과는 숙련도 계산에 다시 들어갑니다.
    </td>
  </tr>
</table>

> [!NOTE]
> 화면의 과목, 대화, 판단 결과는 팀이 직접 쓴 예시 데이터입니다. 연락처도 가짜입니다.

## AI는 이렇게 씁니다

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/flow-dark.svg">
  <img src="docs/images/flow-light.svg" alt="동작 순서 5단계: 내 컴퓨터에서 대화 파일을 읽고 개인정보를 가린다, 고른 대화만 서버로 보낸다, GPT·Claude·Gemini가 서로의 답을 보지 않고 따로 판단한다, 코드가 같은 판단 수와 근거 메시지를 확인한다, 대시보드에서 개념별 판단과 근거를 보고 내 의견을 남긴다" width="100%">
</picture>

색은 위 흐름도와 같고, 서비스 화면도 같은 색으로 구분합니다.

| LLM이 하는 일 | LLM이 하지 않는 일 |
| --- | --- |
| 대화에서 개념을 찾고 이해 수준을 분류 | 숙련도 점수 매기기 (규칙을 정한 코드가 계산) |
| 판단 근거를 사람이 읽을 수 있게 설명 | 화면 코드 만들기 (정해진 영역의 순서, 크기, 이유만 JSON으로 받고 검증에 실패하면 기본 배치) |
| 다음에 공부할 순서와 그 이유를 제안 | 원본 대화 파일 받기 (브라우저에서 처리한 결과만 받음) |

## 전체 구조

```mermaid
flowchart LR
  B["<b>내 브라우저</b><br/>대화 파일 읽기<br/>Web Worker + Rust WASM<br/>zip 풀기 · 개인정보 가리기"]:::browser
  V["<b>Vercel</b><br/>화면 배포<br/>/api 전달"]:::code
  E["<b>AWS EC2</b> · Docker Compose<br/>Caddy 자동 HTTPS<br/>Spring Boot: 숙련도 계산 · 호출 한도<br/>PostgreSQL 16 + pgvector"]:::code
  G["<b>OpenAI · Anthropic · Google</b><br/>세 모델이<br/>따로 판단"]:::ai
  B -- "고른 대화만" --> V --> E -- "같은 요청을 따로" --> G

  classDef browser fill:#f4f7fd,stroke:#5f6b80,stroke-width:1.5px,color:#0f1b33
  classDef code fill:#e9edf5,stroke:#23407a,stroke-width:1.5px,color:#0f1b33
  classDef ai fill:#f8f5ff,stroke:#6d28d9,stroke-width:1.5px,color:#0f1b33
```

- **브라우저:** 대화 파일을 서버로 올리지 않고 브라우저 안에서 읽습니다. 화면이 멈추지 않게 Web Worker에서 처리하고, zip 풀기와 개인정보 가리기는 Rust로 만든 WebAssembly가 맡습니다(3GB가 넘는 zip도 통째로 메모리에 올리지 않음).
- **서버:** 사용자에게 보이는 주소는 Vercel 하나이고, Vercel이 `/api` 요청을 EC2로 넘깁니다. 세 모델은 같은 요청을 따로 받고, 숙련도·채점 상태·공부 순서는 서버 코드가 규칙으로 계산합니다. AI 비용이 넘치지 않게 사용자별·서비스 전체 하루 호출 상한을 두고, Claude는 프롬프트 캐싱으로 고정 지시문의 입력 요금을 줄입니다. 사용자 테스트에서 AI가 얼마나 걸리고 어디서 실패하는지 보려고, 누구의 기록인지 알 수 없는 AI 호출 통계와 화면 요청 실패 기록을 남기고 90일 뒤 지웁니다.
- **배포:** EC2 한 대에 Caddy·백엔드·PostgreSQL을 Docker Compose로 띄우고, DB는 매일 백업하며(7일 보관) 디스크 스냅샷도 12시간마다 남깁니다. `main`에 합친 변경은 미리보기에만 나가고, 운영은 사람이 정해 `production` 브랜치로 내보내면 화면(Vercel)과 백엔드(서버가 1분마다 확인)가 함께 바뀝니다. 구성과 순서는 [`docs/deploy.md`](docs/deploy.md)에 있습니다.

## 진행 현황

| 기능 | 내용 |
| --- | --- |
| **AI 대화 가져오기**<br>🟢 동작 | ChatGPT, Claude, Gemini 내보내기 파일 읽기, 대화 고르기, 개인정보 가리기, 서버 재검사 |
| **퀴즈**<br>🟢 동작 | 목록, 풀기, 서버 채점, 결과 |
| **회원, 내 과목**<br>🟢 동작 | 이메일 가입(봇 확인), 카카오 로그인, 로그인 유지, AI 대화 분석·AI 퀴즈 처리 동의(각각 선택), 과목과 키워드, 회원 탈퇴(30일 재가입 제한), 이용약관·개인정보 처리방침 |
| **학습 자료**<br>🔵 API 연결 | 올리기·목록·상세·삭제, 본문 읽기(TXT·MD·PPTX·글자가 있는 PDF), AI 요약·핵심 개념 뽑기·개념별 학습 설명. 자료 본문을 외부 AI로 보내는 기능은 처리방침을 정하기 전까지 운영에서 꺼 둡니다 |
| **학습 대시보드**<br>🔵 API 연결 | 위에서 아래로 읽는 한 화면: 요약 칸 4개(숙련도 분포·모델 의견·사전→사후평가·학습 진도) → 공부할 순서대로 본 개념 목록(펼치면 숙련도 근거와 변화, 모델별 판단과 근거, "이 판단, 내 생각과 맞나요?" 피드백) → 사전·사후평가 비교, PDF로 받기 |
| **맞춤 커리큘럼, 사전·사후평가, 검색**<br>🔵 API 연결 | 사전 테스트 → 핵심 개념 학습 → 개념별 확인 퀴즈 → 사후 평가 4단계와 학습 진도, 개념마다 먼저 공부할 이유, 통합 검색 |
| **숙련도**<br>🔵 API 연결 | 퀴즈 결과와 대화 판단을 규칙으로 계산(숫자는 초기값), 단계·근거·변화 추이 표시, 대시보드 공부 순서에 반영 |
| **AI 분석, 퀴즈 만들기, AI 채점 (LLM 호출)**<br>🔵 API 연결 | 세 모델 판단과 비교(분석은 서버 뒤에서 돌고 화면은 진행 상태를 보여 줌, 오개념 후보, 확인 퀴즈와 맞춰 보는 판단 검증 5단계), 학습 목적·인지 수준(Bloom)별 퀴즈 만들기, 자료 원문 근거 문제(인용을 원문과 대조), 주관식·서술형 다수결 채점. GPT·Gemini는 실제 호출로 동작 확인, Claude는 코드는 연결했고 API 크레딧 충전 전이라 동작 미확인 |
| **자료 기반 챗봇**<br>⚪ 예정 | AI 호출 비용 때문에 사용자 테스트 뒤 순서로 두었습니다 |

<details>
<summary>상태 뜻과 기능별 자세한 내용</summary>

🟢 **동작**은 실제 API로 동작, 🔵 **API 연결**은 화면이 실제 API를 부르지만 일부 흐름을 아직 실제 서버나 실제 AI 모델로 확인하지 못했다는 뜻, ⚪ **예정**은 아직 만들지 않았다는 뜻입니다. 배포 주소는 실제 서버로 동작하고, 체험 모드만 예시 데이터를 씁니다.

- **AI 대화 가져오기:** 3GB가 넘거나 끝이 잘린 zip도 압축을 풀지 않고 브라우저에서 읽습니다. 공부한 대화 고르기와 본문 검색, 개인정보 가리기(이메일·전화번호·주민등록번호·카드번호·키·IP·이름·직접 넣은 단어), 가린 곳 확인, 대화 미리 보기, 긴 대화 나눠 보내기를 거쳐 서버에 저장하고, 서버가 개인정보 형식이 남았는지 다시 검사합니다. Claude 내보내기 받는 법을 안내하는 도움말 페이지가 있습니다.
- **회원, 내 과목:** 가입 봇 확인은 Cloudflare Turnstile이고, 카카오 계정은 기존 이메일 계정에 연결할 수 있습니다. 커뮤니티 메뉴는 2단계로 미뤘고, 공지 화면과 API는 코드에 남아 있지만 메뉴에는 두지 않았습니다.
- **학습 대시보드:** 학습 분석 API로 개념별 판단, 모델별 판단과 근거, 모델 연결 상태, 추천 순서를 보여 줍니다. 배치 JSON 검증은 목업 배치로만 확인했습니다.
- **숙련도:** 채점이 끝난 퀴즈와 대화 판단으로 근거 부족·보완 필요·보통·강점 네 단계를 매기고, 숫자 점수 대신 반영한 근거와 단계가 바뀐 기록을 보여 줍니다. 규칙의 숫자는 근거 없는 초기값이라 사용자 테스트 뒤 조정합니다.
- **학습 자료:** 올리기(과목 선택, 이용 권한 확인, 파일 형식·크기·내용 검사), 목록, 상세, 삭제, AI 요약과 핵심 개념 뽑기를 API까지 연결했습니다. 요약·개념이 인용한 문장은 자료 원문과 맞춰 보고, 맞지 않으면 버립니다.
- **AI 요약 영상:** 화면에 자리만 두고 준비 중입니다.

</details>

[![Frontend CI](https://github.com/SpicyShrimpChip/MSG/actions/workflows/frontend-ci.yml/badge.svg)](https://github.com/SpicyShrimpChip/MSG/actions/workflows/frontend-ci.yml) [![Backend CI](https://github.com/SpicyShrimpChip/MSG/actions/workflows/backend-ci.yml/badge.svg)](https://github.com/SpicyShrimpChip/MSG/actions/workflows/backend-ci.yml)

프론트와 백엔드 테스트가 해당 코드가 바뀐 PR마다 GitHub Actions에서 실행됩니다. 백엔드는 H2와 실제 PostgreSQL 16(pgvector) 두 환경에서 같은 테스트를 돌리고, `main`에 합친 뒤 통과하면 서버 이미지를 만들어 둡니다. 운영 배포는 `production` 브랜치에 내보내면 서버가 1분 안에 그 이미지로 바꾸고, `Verify production` 워크플로가 운영 주소의 백엔드 버전이 맞는지 확인합니다.

## 기술 스택

| 영역 | 기술 |
| --- | --- |
| Frontend | React 19, TypeScript 6, Vite 8, Tailwind CSS 4, React Router 7, TanStack Query 5, Zustand 5, Axios, zod 4, Motion, Vitest 5 |
| Backend | Spring Boot 3.5, Java 17, Gradle 9, Spring Security(JWT), Spring Data JPA, Flyway, PostgreSQL 16 + pgvector, H2(테스트), ArchUnit |
| LLM | OpenAI(GPT), Anthropic(Claude), Google(Gemini). 모델 이름은 환경변수, 사용자별·서비스 전체 하루 호출 한도는 설정값 |
| 브라우저 처리 | Web Worker, Rust → WebAssembly(대화 zip 풀기·CRC 확인·개인정보 가리기) |
| 배포 | 프론트 Vercel, 백엔드 AWS EC2 + Docker Compose(Caddy 자동 HTTPS → Spring Boot → PostgreSQL), 이미지는 GitHub Container Registry |
| CI/CD | GitHub Actions(테스트·이미지 만들기·운영 버전 확인), `production` 브랜치를 서버가 1분마다 확인해 배포 |
| 개발 도구 | ESLint, Prettier, Husky + lint-staged, Docker Compose(로컬 PostgreSQL), Claude Code |

## 사용한 오픈소스

직접 가져다 쓰는 주요 오픈소스입니다. 모두 상용·공개 배포가 가능한 라이선스이고, 각 라이선스 문구는 설치되는 패키지에 함께 들어 있습니다. 전체 목록은 [`frontend/package.json`](frontend/package.json), [`backend/build.gradle`](backend/build.gradle), [`frontend/wasm/conversation-core/Cargo.toml`](frontend/wasm/conversation-core/Cargo.toml)에 있습니다.

| 분야 | 오픈소스 | 라이선스 |
| --- | --- | --- |
| 화면 기본 | [React](https://github.com/facebook/react), [React Router](https://github.com/remix-run/react-router), [TanStack Query](https://github.com/TanStack/query), [Zustand](https://github.com/pmndrs/zustand), [Axios](https://github.com/axios/axios), [zod](https://github.com/colinhacks/zod), [react-error-boundary](https://github.com/bvaughn/react-error-boundary) | MIT |
| 화면 꾸밈 | [Tailwind CSS](https://github.com/tailwindlabs/tailwindcss), [tailwind-merge](https://github.com/dcastil/tailwind-merge), [clsx](https://github.com/lukeed/clsx), [Motion](https://github.com/motiondivision/motion) | MIT |
| AI 화면 효과 | [thinking-orbs](https://www.npmjs.com/package/thinking-orbs)(AI 응답을 기다리는 점 구슬), [border-beam](https://www.npmjs.com/package/border-beam)(새 분석 결과가 도착했을 때 테두리 빛) | MIT |
| 아이콘·글꼴 | [Lucide](https://github.com/lucide-icons/lucide) / [Pretendard](https://github.com/orioncactus/pretendard) | ISC / OFL-1.1 |
| 대화 보기 | [react-markdown](https://github.com/remarkjs/react-markdown), [remark-gfm](https://github.com/remarkjs/remark-gfm)(AI 답변 마크다운을 HTML 문자열 없이 그림) | MIT |
| 대화 파일 처리(Rust) | [miniz_oxide](https://github.com/Frommi/miniz_oxide)(압축 풀기), [crc32fast](https://github.com/srijs/rust-crc32fast), [regex](https://github.com/rust-lang/regex)(개인정보 가리기), [memchr](https://github.com/BurntSushi/memchr), [serde](https://github.com/serde-rs/serde), [wasm-bindgen](https://github.com/rustwasm/wasm-bindgen) | MIT 또는 Apache-2.0 등 복수 선택 |
| 서버 | [Spring Boot](https://github.com/spring-projects/spring-boot)(Web·Security·Data JPA·Validation), [springdoc-openapi](https://github.com/springdoc/springdoc-openapi), [Flyway](https://github.com/flyway/flyway), [JJWT](https://github.com/jwtk/jjwt), [Apache PDFBox](https://pdfbox.apache.org/)(PDF 본문 추출) | Apache-2.0 |
| 서버 보조 | [Lombok](https://github.com/projectlombok/lombok) / [H2](https://github.com/h2database/h2database)(테스트 DB) / [PostgreSQL JDBC](https://github.com/pgjdbc/pgjdbc) / [ArchUnit](https://github.com/TNG/ArchUnit)(구조 규칙 테스트) | MIT / MPL-2.0·EPL-1.0 / BSD-2-Clause / Apache-2.0 |
| DB·배포 | [PostgreSQL](https://www.postgresql.org/), [pgvector](https://github.com/pgvector/pgvector) / [Caddy](https://github.com/caddyserver/caddy)(자동 HTTPS) | PostgreSQL License / Apache-2.0 |
| 개발 도구 | [Vite](https://github.com/vitejs/vite), [Vitest](https://github.com/vitest-dev/vitest), [ESLint](https://github.com/eslint/eslint), [Prettier](https://github.com/prettier/prettier), [Husky](https://github.com/typicode/husky), [lint-staged](https://github.com/lint-staged/lint-staged), [fflate](https://github.com/101arrowz/fflate)(테스트용 zip 만들기) / [TypeScript](https://github.com/microsoft/TypeScript) | MIT / Apache-2.0 |

외부 AI(OpenAI, Anthropic, Google)와 가입 화면 봇 확인(Cloudflare Turnstile)은 오픈소스가 아니라 각 회사의 API·서비스를 이용 약관에 따라 씁니다.

## 팀

| 역할 | 맡은 일 |
| --- | --- |
| 프론트엔드 | 화면 설계·구현, 대화 파싱·마스킹, 동적 배치 검증, 프론트 CI |
| 백엔드 | API·DB 설계, 인증·보안, LLM 연동, 숙련도 계산, 백엔드 CI |

- **협업 방식:** 기능별 브랜치(`feat/`·`fix/`·`chore/`·`docs/`) → PR → CI 통과 후 `main`에 합칩니다. 리뷰 승인은 필수가 아니고, API처럼 상대 작업에 영향을 주는 변경은 [`docs/frontend-requests.md`](docs/frontend-requests.md)에 정리해 상대에게 알립니다. 프로젝트 규칙과 미결 사항은 [`CLAUDE.md`](CLAUDE.md)에 있습니다.

## AI와 함께 개발하는 방식

Claude Code로 설계, 구현, 테스트를 진행합니다. AI가 쓴 코드를 그대로 믿지 않도록 아래 장치를 두었고, 마지막 확인과 머지는 사람이 PR 단위로 합니다.

| 장치 | 하는 일 |
| --- | --- |
| 규칙 문서 ([`CLAUDE.md`](CLAUDE.md)) | 원본 대화 파일은 서버로 보내지 않기, 점수는 코드로 계산하기, 근거 없는 표현 쓰지 않기 같은 원칙을 AI가 작업마다 읽습니다 |
| 자동 차단·경고 ([`.claude/hooks/`](.claude/hooks/)) | 이미 반영된 DB 마이그레이션을 AI가 고치려 하면 막고, 화면 문구에 "정확도 향상" 같은 단정 표현이 들어가면 경고합니다 |
| 검토 담당 AI ([`.claude/agents/`](.claude/agents/)) | 개인정보 점검과 프론트·백엔드 API 형식 대조를 구현과 따로 맡깁니다. 둘 다 읽기만 하고 고치지 않습니다 |
| 자동 검사 | 머지 전에 CI의 테스트, ESLint, ArchUnit(백엔드 구조 규칙), WebAssembly 빌드 확인, CSP 해시 확인을 통과해야 합니다 |
| 작업 절차 스킬 ([`.claude/skills/`](.claude/skills/)) | 머지·운영 내보내기 전 점검, 개발 교훈 남기기, 코드 관계 그래프로 영향 범위 묻기를 정해진 순서로 합니다 |
| 개발 교훈 위키 ([`docs/wiki/`](docs/wiki/README.md)) | 에러와 시행착오를 한 건씩 남기고, AI가 작업을 시작할 때 목차를 먼저 읽습니다 |

| 사용한 AI 개발 도구 | 쓴 곳 |
| --- | --- |
| [Claude Code](https://claude.com/claude-code) | 구현 파트너. 위 장치를 모두 Claude Code 설정([`.claude/`](.claude/))으로 둡니다 |
| [context7](https://github.com/upstash/context7) | React 19, Tailwind CSS 4처럼 최신 버전의 공식 문서를 확인하며 작성 |
| [superpowers](https://github.com/obra/superpowers) | 기능마다 브레인스토밍 → 계획 → 검증 순서로 진행 |
| [graphify](https://github.com/Graphify-Labs/graphify) | 코드 관계 그래프로 수정할 때 영향 범위 확인 |
| frontend-design, ui-design-review, unslop | 화면 검토와 디자인 개편 |

## 다음 계획

- **본선 (최종 결과물 제출 12/11, 본선 시연 12/18):** 세 모델 실제 호출 확인 → **실사용자 테스트와 피드백 반영** → 시연·발표 준비
- **사용자 테스트 뒤:** 숙련도 규칙의 숫자 조정, 자료 기반 챗봇
- **이후 후보:** 작업 난이도에 따른 모델 등급 나눠 쓰기, Gemini 대화 가져오기, 오픈소스 모델을 직접 띄운 개인정보 가리기, 판단 근거 출처, 커뮤니티 기능 재검토

## 폴더 구조

```text
.
├── frontend/          React 앱
│   └── wasm/          대화 파일 처리 Rust 크레이트 (WebAssembly로 빌드)
├── backend/           Spring Boot API
├── deploy/            EC2 배포 구성 (Docker Compose, Caddy, 백업)
├── docs/              세팅·배포 매뉴얼, 백엔드 설계, 프론트–백엔드 API 요청, 로고 원본, 평가 도구, 개발 교훈 위키
└── .github/           CI·운영 확인 워크플로, Renovate 설정(지금은 꺼 둠)
```

## 로컬 실행

### 화면만 보기 (백엔드 없이)

> Node.js 24가 필요합니다.

```bash
git clone https://github.com/SpicyShrimpChip/MSG.git
cd MSG/frontend
npm ci
npm run dev   # http://localhost:5173
```

기본 설정은 목업 데이터(`VITE_USE_MOCK=true`)라서 백엔드 없이 모든 화면을 볼 수 있습니다.

<details>
<summary>백엔드까지 실행하기</summary>

> JDK 17과 PostgreSQL 16(pgvector 포함, `backend/db/docker-compose.yml`로 띄울 수 있음)이 필요합니다. 새 컴퓨터 세팅 순서와 막힐 때 대처는 [`docs/setup.md`](docs/setup.md), 설계는 [`docs/backend-design.md`](docs/backend-design.md)를 참고하세요.

```bash
cd MSG/backend
./db/setup-local-postgres.sh # 처음 한 번: DB·계정을 만들고 backend/.env 생성 (관리자 비밀번호 필요, psql이 없으면 도커 컨테이너 안의 psql을 써서 묻지 않음)
./gradlew bootRun           # http://localhost:8080 (로컬 PostgreSQL, 테이블은 Flyway가 자동 생성)
./gradlew test              # H2 메모리 DB로 테스트
./gradlew pgTest            # 같은 테스트를 PostgreSQL(msg_test)로 실행
```

- API 문서(Swagger): http://localhost:8080/swagger-ui/index.html
- 비밀값(DB 비밀번호, JWT 시크릿)은 `backend/.env`(커밋 안 됨)에만 둡니다. 형식은 `backend/.env.example` 참고.
- PostgreSQL 없이 띄우려면 `SPRING_PROFILES_ACTIVE=default ./gradlew bootRun` (H2 메모리 DB, 재시작하면 데이터가 사라짐).
- 프론트에서 실제 API로 확인하려면 `frontend/.env.development.local`(커밋 안 됨)에 `VITE_USE_MOCK=false`를 넣습니다.
- `npm ci`를 실행하면 Git 훅도 함께 설치됩니다. 커밋할 때 lint-staged, push할 때 타입 체크가 실행됩니다.

</details>
