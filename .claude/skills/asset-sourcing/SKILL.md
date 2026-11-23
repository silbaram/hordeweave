---
name: asset-sourcing
description: "Plan and track where every 2D or 3D game asset comes from: list what must be drawn from the game's data ids, choose a route per asset class (make, asset pack, AI generation, commission) with the user, record author, license and checked date in art/assets.json, and check that every data id is covered, rights are recorded, files fit the art-direction budgets (image size, GLB triangles and textures), and animated assets have every action the direction lists. Use after the art direction is chosen and before producing or importing final assets, when adding assets, or before release to gate on approval and write credits. Not for drawing or editing a single asset."
---

# 에셋 구하기

게임에 들어갈 그림(2D 이미지, 3D 모델)을 어디서 구할지 정하고, 하나도 빠짐없이 출처와 권리를 장부에 적는다. 결정은 사용자가 한다. 결과는 게임 프로젝트의 `art/assets.json`이다. 칸과 검사 조건은 [ledger-format.md](references/ledger-format.md)에 있다.

## 언제 쓰나

- 그림 방향(`art/direction.json`)을 정한 뒤, 최종 에셋을 만들거나 받기 전에 쓴다. 그림 방향이 없으면 [art-direction](../art-direction/SKILL.md)을 먼저 한다. 예산과 의미를 그 파일에서 읽는다.
- 데이터에 그릴 것이 늘었을 때, 출시 전에 승인과 출처 표기를 확인할 때 다시 쓴다.
- 그림 하나를 그리거나 고칠 때는 쓰지 않는다. 그것은 제작 스킬의 일이다([routes.md](references/routes.md)의 '만들 때 쓰는 스킬').

## 흐름

1. **그릴 것을 모은다.** 게임 데이터에서 하나씩 그려지는 목록(카드, 적, 아이템)을 `wanted`에 적는다. 설계 문서에 그릴 것 목록이 있으면(예: ai-agent-studio의 `design/art-handoff.md` '그릴 것') 그 파일과 배열 경로를 옮긴다. 없으면 데이터 파일을 보고 사용자와 정한다. 데이터 밖의 것(화면 틀, 배경, 예고 아이콘)도 에셋으로 적는다. 사용자에게 게임을 상업적으로 낼지 묻고 `commercial`에 적는다. 답을 듣기 전에는 `null`로 두고 보고에서 묻는다. 짐작한 `true`·`false`를 넣지 않는다.
2. **길을 고른다.** 에셋 종류(`asset_class`)마다 직접 만듦, 받은 묶음, AI 생성, 맡김 중 길을 보이고 하나를 추천한다. 길마다 드는 것과 권리에서 확인할 것은 [routes.md](references/routes.md)다. 사용자가 고른다.
3. **장부를 먼저 채운다.** 덮어야 할 데이터 id마다 에셋을 `planned`로 적는다. 같은 그림을 나눠 쓰면 에셋 하나에 `covers`를 여럿 적는다. 그림 방향의 `motion.actions`에 동작 목록이 있는 종류는 에셋을 만들 때 동작마다 파일과 프레임을 `actions`에 적는다. 동작이 늘면 만들 일이 그만큼 늘므로, 길을 고를 때 동작 수를 함께 보인다. 아래 '실행'의 검사를 돌려 빠진 id가 없게 한다.
4. **만들거나 받는다.** 고른 길대로 한다. 게임 화면에 넣고 확인하는 일은 [art-integration](../art-integration/SKILL.md)이 한다. 제작 스킬에는 그림 방향의 팔레트와 예산을 옮겨 준다. 받거나 생성하기 전에 라이선스나 약관 원문을 읽고 `license`(이름, 쓸 수 있는 범위, 상업 사용과 표기 필요 여부, 확인한 날)와 `source`를 적는다. 가입, 결제, 다운로드, 외부 서비스에 올리기는 사용자가 허락한 뒤에만 한다. 받은 파일은 `draft`(최종 후보)나 `placeholder`(임시)로 적는다.
5. **검사하고 보인다.** 검사 오류를 고친다. 예산을 넘으면 에셋을 줄이거나, 예산을 바꿀지 사용자에게 묻는다(바꾸면 그림 방향의 `history`에 적는다). 에셋을 실제 화면 크기로 승인한 스타일 샘플과 나란히 보인다. 동작이 있는 에셋은 동작마다 실제 속도(그림 방향의 `motion.fps`)로 움직여 승인한 움직임 영상(`motion.samples`)과 나란히 보인다. 여러 장을 볼 때는 [하위 에이전트나 모음 이미지로](../art-direction/references/long-work.md#화면과-샘플을-여러-장-볼-때) 본다. 사용자가 승인하면 `approved`와 날짜, 누가를 적는다.
6. **출시 전에 닫는다.** `--release`로 검사해 승인하지 않은 에셋과 임시 그림을 찾는다. `--credits`로 출처 표기 목록을 만들어 게임의 크레딧 화면이나 문서에 넣는다.

결정이나 승인을 기다리며 멈추고 그 뒤에도 할 일이 남으면 [이어 갈 일](../art-direction/references/long-work.md#멈출-때-이어-갈-일을-적는다)을 적는다.

검사 통과는 권리 확인이나 미술 승인이 아니다. 라이선스는 에이전트가 원문을 읽고 사용자가 확인하며, 승인은 사용자가 실제 화면에서 보고 한다.

## 이럴 때 읽을 곳

| 이럴 때 | 읽을 곳 |
|---|---|
| 장부의 칸, 검사 조건과 한계 | [references/ledger-format.md](references/ledger-format.md) |
| 길을 고를 때, 받은 것을 고칠 때 | [references/routes.md](references/routes.md) |
| 승인한 에셋 중 `meanings`가 있는 것을 바꿀 때 | [art-direction](../art-direction/SKILL.md)의 '승인한 방향을 바꿀 때'. 읽힘이 바뀌면 플레이 판정을 다시 볼지 사용자가 정한다 |

## 실행

Python 3 표준 라이브러리만 쓴다. 파일을 읽기만 하고 고치지 않는다(`--credits`가 주어지면 그 파일만 쓴다). 오류가 있으면 종료 코드 1이다.

```text
python <skill-directory>/scripts/check_assets.py <project>/art/assets.json
python <skill-directory>/scripts/check_assets.py <project>/art/assets.json --release --credits <project>/CREDITS.md
```

Windows에서는 `py`로 실행해도 된다. 예시 파일은 [example-assets.json](assets/example-assets.json)이다.
