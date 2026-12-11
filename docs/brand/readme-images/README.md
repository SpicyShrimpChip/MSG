# README 그림 원본

README 배너, 흐름도 두 개, 링크 공유 사진(`frontend/public/og.png`)의 원본과 다시 만드는 스크립트입니다.

| 파일 | 내용 |
| --- | --- |
| `banner.src.svg` | README 배너. 글자가 살아 있어 직접 고칠 수 있습니다 |
| `og.src.svg` | 링크 공유 사진(1200×630) |
| `build.mjs` | 배너·흐름도를 `docs/images/`에 만듭니다. 흐름도 카드 내용은 이 파일 안에 있습니다 |

## 다시 만들기

1. `cd frontend && npm install --no-save opentype.js@1.3.4` (글자를 외곽선으로 바꾸는 도구. 패키지 파일은 바뀌지 않습니다)
2. `node ../docs/brand/readme-images/build.mjs` (링크 공유 사진도 만들려면 끝에 `--og`, Chrome 필요)

그림은 사이트 밝은 화면 색에 맞춘 한 벌만 둡니다. README의 화면 캡처가 밝은 화면이라, GitHub를 어두운 화면으로 봐도 그림과 캡처의 톤이 같게 보이도록 어두운 그림은 만들지 않습니다.

GitHub는 README 그림에서 웹 글꼴을 불러오지 못해 보는 사람 컴퓨터의 글꼴로 그립니다. 그래서 `docs/images/`의 그림은 글자를 Pretendard 외곽선으로 바꿔 넣습니다. 바뀐 그림은 GitHub가 5분쯤 캐시하니, 바로 안 바뀌면 강력 새로고침합니다.
