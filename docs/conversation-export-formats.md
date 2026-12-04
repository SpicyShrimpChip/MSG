# 대화 내보내기 파일 구조

ChatGPT·Claude·Gemini에서 받은 내보내기 zip 안에 무엇이 들어 있고, 우리가 그중 무엇을 읽는지 정리한다.
세 서비스 모두 공식 형식 문서가 없어 실제 파일을 열어 확인했고, 형식은 예고 없이 바뀔 수 있다.
읽지 못하는 파일이 들어오면 이 문서와 실제 파일을 비교하는 것부터 시작한다.

- 받는 방법(메뉴 이름, 메일 제목)은 화면 안내 `/analysis/import/help/:service`(`pages/analysis/ExportHelpPage.tsx`)에 있다.
- 화면 흐름과 처리 규칙은 [frontend-guide.md 6절](frontend-guide.md), 필드를 읽는 자세한 방법은 `frontend/src/utils/conversation/` 각 파일 맨 위 주석에 있다.
- 실제 기록 파일은 레포에 넣지 않는다. 테스트는 구조만 흉내 낸 가짜 데이터로 쓰고, 이 문서에도 실제 이름·해시를 적지 않는다.

## 한눈에 보기

| 서비스 | 받는 파일 | 읽는 파일 | 대화 제목 | 마지막 확인 |
| --- | --- | --- | --- | --- |
| ChatGPT | zip 하나 (첨부 포함, 몇 GB) | `conversations-000.json`… 또는 `conversations.json` | 있음 | 2026-12-04 |
| Claude | 목록 파일(`manifest-….json`) + 항목별 zip 여러 개 | `conversations-000.zip` 안의 `conversations.json` | 대부분 비어 있음 | 2026-12-03 |
| Gemini | Google 테이크아웃 zip (2GB마다 나뉨) | `Takeout/<내 활동>/Gemini <앱>/<내활동>.html` | 없음 | 2026-12-02 |

읽을 파일을 고르는 규칙은 `archive.ts`, 대화 없이 알려진 파일 목록은 `KNOWN_NON_CONVERSATION_FILE`, 대화가 없는 zip을 올렸을 때의 안내는 `describeZipWithoutConversations`에 있다.

## ChatGPT

메일 링크로 zip 하나를 받는다. 첨부가 함께 들어 있어 몇 GB가 될 수 있다(실제 3.5GB). 아래는 2026-12-03에 실제 zip의 앞쪽(받다가 끊겨 맨 끝이 잘린 파일)에서 본 순서다.

```text
<긴 해시>-<날짜>-<id>.zip
├─ ads.json                         (읽지 않음)
├─ chat.html                        대화 전체를 웹 페이지로 만든 것 (읽지 않음, 실제 67MB)
├─ conversation_asset_file_names.json  첨부 파일 이름 → 원래 이름 (읽지 않음)
├─ conversations-000.json … -005.json  대화 배열, 100개씩 나뉨 (적으면 conversations.json 하나)
├─ file_<id>.dat · file-<id>.dat     대화에 올린 사진·파일, 확장자 없이 .dat (읽지 않음, 실제 2,226개)
└─ …                                 잘린 뒷부분. user.json · message_feedback.json · model_comparisons.json ·
                                     shared_conversations.json은 이전 확인(2026-11-01)에서 본 이름으로 코드가 알아본다
```

- 대화 파일이 zip 앞쪽에 오고 큰 첨부가 뒤에 온다. 그래서 받다가 끊겨 목차가 없는 zip도 앞에서부터 헤더를 따라가면 대화를 모두 건질 수 있다(3.5GB, 대화 527개 확인).
- 대화 하나: `id`·`conversation_id`, `title`, `create_time`·`update_time`(초 단위 숫자), `current_node`, `mapping`, 그 밖에 `default_model_slug`, `is_archived`, `is_study_mode`, `memory_scope` 등.
- 메시지는 `mapping`에 노드 id → `{ id, parent, message }` 트리로 들어 있다. 수정·다시 생성하기로 가지가 갈라지므로 `current_node`(마지막으로 본 가지)에서 `parent`를 따라 올라가 한 줄로 만든다. 두 파일 모두 노드의 `children`이 비어 있었다(코드는 `current_node`가 없을 때만 `children`을 쓴다).
- 메시지 하나: `author.role`, `content.content_type`, `content.parts`, `create_time`, `metadata`(`attachments`, `content_references`, `model_slug` 등).
- 역할은 `user`·`assistant`만 읽는다. `content_type`은 `text`·`multimodal_text`(`parts`)·`code`만 읽고, 생각 과정(`thoughts`·`reasoning_recap`)·맞춤 지침·도구 실행은 건너뛴다. `metadata.is_visually_hidden_from_conversation`인 메시지도 건너뛴다.
- 답변 글에 화면에는 안 보이는 출처·위젯 표시(사용자 영역 문자 U+E200~U+E202로 감싼 것)가 섞여 있어 지운다. 출처 위치는 `metadata.content_references`에 따로 있다.
- 웹 검색 답변에는 위젯을 그리는 태그가 글자로 섞여 온다(`<row>`·`<box>`·`<title>`·`<text>`·`<badge>`, 그림 `<AsyncImage/>`, 출처 `<Cite refs=…/>`, 링크 `<Link ref=… title="…"/>`). 알려진 태그만 지우고 `<Link>`는 제목 글자를 남긴다(`stripWidgetTags`). 코드 블록·`코드`·모르는 태그는 건드리지 않는다.
- 첨부는 `metadata.attachments`에 이름·종류만 있다. 길게 붙여 넣은 글도 첨부가 되고 내용은 없다.

### 작은 계정의 온전한 zip (2026-12-04 확인, 대화 6개)

잘리지 않은 zip은 이런 모양이었다. 위 3.5GB 파일과 이름이 다른 곳이 있어 계정·시기에 따라 다른지는 모른다.

```text
<긴 해시>-<날짜>-<id>.zip
├─ conversations.json                 대화 배열 하나 (100개를 넘지 않아 나뉘지 않음)
├─ index.html                         대화 전체를 웹 페이지로 만든 것 (읽지 않음, 17.6MB). 위 파일에서는 chat.html이었다
├─ file_<id>.dat                      대화에 올린 사진 (읽지 않음)
├─ conversation_asset_file_names.json · ads.json · user.json   (읽지 않음)
└─ 새로 본 파일 (모두 읽지 않음): export_manifest.json · sites/export_manifest.json · library_files.json ·
   conversation_summaries.json · sectioned_conversations.json · user_settings.json · THIRD_PARTY_NOTICES.txt
```

- **읽는 방법에는 변화가 없다.** 6개 모두 오류 없이 읽혔고, 수정 전 가지는 빠지고 사진은 `[이미지]`로 바뀐다. 알려진 파일 이름 목록(`KNOWN_NON_CONVERSATION_FILE`)을 늘릴 필요는 없었다(zip에서는 대화 파일만 골라 읽는다).
- **브랜치 대화:** "브랜치 · "가 붙은 제목의 별도 대화로 들어오고, 원본의 앞부분 메시지를 노드 id까지 똑같이 복사해 가진다. 분기한 메시지(복사분의 끝)에만 `branching_from_conversation_title`이 붙는다. 앞부분이 똑같은 원본이 같은 가져오기 안에 있으면 복사분을 빼고 분기 뒤 메시지만 남긴다(`merge.ts`의 `dropCopiedPrefixes`). 원본이 없거나 앞부분이 다르면 그대로 두고, 브랜치끼리는 서로의 원본으로 치지 않는다(브랜치의 브랜치는 걸러지지 않는다).
- **프로젝트 대화:** 일반 대화처럼 들어오고 `conversation_template_id`(`g-p-…`)로 묶을 수 있다. 프로젝트 이름·지침은 zip에 없고, `library_files.json`에는 파일 목록만 있다. `memory_scope`는 `project_v2`로 표시된다.
- **Work 대화는 들어 있지 않았다.** 데스크탑 앱의 Work로 만든 대화 3개(공유 링크가 걸린 것, 보관한 것 포함)는 `conversations.json`·`index.html` 어디에도 없었고 웹에서도 보이지 않았다. 이유는 모른다(2026-12-04 한 계정에서만 확인).
- **좋아요**는 누르지 않은 계정이라 파일에 있는지 알 수 없다(`message_feedback.json`은 없었다).

## Claude

먼저 **목록 파일**(`manifest-<id>-….json`)을 받고, 그 안의 링크로 항목별 zip을 하나씩 받는다. 링크는 24시간 동안만 열린다.

```text
manifest-<id>-….json               목록 파일 (대화 없음)
  created_at, version, instructions, total_files,
  data_files[]: filename, category, part, batch_index, export_url
conversations-000.zip
└─ conversations.json              대화 배열 (실제 파일 31MB)
light_metadata-000.zip
├─ users.json                      계정 정보 (읽지 않음)
└─ login_history.json              로그인 기록 (읽지 않음)
projects-000.zip
└─ projects/<id>.json              프로젝트마다 하나 (읽지 않음)
memories-000.zip
└─ memories/<id>.json              메모리 (읽지 않음)
feedback-000.zip
└─ reflections/<id>.json           (읽지 않음)
claude_code_cloud-000.zip
└─ claude_code_cloud/routines.json · routine_runs.json   (읽지 않음)
```

- 목록 파일을 올리면 `manifest.ts`가 알아보고 대화 zip 링크만 보여 준다. 우리 서버가 그 링크를 대신 열지 않는다(claude.ai 로그인이 필요하고, 원본이 서버로 오면 안 된다).
- 대화 zip이 아닌 다른 zip(`users.json`·`projects/` 등이 든 것)을 올리면 `conversations-000.zip`을 올리라고 안내한다.
- 대화 하나: `uuid`, `name`(제목, 대부분 빈 글자라 첫 질문으로 만든다), `summary`, `created_at`, `updated_at`, `account`, `chat_messages[]`.
- 메시지 하나: `uuid`, `parent_message_uuid`, `sender`(`human`·`assistant`), `created_at`, `text`, `content[]`, `attachments[]`, `files[]`.
- `content[]` 블록 종류는 `text`, `thinking`, `tool_use`, `tool_result`, `image`, `document`, `injected_prompt_block`, `flag`가 보였다. 화면에 보이던 글인 `text` 블록만 모은다. 메시지의 `text` 필드에는 생각 과정·도구 실행 기록이 섞여 있어 쓰지 않는다.
- `attachments[].extracted_content`에는 올린 문서의 추출 글이 들어 있다. 학습 자료·개인 문서일 수 있어 가져오지 않고 `[첨부 파일]` 표시만 남긴다. `files[]`는 이름만 있고(이름이 null인 것도 많다) 이미지와 문서가 섞여 있다.
- **가지:** 메시지를 수정하거나 다시 생성하면 같은 `parent_message_uuid`를 가진 메시지가 여럿 생기고, `chat_messages`에는 모든 가지가 시간 순서로 섞여 있다(실제 파일에서 대화 162개 중 52개). ChatGPT의 `current_node` 같은 "마지막으로 본 가지" 표시는 보이지 않았다. 지금 `claude.ts`는 `chat_messages`를 순서대로 모두 읽어서 수정 전 질문·다시 생성 전 답변도 함께 들어간다.

## Gemini

Google 테이크아웃에서 "내 활동" 중 "Gemini 앱"만 골라 받는다. 활동 기록 형식은 기본값 HTML이어야 한다.

```text
takeout-<날짜>-1-001.zip            [다운로드]로 받은 것. 2GB를 넘으면 -002, -003 …으로 나뉜다
└─ Takeout/
   └─ 내 활동/                       폴더 이름은 계정 언어를 따른다 (영어 계정은 My Activity로 예상)
      └─ Gemini 앱/
         ├─ 내활동.html              활동 기록 (이것만 읽는다)
         └─ <원래 이름>-<16자리 해시>(_n).<확장자>   대화에 올린 사진·파일 (읽지 않음)
takeout-<날짜>-001.zip              [보고서 보기]로 받은 것
└─ Takeout/archive_browser.html     목차 페이지 (대화 없음, 올리면 안내)
```

- 활동 기록 HTML은 활동(`<div class="outer-cell …">`) 하나가 **질문 하나와 답변 하나**다. 최신 활동이 위에 온다.
- 활동 하나: 맨 위 줄 "Gemini 앱"(서비스 이름) → 본문 칸(`mdl-typography--body-1`)에 질문 줄들, 첨부("파일 N개 첨부됨." + 파일 링크 줄), 날짜(`2026. 10. 30. 오전 2:15:20 KST`), 답변 HTML → 설명 칸에 제품, 대화 주소(`https://gemini.google.com/app/<id>`), 기록된 이유.
- 같은 대화 주소끼리 묶어 대화를 만든다. 대화 주소가 없는 활동(캔버스 만들기, 의견 삭제 등)은 대화가 아니라 건너뛴다.
- **대화 제목 칸이 없다.** Gemini 왼쪽 목록의 제목은 Gemini가 따로 만든 것이라 기록에 없어서 첫 질문으로 만든다.
- 질문 앞뒤에 기록 종류 글이 줄바꿈 없는 공백(U+00A0)으로 붙는다. 앞에 "분기된", 뒤에 "항목을 검색함"이 보였다(다른 언어 계정의 글은 확인 못 함).
- **분기:** 대화를 분기하면 원래 대화 전체가 새 대화 주소로 복사되고, 복사된 활동마다 "분기된"이 붙으며 시각도 분기한 순간(1분 안)으로 찍힌다. 원래 대화가 기록에 없을 수도 있고, 있어도 질문 글이 완전히 같지는 않아 어디서 갈라졌는지 알 수 없다. 그래서 분기한 대화는 통째로 읽고 제목 앞에 "(분기) "를 붙인다. 분기 뒤에 새로 한 질문이 기록되는지는 확인하지 못했다.
- **Gemini 목록에서 지운 대화도 들어 있다.** 실제 파일에서 목록에 보이는 대화는 2개였는데 기록에는 9개가 있었다.
- 테이크아웃이 크기별로 나눈 zip 중 첨부만 든 조각은 오류 없이 건너뛴다.
- 확인하지 못한 것: JSON 형식 기록(올리면 HTML로 다시 받으라고 안내한다), 다른 언어 계정의 폴더·파일 이름과 기록 종류 글.

## 형식이 바뀌었을 때

1. 실제 파일에서 파일 이름과 JSON 키·HTML 구조만 본다. 대화 내용은 열어 보지 않고, 레포·PR·이슈에 붙여 넣지 않는다.
2. 이 문서와 다른 점을 찾고, 해당 `sources/*.ts`와 테스트의 가짜 데이터를 같은 모양으로 고친다.
3. 이 문서의 구조와 "마지막 확인" 날짜를 고친다.
