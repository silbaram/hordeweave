# 에셋 장부 (`art/assets.json`)

[asset-sourcing](../SKILL.md)이 쓰는 파일의 칸과 검사 조건이다. 예시는 [example-assets.json](../assets/example-assets.json)이다.

경로는 모두 게임 프로젝트 폴더 기준의 상대 경로다. 프로젝트 폴더는 검사기의 `--project`로 주고, 주지 않으면 장부가 있는 폴더의 위 폴더다(`art/assets.json`이면 프로젝트 폴더).

## 칸

| 칸 | 뜻 |
|---|---|
| `format` | `asset-sourcing-v1` |
| `direction` | 그림 방향 파일 경로. 없으면 `art/direction.json`. 예산(`budgets`)과 의미(`meanings`)를 여기서 읽는다 |
| `commercial` | 게임을 상업적으로 낼지(`true`·`false`). 사용자가 정한다. 아직 묻지 않았으면 `null`. 비상업 라이선스를 거르는 데 쓴다 |
| `wanted[]` | 데이터에서 하나씩 그려야 하는 목록 하나. `name`, `file`(데이터 JSON), `list`(목록까지의 점 경로. 예: `cards`, `content.enemies`. 최상위가 목록이면 비운다), `key`(없으면 `id`), `asset_class`(있으면 덮는 에셋이 이 예산을 써야 한다), `skip`(`field`와 `values`: 안 쓰는 항목 표시) |
| `assets[]` | 에셋 하나. 같은 그림을 나눠 쓰는 여러 데이터 항목은 에셋 하나로 적는다 |
| `assets[].id` | 영문 소문자로 시작하고 영문 소문자, 숫자, 밑줄만 쓴다 |
| `assets[].asset_class` | 그림 방향 `budgets`의 이름 |
| `assets[].route` | 구하는 길. `made`(직접 만듦), `pack`(받은 에셋 묶음), `generated`(AI 생성), `commissioned`(사람에게 맡김). 길마다 확인할 것은 [routes.md](routes.md) |
| `assets[].status` | `planned`(아직 없음), `placeholder`(임시. 최종 전에 바꾼다), `draft`(최종 후보), `approved`(사용자가 승인) |
| `assets[].wanted`, `covers` | 함께 쓴다. 어느 `wanted`의 어느 데이터 id들을 이 에셋이 덮는지. 데이터 밖의 에셋(화면 틀, 예고 아이콘)은 둘 다 뺀다. 한 데이터 id는 게임에 들어갈 에셋 하나만 덮는다 |
| `assets[].meanings` | 이 에셋이 나르는 그림 방향 `meanings`의 id. 바꿀 때 읽힘이 바뀌는지 보는 근거다 |
| `assets[].files` | 파일 경로 목록. `planned`만 비워도 된다. 코드로 그린 에셋(CSS, 코드 안의 SVG)은 그 코드가 있는 파일을 적고 어느 부분인지 `note`에 적는다 |
| `assets[].frames` | 시트일 때 `[가로 칸, 세로 칸]`. 없으면 `[1, 1]`. 2D 예산은 한 칸 크기로 본다 |
| `assets[].actions` | 동작 이름 → `files`(파일 목록)와 `frames`(없으면 `[1, 1]`). 그림 방향의 `motion.actions`에 이 종류의 동작 목록이 있으면 그 동작을 모두 적는다. 동작 파일도 `files`와 같이 크기를 본다. 코드로 움직이는 동작(CSS 애니메이션 등)은 그 코드 파일을 적는다. 3d 예산 종류의 동작은 모델 안의 애니메이션이다: `files`에 그 모델(GLB·glTF, `files`와 같은 파일이어도 된다)을 적고, 모델의 `animations[].name`이 동작 이름과 같아야 한다. `frames`는 보지 않는다 |
| `assets[].source` | `author`(만든 사람이나 팀), `url`(받은 곳), `tool`(만든 도구나 생성 모델), `terms_url`(생성 서비스나 모델의 약관) |
| `assets[].license` | `name`(라이선스 이름. 예: `CC0-1.0`, `CC-BY-4.0`, 팀 소유, 계약), `terms`(무엇까지 쓸 수 있나: 상업 사용, 수정, 재배포), `commercial_use`(상업 사용이 되면 `true`), `attribution`(표기가 필요하면 `true`), `credit`(표기할 문장), `checked`(조건을 확인한 날 YYYY-MM-DD). `commercial_use`와 `attribution`은 원문을 읽고 적는다. 검사기는 이름이 아니라 이 두 칸으로 거른다 |
| `assets[].approved` | `approved` 상태일 때 `date`(YYYY-MM-DD)와 `by` |
| `assets[].note` | 자유 메모 |

## 검사 표

`scripts/check_assets.py`가 보는 조건이다. 조건과 예외는 이 표에만 적는다.

| 검사 | 오류 | 경고 |
|---|---|---|
| 형식 | 최상위가 객체가 아니다. `format`이 틀렸다. `commercial`이 없거나 `true`·`false`·`null`이 아니다. `wanted`·`assets`가 목록이 아니다 | `commercial`이 `null`이다 |
| 그림 방향 | `direction` 파일이 없거나 읽히지 않는다. `asset_class`나 `wanted.asset_class`가 그 `budgets`에 없다. `meanings`의 id가 그 `meanings`에 없다 | `approved` 에셋이 있는데 그림 방향이 `approved`가 아니다 |
| 에셋 | `id`가 없거나 겹친다(겹친 항목은 더 보지 않는다). `id`가 영문 소문자로 시작하지 않거나 영문 소문자, 숫자, 밑줄 밖의 글자가 있다. `route`나 `status`가 표의 값이 아니다. 이름이어야 할 칸(`asset_class`, `wanted`, `meanings`의 항목, `wanted.key`, `skip.field`)이 글자가 아니다 | |
| 덮기 | `wanted`의 데이터 파일이 프로젝트 밖이거나 없거나 `list`가 목록이 아니다. `skip`에 걸리지 않은 데이터 id를 덮는 에셋이 없다. 에셋의 `wanted`가 목록에 없다. `covers`가 비었다. 덮는 에셋의 `asset_class`가 `wanted.asset_class`와 다르다 | `covers`의 id가 데이터에 없다. 한 데이터 id를 에셋 둘 이상이 덮는다 |
| 권리 (`planned` 제외) | `source.author`가 없다. `license.name`이나 `license.terms`가 없다. `pack`·`generated`·`commissioned`인데 `license.checked`가 달력에 있는 날짜가 아니다. `pack`인데 `source.url`이 없다. `generated`인데 `source.tool`이나 `source.terms_url`이 없다. `license.commercial_use`나 `license.attribution`이 `true`·`false`가 아니다. `attribution`이 `true`인데 `credit`이 없다. `commercial`이 `true`인데 `commercial_use`가 `false`다 | `commercial`이 `null`인데 `commercial_use`가 `false`다. 라이선스 이름이 `commercial_use`, `attribution`과 어긋나 보인다: 이름에 `NC`가 따로 있거나 `NonCommercial`·`Non-Commercial`이 있는데 `commercial_use`가 `true`다. 이름에 `BY`가 따로 있거나 `Attribution`이 있는데 `attribution`이 `false`다 |
| 승인 | `approved`인데 `approved.date`(달력에 있는 날짜)나 `by`가 없다 | |
| 동작 | `actions`가 객체가 아니다. `draft`·`approved` 에셋에 그림 방향 `motion.actions`의 동작이 없다. 동작이 객체가 아니다. 동작에 `files`가 없다. 동작의 `frames`가 양의 정수 두 개가 아니다. 동작 파일은 아래 파일·크기 검사와 같다(`planned`도 경로는 본다). 3d 종류의 동작 파일이 모델 파일이나 코드 파일이 아니다. 모델에 동작 이름과 같은 `animations[].name`이 없다(에셋의 `files`에 있는 모델은 크기를 두 번 보지 않는다) | `placeholder` 에셋에 동작이 없다. 목록에 없는 동작이다. 그림 방향의 `motion.actions`에 이 종류가 없는데 동작을 적었다 |
| 파일 | `planned`가 아닌데 `files`가 비었다. 경로가 절대 경로이거나 프로젝트 밖이다(`planned`도). 파일이 없다 | |
| 2D 크기 (PNG·GIF·JPEG, 2d 예산) | 이미지가 `frames`로 나뉘지 않는다. 한 칸이 `size_px`보다 가로나 세로로 크다 | 한 칸이 `size_px`보다 작다. 이미지 크기를 읽지 못했다. 그 밖의 형식이다(크기를 보지 않는다. 아래 코드 파일은 빼고) |
| 3D (GLB·glTF, 3d 예산) | 2d 예산에 모델 파일이 있다. 파일을 읽지 못했거나 JSON이 객체가 아니다. 삼각형이 `max_tris`보다 많다. 텍스처(파일 안, `data:` 주소, 옆의 파일)나 3d 예산의 낱장 이미지의 긴 변이 `texture_px`보다 크다. 옆의 텍스처 파일이 프로젝트 밖을 가리킨다 | 텍스처 크기를 읽지 못했다. 텍스처가 바깥 주소(http 등)다. 면이 아니거나 접근자가 없는 프리미티브를 세지 않았다 |
| 출시 전 (`--release`) | 에셋이 `approved`가 아니다. 그림 방향이 `approved`가 아니다. `commercial`이 `null`이다 | |

검사의 한계:

- 삼각형은 메시 정의마다 한 번 센다. 같은 메시를 여러 번 놓은 장면은 놓은 수만큼 늘지 않는다.
- 코드 파일(CSS·SCSS·LESS, HTML, JS·TS, SVG, 셰이더, GDScript·C#·Lua)은 크기를 보지 않고 경고도 내지 않는다. 결과의 `summary.code_files`에 에셋과 파일을 적는다. 코드로 그린 에셋은 실제 화면에서 예산과 견준다.
- GLB·glTF 말고 다른 3D 형식(FBX, OBJ, blend)은 크기를 보지 않는다. 그런 파일은 Blender 검사 도구로 따로 본다([roblox-art-pipeline 검사 도구](../../roblox-art-pipeline/references/asset-validation.md)).
- 모델의 실제 크기(m)와 축은 보지 않는다. 엔진이나 Blender에서 그림 방향의 `units`와 견준다.
- 라이선스는 `commercial_use`와 `attribution` 칸만 믿는다. 약관을 읽고 그 칸과 `terms`에 옮기는 것은 에이전트와 사용자다. 이름 경고는 흔한 이름만 알아본다. 검사 통과는 권리 확인이 아니다.
