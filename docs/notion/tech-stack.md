# 기술 스택과 선택 이유

> 🧱
>
> 프론트는 팀장이 미리 직접 만들어 둔 공개 보일러플레이트 [react-vite-boilerplate](https://github.com/pandemoniummm/react-vite-boilerplate)에서 출발했습니다. 아래 표는 그 설계 이유와, 이번 프로젝트에서 더한 것을 나눠 적었습니다. 보일러플레이트는 대회 전에 만든 자산이고, 서비스 기능은 이번에 새로 만들었습니다.

## 프론트엔드: 보일러플레이트에서 가져온 것

| 영역 | 선택 | 이유 |
| --- | --- | --- |
| 화면 라이브러리·빌드 | React 19, Vite 8, TypeScript 6 | 팀장이 써 본 React로 정했습니다. Next.js도 검토했지만, 화면 대부분이 로그인 뒤의 개인 화면이라 서버 렌더링의 이점은 랜딩에만 있고, 대화 파일은 어차피 브라우저에서 처리하며, 서버는 Spring 백엔드가 따로 있어 서버를 하나 더 둘 이유가 없었습니다. 그래서 Vite로 정적 빌드해 Vercel에 올리고 `/api`만 백엔드로 넘깁니다. |
| 스타일 | Tailwind CSS 4 + `cn` 유틸(clsx + tailwind-merge) | 클래스 충돌 없이 조건부 스타일을 합칩니다. |
| 라우팅 | React Router 7, 객체 배열 방식 | 라우트 정의를 화면 코드와 분리했고, 화면마다 코드를 필요할 때 받도록 나눠(lazy loading) 첫 화면에 실리는 코드를 줄였습니다. |
| 상태 관리 | Zustand(화면 전역 상태) + React Query(서버 데이터) | 두 상태를 나눠 스토어 하나가 커지는 것을 막고, 데이터 요청·캐싱은 React Query에 맡겨 상태 흐름을 예측 가능하게 했습니다. |
| 통신 | Axios | 인스턴스와 인터셉터를 한곳(`api/`)에 모았습니다. Access Token이 만료돼 401이 오면 한 번만 연장하고 원래 요청을 다시 보냅니다. 로그인 유지 토큰은 한 번 쓰면 버려져 두 번 보내면 서버가 재사용으로 보고 로그인을 끊으므로, 동시에 온 401은 연장 요청 하나로 모으고 다른 탭과는 Web Locks로 차례를 지킵니다. |
| 로딩·에러 처리 | `AsyncBoundary` (Suspense + ErrorBoundary) | 토스 프론트엔드 아키텍처 레퍼런스를 참고해 로딩·에러 분기를 컴포넌트 밖으로 뺐고, 화면 코드는 데이터와 렌더링에만 집중합니다. |
| 경로·구조 | 절대 경로(`@/`), 배럴 패턴(폴더마다 한 파일로 모아 내보내기) | import 경로를 일관되고 짧게 유지합니다. 다만 부품 하나가 묶음에서 작은 함수(`cn`) 하나만 가져와도 랜딩이 쓰지 않는 대화 처리 코드까지 첫 화면에 실렸습니다. 그래서 첫 화면에 실리는 파일만 묶음 대신 파일을 직접 가져오게 바꿨고, 첫 화면 JS가 약 249KB에서 204KB(gzip)로 줄었습니다. |
| 품질 자동화 | ESLint + Prettier, Husky + lint-staged, GitHub Actions, Renovate | 커밋·PR마다 Lint와 Build를 자동으로 돌리고, 의존성 업데이트는 봇이 PR로 올립니다. |
| 배포 | 보일러플레이트에는 CD 없음, 이 프로젝트는 production 브랜치 기준 자동 배포 | 보일러플레이트는 특정 플랫폼에 묶이지 않도록 CD를 두지 않았습니다. 이 프로젝트에서는 main에 합치면 미리보기만 바뀌고, 사람이 production 브랜치를 옮기면 프론트(Vercel)와 백엔드(서버가 1분마다 확인)가 자동으로 배포됩니다. |

보일러플레이트의 원칙은 "필요할 때만 만든다(YAGNI), 과한 설계를 하지 않는다"입니다. 이번 프로젝트에서도 새 도구는 문제가 생긴 곳에만 더했습니다. 예를 들어 큰 대화 파일에서 화면이 멈추는 문제가 생겼을 때 Web Worker와 WebAssembly를 붙였습니다.

## 이번 프로젝트에서 더한 것 (프론트)

- **zod:** AI가 정해 준 화면 배치 JSON을 검증합니다. AI는 화면 코드를 만들지 않고, 검증을 통과한 경우에만 그리며 실패하면 기본 배치를 씁니다.
- **브라우저 안 처리 (Web Worker + Rust WebAssembly):** 대화 파일 읽기, 학습 키워드 필터, 개인정보 가리기를 서버로 보내기 전에 브라우저에서 합니다. 큰 파일에서도 화면이 멈추지 않도록 Web Worker에서 처리하고, zip 풀기와 개인정보 가리기는 Rust WebAssembly에, JSON 파싱은 러스트 파서가 깨진 글자 하나에도 파일 전체를 거부해 브라우저 기본 기능(`JSON.parse`)에 맡겼습니다. 큰 zip도 통째로 메모리에 올리지 않고 필요한 부분만 읽습니다.
- **Motion:** 화면 전환과 스크롤 소개의 움직임을 맡습니다. 필요한 기능만 불러오고(`LazyMotion`), 기기의 "동작 줄이기" 설정을 따라 움직임으로만 정보를 알리지 않습니다.
- **react-markdown:** 가져온 대화의 AI 답변 마크다운을 HTML 문자열이 아니라 React 요소로 그려, 대화 속 HTML이 실행되지 않게 합니다.
- **예시 데이터 체험:** 백엔드 없이도 "로그인 없이 체험해 보기"로 화면을 볼 수 있도록 목 데이터 레이어를 두었습니다.

## 백엔드

| 영역 | 선택 | 이유 |
| --- | --- | --- |
| 언어·프레임워크 | Java 17, Spring Boot 3.5, Gradle | 백엔드를 맡은 팀원이 써 본 Spring Boot로 정해, 짧은 대회 기간에 익숙한 도구로 인증·보안(Spring Security)을 갖췄습니다. 1차 멘토링에서도 React·TypeScript와 Spring Boot 조합이 적절하다는 말씀을 들었습니다. |
| DB | PostgreSQL 16 + pgvector | 1차 멘토링 추천으로 MySQL에서 옮겼고, 별도 벡터 DB 없이 벡터 검색을 붙일 수 있도록 pgvector 확장을 켜 두었습니다(실제 벡터 검색은 자료 기반 챗봇과 함께 다음 순서). 로컬·기본 테스트는 H2, 배포용은 PostgreSQL이며, DB 전용 문법을 피해 두 환경에서 같은 테스트를 돌립니다. |
| DB 변경 관리 | Flyway | 스키마 변경을 버전 파일로 남깁니다. 앱(Hibernate)은 표를 바꾸지 않고 맞는지 검사만 하며, 표 변경은 마이그레이션 계정만 할 수 있어 앱이 뚫려도 표 구조는 바꾸지 못합니다. |
| 구조 규칙 | ArchUnit | 컨트롤러가 DB 엔티티를 그대로 응답하거나, 모델 호출이 하루 호출 한도를 세는 곳을 건너뛰고 바로 부르는 코드를 테스트가 막습니다. 사람과 AI 모두 문서의 규칙을 놓칠 수 있어, 깨지면 비용·보안에 바로 닿는 규칙은 자동 검사로 두었습니다. |
| 인증·보안 | Spring Security, JWT(Access) + HttpOnly 쿠키 Refresh Token(갱신마다 교체), BCrypt, 이메일 인증, 카카오·Google 로그인, Cloudflare Turnstile | 본인 데이터만 접근하게 하고, 카카오·Google 로그인은 같은 이메일의 기존 계정에 자동으로 붙이지 않고 비밀번호를 확인한 뒤 연결합니다. 회원가입의 자동 가입 방지로 계정을 늘려 AI 호출 한도를 우회하기 어렵게 했습니다. |
| AI 연동 | OpenAI·Anthropic·Google API (SDK 없이 HTTP로 직접 호출) | SDK 세 개를 쓰는 대신 HTTP 호출 하나를 거치게 해, 세 제공사의 시간 제한·오류 처리를 한곳에서 같게 다루고 대화 본문이 오류 메시지·로그에 남지 않게 했습니다. 세 모델이 같은 기준으로 따로 판단하고, 모델 이름은 환경변수로 고릅니다. 비용이 넘치지 않도록 기능별·사용자별·서비스 전체 하루 호출 상한을 설정값으로 두었고, 세 제공사 모두 API 입력을 모델 학습에 쓰지 않는 조건으로 씁니다. |
| 자료 본문 추출 | Apache PDFBox(PDF), PPTX는 슬라이드 XML을 직접 읽음 | 글을 뽑는 단계에서 외부 서비스를 쓰지 않도록 TXT·MD·PPTX·PDF를 서버 안에서 읽고, AI에는 사용자가 요청할 때 가린 본문만 보냅니다. 스캔 PDF는 지원하지 않고, PPTX는 푼 크기에 상한을 두어 압축 폭탄을 막습니다. |
| 배포 | 프론트 Vercel, 백엔드 AWS EC2 한 대 + Docker Compose(Caddy 자동 HTTPS → Spring Boot → PostgreSQL 16/pgvector) | 사용자에게 보이는 주소를 Vercel 하나로 두고 `/api`만 EC2로 넘겨, 로그인 쿠키와 CORS 설정을 단순하게 합니다. RDS·S3 대신 도커 볼륨을 써 비용과 설정을 줄였고, 데이터는 매일 백업(7일)과 12시간마다 디스크 스냅샷(7일)으로 두 겹 보관합니다. 운영에는 production 브랜치로 정한 버전만 내보냅니다. |

## 의존성 업데이트 (Renovate·Dependabot)

라이브러리 업데이트는 봇이 PR로 올리고, 합치는 것은 CI를 통과한 작은 업데이트만 자동으로 합니다. 설정은 레포의 [.github/renovate.json5](https://github.com/SpicyShrimpChip/MSG/blob/main/.github/renovate.json5)에 이유와 함께 적어 두었습니다.

- **Renovate (12/3부터 켬, [#351](https://github.com/SpicyShrimpChip/MSG/pull/351)):** 1.0 이상 패키지의 마이너·패치 업데이트만 main의 필수 검사(프론트·백엔드 CI)를 통과하면 자동으로 합치고, 0.x 패키지·메이저 업데이트·주간 lockfile 갱신은 사람이 보고 합칩니다. 자동으로 합쳐져도 main까지라, 운영 주소는 사람이 production으로 내보낼 때만 바뀝니다. 켠 뒤 12/11까지 Renovate PR 5개를 합쳤습니다.
- **Dependabot (보안 알림):** GitHub Dependabot은 취약점 알림만 켜 두고, 보안 업데이트 PR도 Renovate가 일정·대기 없이 바로 만듭니다. 두 봇이 같은 PR을 겹쳐 올리지 않게 하고, Dependabot이 GitHub 기본 토큰으로 합치면 main의 CI가 돌지 않아, 서버에 올릴 백엔드 이미지가 만들어지지 않기 때문입니다. Renovate를 켜기 전에는 Dependabot이 올린 보안 업데이트 PR 3개를 합쳤습니다.

## 더 보기

- [보일러플레이트 저장소](https://github.com/pandemoniummm/react-vite-boilerplate)
- [이 프로젝트 저장소](https://github.com/SpicyShrimpChip/MSG)
- [멘토링 기록 (1~5차)](mentoring/README.md)