# 경쟁 사례

> 📅
>
> 다른 서비스의 내용은 2026년 11월 25일, MSG 내용은 12월 11일 기준입니다. 각 서비스의 공식 도움말·블로그로 확인한 내용만 적었고, 보도로만 확인한 내용은 "보도 기준"으로, 확인하지 못한 부분은 "확인하지 못함"으로 표시했습니다. "확인하지 못함"은 기능이 없다는 뜻이 아닙니다.

## 왜 살펴봤는가

학생들은 이미 ChatGPT·Claude·Gemini의 공부 기능과 NotebookLM 같은 도구로 공부하고 있습니다. 각 서비스가 잘하는 것과 아직 비어 있는 자리를 확인해, MSG가 겹치지 않고 채울 수 있는 부분에 집중하기 위해 살펴봤습니다.

## 서비스별 비교

| 서비스 | 잘하는 일 | 아직 비어 있는 자리 | 그래서 MSG가 고른 것 |
| --- | --- | --- | --- |
| ChatGPT (공부 모드·메모리) | 공부 모드가 단계별로 질문하고 퀴즈를 내며 이해를 돕습니다. 메모리를 켜면 저장된 메모리와 지난 대화를 참고해 공부 모드도 개인화합니다 [1][2] | 기록은 ChatGPT 안에서만 이어집니다. 개념별로 아는 것과 모르는 것을 따로 보여 주는 화면은 공식 자료에서 확인하지 못했습니다 | ChatGPT·Claude·Gemini 대화를 모아 개념별로 진단하고, 판단 근거를 함께 표시 |
| Claude (메모리·지난 대화 검색) | 대화하며 메모리를 주제 단위로 저장하고, 사용자가 이를 보고 고칠 수 있습니다(무료 요금제 포함). 다른 AI의 메모리를 가져오는 기능도 시험 중입니다. 유료 요금제에서는 지난 대화를 찾아 참고합니다 [3]. 학습용 모드(Learning)는 답을 바로 주지 않고 질문으로 이끕니다. 대학용(Claude for Education)으로 먼저 발표했고 [11], 2025년 8월 모든 사용자에게 열렸다는 것은 보도 기준입니다 [10] | 가져오는 것은 사용자 정보와 맥락을 요약한 메모리입니다. 개념별 학습 상태를 정리하는 기능은 확인하지 못했습니다 | ChatGPT·Claude·Gemini 세 서비스의 공부 대화를 한곳에 모아 개념 단위로 정리 |
| Gemini (가이드 학습·학습 노트북·대화 가져오기) | Guided Learning이 질문을 이끌며 단계별로 설명합니다. 학습 노트북(study notebooks)은 올린 자료로 진단 퀴즈를 내고, 학습 목표를 주제별로 강점·보완할 부분·시작 전으로 나눠 보여 줍니다. ChatGPT·Claude 내보내기 파일과 메모리를 가져와 대화를 이어 갈 수 있습니다 [4][5][8] | 학습 노트북의 진단은 올린 자료와 퀴즈, Gemini 안의 기록을 바탕으로 합니다. 다른 서비스에서 가져온 대화를 진단에 쓰는지, 판단마다 근거가 된 대화 문장을 보여 주는지는 확인하지 못했습니다. 가져온 데이터는 Gemini 활동에 저장되며 모델 학습을 포함한 서비스 개선에 쓰일 수 있다고 안내합니다 [5] | 보내기 전에 브라우저에서 개인정보를 가리고 고른 대화만 보내며, 학습에 쓰지 않는 API로 분석 |
| NotebookLM | 올린 자료로 퀴즈·플래시카드·학습 가이드를 만들고, 설명에 자료 출처를 붙입니다. 퀴즈·플래시카드 진도는 다음 세션까지 저장됩니다 [6][9] | 출발점이 올린 자료입니다. 다른 AI와 나눈 공부 대화를 가져오는 공식 기능은 확인하지 못했습니다 | 자료와 퀴즈로 시작하는 경로와 AI 대화로 시작하는 경로를 모두 두고, 퀴즈 결과와 대화 판단을 같은 개념 기준의 숙련도로 합침 |
| Khanmigo (Khan Academy) | Khan Academy 콘텐츠 안에서 질문을 이끌며 가르치고, 풀이 기록·선수 기능을 참고합니다 [7] | 주로 Khan Academy 콘텐츠 안에서 동작합니다. 다른 AI와 나눈 대화를 가져오는 기능은 확인하지 못했습니다 [7] | 과목에 상관없이 사용자의 자료와 대화를 입력으로 사용 |

각 서비스는 자기 안에서의 공부를 잘 돕고, 다른 서비스의 기록 가져오기와 학습 목표별 진단은 Gemini도 제공합니다. MSG의 차이는 진단을 어떻게 내리고 보여 주는지에 있습니다. GPT·Claude·Gemini가 서로의 답을 보지 않고 따로 판단하고, 의견이 갈리면 하나로 정하지 않고 갈렸다고 보여 줍니다. 의견이 같더라도 실제 퀴즈 결과가 같은 방향일 때만 "검증 완료"로 표시합니다. 숙련도는 AI가 아니라 정해진 규칙의 코드로 계산하고, 판단마다 근거가 된 대화 문장과 퀴즈 결과를 함께 보여 줍니다. 원본 대화 파일은 브라우저에서 개인정보를 가린 뒤 고른 대화만 서버로 보냅니다.

### 출처

1. [ChatGPT 공부 모드 도움말 (OpenAI)](https://help.openai.com/en/articles/11780217-using-study-mode-in-chatgpt)
2. [ChatGPT 메모리 FAQ (OpenAI)](https://help.openai.com/en/articles/8590148-memory-faq)
3. [Claude 대화 검색과 메모리 도움말 (Anthropic)](https://support.claude.com/en/articles/11817273-use-claude-s-chat-search-and-memory-to-build-on-previous-context)
4. [Guided Learning in Gemini (Google 블로그)](https://blog.google/products-and-platforms/products/education/guided-learning/)
5. [다른 AI 플랫폼에서 Gemini로 가져오기 (Gemini 도움말)](https://support.google.com/gemini/answer/16868299)
6. [NotebookLM 학생용 기능 (Google 블로그)](https://blog.google/innovation-and-ai/models-and-research/google-labs/notebooklm-student-features/)
7. [Khanmigo를 쓸 수 있는 곳 (Khan Academy 도움말)](https://support.khanacademy.org/hc/en-us/articles/13982530363533-Where-can-I-access-Khanmigo-while-working-on-Khan-Academy), [AI 튜터 개발 회고 (Khan Academy 블로그)](https://blog.khanacademy.org/how-khan-academy-is-building-a-better-ai-tutor-our-most-recent-learnings/)
8. [Gemini 앱의 학습 노트북 (Google 블로그, 2026-06-25)](https://blog.google/innovation-and-ai/products/gemini-app/gemini-study-notebooks/)
9. [NotebookLM 진도 저장·대화 기록 업데이트 (Google Workspace 업데이트, 2026-03-20)](https://workspaceupdates.googleblog.com/2026/03/new-ways-to-customize-and-interact-with-your-content-in-NotebookLM.html)
10. [Claude 학습용 모드 전체 사용자 확대 보도 (Dataconomy, 2차 출처, 2025-08-15)](https://dataconomy.com/2025/08/15/anthropic-extends-claudes-learning-mode-to-all-users)
11. [Claude for Education 발표 (Anthropic)](https://www.anthropic.com/news/introducing-claude-for-education)