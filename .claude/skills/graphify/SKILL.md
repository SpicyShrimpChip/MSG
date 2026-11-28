---
name: graphify
description: MSG 코드 관계 그래프(graphify)로 "X를 바꾸면 어디가 깨지나", "이 메서드를 누가 부르나", 낯선 영역의 구조처럼 여러 파일에 걸친 의존·영향 범위 질문에 답할 때 쓴다. 한두 파일 수정, 글자 찾기, 평소 구현에는 쓰지 않고 Grep·Read를 쓴다. 사용자가 /graphify라고 하면 그래프를 다시 만든다.
---

# 코드 관계 그래프(graphify)

그래프는 코드만 구문 분석(AST)해서 만든다. LLM·API 키가 필요 없고 토큰이 들지 않는다. `graphify-out/`은 gitignore라 컴퓨터마다 따로 만든다.

## 먼저 확인

1. `graphify --version`이 실패하면 "처음 설정"으로 간다. 설치 전에 사용자에게 "코드 그래프 도구를 설치할까요?"라고 묻고, 싫다고 하면 Grep·Read로 계속한다.
2. `graphify-out/graph.json`이 없으면 "처음 설정"의 3번부터 한다.
3. `/graphify`로 불렸으면 레포 루트에서 `graphify update .`로 그래프를 다시 만들고 노드·간선 수를 알린다.

## 쓰는 법

질문은 코드 이름(영어)으로 한다.

- 한 노드와 연결: `graphify explain "WithdrawalService"`
- 바꾸면 영향 받는 곳: `graphify affected "WithdrawalService"`
- 두 지점 사이 경로: `graphify path "UserController" "UserRepository"`
- 넓은 질문: `graphify query "withdraw user data cleanup" --budget 1500` (낱말로 시작 노드를 찾으므로 영어 코드 낱말로 묻는다. 잘리면 출력이 알려 주는 budget으로 다시)

- 호출 간선은 클래스가 아니라 메서드 노드에 붙는다. 누가 부르는지는 메서드 노드(`.withdraw()`)로 묻는다.
- 같은 이름이 여러 파일에 있으면 종료 코드 3과 후보 목록이 나온다. `<경로>::.withdraw()`나 노드 id로 다시 묻는다. 못 찾으면 종료 코드 4다.

## 그래프에 없는 것 (Grep으로 찾는다)

- 프론트 API 함수 ↔ 백엔드 컨트롤러 경로 문자열
- HTTP 통합 테스트가 부르는 경로
- SQL, Flyway 마이그레이션, DB CASCADE
- 주석과 문서

## 처음 설정 (컴퓨터마다 한 번, 사용자가 허락한 뒤)

1. `uv --version`이 실패하면 사용자에게 uv 설치를 부탁한다(https://docs.astral.sh/uv/).
2. `uv tool install "graphifyy[mcp]"`. `[mcp]`를 빼면 explain·query·path가 anyio 없음으로 실패한다.
3. 레포 루트에서 `graphify extract . --code-only`로 그래프를 만든다(20초 안팎).
4. 커밋·브랜치 전환 때 바뀐 코드만 다시 분석하도록 `graphify hook install`을 한다. husky 때문에 훅이 `frontend/.husky/`에 생기고 내 컴퓨터 경로가 들어가므로 커밋하지 않는다.
   - `.git/info/exclude`에 `/frontend/.husky/post-checkout`, `/frontend/.husky/post-commit`, `/frontend/.husky/post-merge`, `/frontend/.husky/post-rewrite` 네 줄을 넣는다.
   - 같이 바뀐 `.gitattributes`는 `git checkout -- .gitattributes`로 되돌린다.

## 업그레이드

`uv tool install --force "graphifyy[mcp]@latest"`. 업그레이드 뒤 첫 빌드는 캐시 형식이 바뀌어 전체를 다시 분석할 수 있다(시간만 걸림).

## 하지 않는 것

- `graphify install`은 하지 않는다. 원본 스킬을 전역(`~/.claude/skills/graphify`)에 깔아 모든 프로젝트에 퍼진다. 이 레포 스킬이 대신한다. 업그레이드 뒤 그 폴더가 생겼으면 사용자에게 알리고 지운다.
- `--code-only` 없는 extract나 원본의 `/graphify` 전체 과정처럼 문서·이미지까지 분석하는 일은 LLM을 부르므로 하지 않는다.
- `graphify-out/`, husky 폴더의 graphify 훅, `.gitattributes` 변경은 커밋하지 않는다.
