# 그림 방향 파일 (`art/direction.json`)

[art-direction](../SKILL.md)이 쓰는 파일의 칸과 검사 조건이다. 예시는 [example-direction.json](../assets/example-direction.json)이다.

## 칸

| 칸 | 뜻 |
|---|---|
| `format` | `art-direction-v1` |
| `status` | `draft`(고른 뒤 샘플 승인 전) 또는 `approved` |
| `dimension` | `2d`, `3d`, `mixed` |
| `camera` | 화면을 보는 방식. 예: 고정 화면, 위에서 비스듬히, 3인칭 뒤 |
| `style.family` | 그림체 한 줄. 예: 굵은 외곽선 평면 일러스트, 로우폴리 단색 면 |
| `style.mood` | 분위기 낱말 1~3개 |
| `style.references[]` | `ref`(경로나 주소와 설명)와 `rights`(누구 것이고 무엇까지 쓸 수 있는지) |
| `palette.colors` | 이름 → `#RRGGBB` |
| `palette.backgrounds` | 의미 색이 놓이는 배경 색의 이름 목록 |
| `meanings[]` | 플레이어가 구분해야 하는 것 하나. `id`, `what`(뜻), `group`(서로 구분해야 하는 묶음), `color`(팔레트 이름), `on`(놓이는 배경 이름 목록. 없으면 `palette.backgrounds` 전부), `cue`(색 말고 구분할 단서), `source`(규칙, 가설, 사용자 중 어디서 나왔나) |
| `budgets[]` | 에셋 종류 하나. `asset_class`, `kind`(`2d`·`3d`). 2d는 `size_px: [가로, 세로]`, 3d는 `max_tris`와 `texture_px` |
| `units` | 3d·mixed만. `meters_per_unit`, `up`, `forward`(`+X` `-X` `+Y` `-Y` `+Z` `-Z`) |
| `motion.feel` | 움직임의 느낌 한 줄. 예: 짧고 단단하게 멈춘다, 튀거나 출렁이지 않는다 |
| `motion.timings` | 이름 → 밀리초. 예: `{"tap": 120, "move": 250}` |
| `motion.fps` | 프레임 애니메이션의 초당 장수. 없어도 된다 |
| `motion.reduced` | 게임이 움직임을 줄이는 방법. 설정 이름과 처음 값(예: 기기 설정을 따름) |
| `motion.moves[]` | 화면에서 움직이는 것 하나. `id`, `what`(무엇이 어떻게 움직이나), `trigger`(언제: 규칙의 사건이나 입력), `timing`(`timings`의 이름, 또는 규칙이 시간을 정하면 `rule`과 그 규칙을 적은 `rule`), `meanings`(나르는 뜻의 id, 없어도 된다), `reduced`(움직임을 줄였을 때의 모습), `blocks_input`(끝날 때까지 입력을 기다리게 하면 `true`), `shake`(화면을 흔들면 `true`), `flashes_per_sec`(번쩍이면 초당 횟수) |
| `motion.actions` | 에셋 종류(`budgets`의 이름) → 동작 이름 목록. 예: `{"enemy": ["idle", "attack", "hit", "defeat"]}`. 장부 검사기가 에셋마다 본다 |
| `motion.samples[]` | `move`(`moves`의 id), `clip`(이 파일이 있는 폴더 안의 상대 경로, 움직이는 영상), `reduced`(줄인 모습을 찍었으면 `true`). 사용자가 실제 화면 크기와 실제 속도로 본 영상 |
| `style_samples[]` | `asset`과 `image`(이 파일이 있는 폴더 안의 상대 경로). 사용자가 실제 화면 크기로 본 이미지 |
| `approved` | `approved` 상태일 때 `date`(YYYY-MM-DD)와 `by` |
| `checks` | 문턱을 바꿀 때만. `min_contrast`(1~21), `min_delta_e`(0보다 큼), `reason` |
| `history[]` | 승인 뒤 바꿀 때마다 `date`, `change`, `reason` |

같은 색을 다른 묶음에서 다시 써도 된다(예: 공격 예고와 불 계열이 같은 빨강). 같은 묶음 안의 항목끼리만 견준다. 대비는 그 의미가 실제로 놓이는 배경(`on`)하고만 견준다. 예: 계열 문양은 밝은 카드 면, 적 예고는 어두운 판.

## 검사 표

`scripts/check_direction.py`가 보는 조건이다. 조건과 예외는 이 표에만 적는다.

| 검사 | 오류 | 경고 |
|---|---|---|
| 형식 | 최상위가 객체가 아니다. `format`, `status`, `dimension`, `camera`, `style.family`가 틀리거나 비었다. `mood`가 1~3개가 아니다. `references`, `meanings`, `history`, `style_samples`가 목록이 아니다. 참고 자료에 `rights`가 없다 | |
| 팔레트 | `#RRGGBB`가 아니다. `backgrounds`가 비었거나 팔레트에 없는 이름이다 | |
| 의미 | `id`가 없거나 겹친다(겹친 항목은 더 보지 않는다). `what`, `group`, `cue`, `source`가 비었다. `color`가 팔레트에 없다. `on`이 빈 목록이거나 `palette.backgrounds`에 없는 이름이 있다 | `meanings`가 비었다 |
| 배경 대비 | 의미 색과 그 의미의 `on` 배경 각각의 대비가 `min_contrast`(기본 3.0) 미만이다 | |
| 같은 묶음 구분 | 일반 시각에서 두 색의 차이(CIEDE2000)가 `min_delta_e`(기본 15) 미만이다 | 적색맹·녹색맹·청색맹 시뮬레이션에서 그 차이가 `min_delta_e` 미만이다 |
| 문턱 | `checks`가 있는데 `reason`이 없다. `min_contrast`가 1~21의 수가 아니거나 `min_delta_e`가 0보다 큰 수가 아니다(그 문턱은 기본값으로 검사한다) | |
| 예산 | `budgets`가 비었다. `asset_class`가 없거나 겹친다. `kind`가 틀렸다. 2d의 `size_px`나 3d의 `max_tris`·`texture_px`가 양의 정수가 아니다. `dimension`이 2d인데 3d 예산이 있다 | |
| 단위 | 3d·mixed인데 `units`가 없다. `meters_per_unit`가 양수가 아니다. 축 이름이 틀렸거나 `up`과 `forward`가 같은 축이다 | |
| 움직임 | `motion`이 객체가 아니다. `approved`인데 `motion`이 없다. `feel`·`reduced`가 비었다. `timings`가 비었거나 값이 양의 정수가 아니다. `fps`가 양의 정수가 아니다. `moves`·`samples`가 목록이 아니거나 `actions`가 객체가 아니다. 움직임의 `id`가 없거나 겹친다(겹친 항목은 더 보지 않는다). `what`·`trigger`·`reduced`가 비었다. `timing`이 `timings`에 없다. `timing`이 `rule`인데 `rule`이 비었다. `meanings`의 id가 `meanings`에 없다. `blocks_input`·`shake`가 true·false가 아니다. `flashes_per_sec`가 0 이상의 수가 아니거나 3보다 크다. `actions`의 종류가 `budgets`에 없거나, 동작 목록이 비었거나 겹친다. 움직임 샘플에 `move`나 `clip`이 없다. `move`가 `moves`에 없다. `clip`이 폴더 밖이거나, 움직이는 영상(GIF, WebP, PNG·APNG, WebM, MP4, MOV)이 아니거나, 없다. GIF·WebP·PNG가 한 장짜리이거나 읽지 못한다(GIF는 이미지 수, WebP는 VP8X의 애니메이션 표시, PNG는 IDAT 앞의 acTL로 본다. WebM·MP4·MOV는 열지 않는다). `timings`에 `rule`이라는 이름이 있다. `approved`인데 움직임이 있고 움직임 샘플이 없다. `approved`인데 뜻을 나르는 움직임이 있고 그중 하나를 줄인 모습으로 찍은 샘플이 없다 | `draft`인데 `motion`이 없다. `moves`가 비었다 |
| 샘플과 승인 | 샘플에 `asset`이나 `image`가 없다. `image`가 절대 경로이거나 이 파일이 있는 폴더 밖을 가리킨다. 이미지 파일이 없다. `approved`인데 `approved.date`(달력에 있는 YYYY-MM-DD)·`by`가 없거나 샘플이 하나도 없다 | |
| 이력 | `history` 항목에 `date`(달력에 있는 YYYY-MM-DD), `change`, `reason` 중 하나가 없다 | |

문턱의 출처:

- 배경 대비 3.0: WCAG 2.1의 비텍스트 대비 기준(1.4.11)이다. 대비 계산은 WCAG의 상대 휘도를 쓴다.
- 색 차이 15: 에이전트가 정한 시작값이다. 작은 아이콘을 한눈에 가르려면 겨우 구분되는 차이(약 2)보다 훨씬 커야 한다는 어림이다. 실제 화면에서 보고 바꾸면 `checks.reason`에 까닭을 적는다.
- 번쩍임 초당 3번: WCAG 2.1의 세 번 번쩍임 기준(2.3.1)이다. 이 검사는 적힌 횟수만 본다. 번쩍이는 넓이와 밝기는 실제 화면에서 본다.
- 색각 시뮬레이션: Machado, Oliveira, Fernandes(2009)의 심한 정도 1.0 행렬을 선형 RGB에 곱한다. 색약이 아니라 색맹 쪽 끝을 본 것이다.

경고는 실패가 아니다. 색각 경고가 난 쌍은 `cue`로 구분되는지 미리보기와 실제 화면에서 확인한다.

## `art/direction.md`

사람이 읽는 기록이다. 검사기는 보지 않는다.

```markdown
# 그림 방향: <게임 이름>

## 언제 정했나
<플레이 판정의 근거, 또는 "판정 전에 정함 [결정: 사용자 YYYY-MM-DD]">

## 후보
| 후보 | 2D·3D와 카메라 | 그림체와 분위기 | 만드는 길과 비용 | 고르지 않은 까닭 |
|---|---|---|---|---|

고른 후보: <이름> [결정: 사용자 YYYY-MM-DD]

## 움직임
<느낌. 움직임마다 무엇이, 언제, 시간, 줄인 모습. 입력을 기다리게 하는 움직임과 한 턴에 기다리는 시간의 어림. 규칙이 정한 시간은 어느 규칙인지>

## 검사
<검사 결과 PASS·FAIL, 경고마다 확인한 방법과 결론>

## 어림한 값
<예산, 문턱처럼 실제로 재지 않고 정한 값과 다시 볼 때>

## 바꾼 이력
<history와 같은 내용을 문장으로>
```
