---
name: art-integration
description: "Put an approved art direction and the ledger's assets into the real game screen code, then prove nothing else changed: same-seed bot output identical to before, a screenshot of every meaning at real screen size (and with reduced motion), colors in code checked against the palette, and a bumped screen version so play logs stay apart. Use after art-direction is approved (or for a trial on a copy) and whenever final assets, the palette or the motion change in the game. Not for choosing the direction or drawing assets."
---

# 화면에 입히기

[art-direction](../art-direction/SKILL.md)에서 승인한 그림 방향과 [asset-sourcing](../asset-sourcing/SKILL.md) 장부의 에셋을 실제 게임 화면 코드에 넣는다. 그리고 그림 말고는 아무것도 바뀌지 않았음을 보인다. 결과는 바뀐 화면 코드와 게임 프로젝트의 `art/integration.md`(회차마다 한 절, 틀은 [integration-record.md](references/integration-record.md))다.

## 원칙

- **그림만 바꾼다.** 규칙, 숫자, 입력 순서, 보이는 정보는 그대로다. 보이는 정보를 더하거나 빼야 하면 그림 일이 아니다. 멈추고 사용자에게 알린다(설계 쪽에서 정한다).
- **값은 한 곳에서 읽는다.** 팔레트 색, 움직임 시간, 크기는 화면 코드의 한 곳(CSS 변수, 테마 파일, 상수 모듈)에 그림 방향의 이름 그대로 두고 다른 곳은 그 이름을 쓴다. 뜻 색에는 뜻 id를 붙인다.
- **보고 말한다.** 화면을 띄워 찍은 것만 "보인다"고 쓴다. 찍지 못한 것은 "못 봄"이다.

## 언제 쓰나

- 그림 방향이 승인된 뒤 처음 입힐 때, 임시 그림을 최종 에셋으로 바꿀 때, 승인한 방향(색, 단서, 움직임)이 바뀌었을 때.
- 승인 전에 사본에서 시험으로 입혀 볼 수도 있다. 그때는 기록에 "시험, 승인 전"이라고 적고 그 화면의 판 로그를 판정에 쓰지 않는다.
- 방향을 고르거나 에셋을 그리는 일에는 쓰지 않는다.

## 흐름

1. **입히기 전에 기준을 남긴다.**
   - **규칙 기준:** 게임의 봇이나 시뮬레이션을 지금 코드로 같은 시드로 돌려 결과 파일을 남긴다(명령, 시드, 파일). 저장된 기준선이 있으면 지금 코드로 다시 내서 같은지 먼저 본다. 봇이 없으면 규칙과 데이터 파일 목록을 적는다.
   - **화면 판:** 판 로그에 빌드 이름을 남기는 게임이면 화면 판을 하나 올린 이름을 정한다(예: `main-ui1-…` → `main-ui2-…`). 옛 화면과 새 화면의 판이 섞이지 않게 하려는 것이다. 게임 설계 기록에 이름 규칙이 있으면 그것을 따른다(ai-agent-studio면 production-handoff 7단계 3번). 지금 화면으로 다시 확인 중이면(가설이 지금 화면 판을 `builds`에 적었고 판정 전이면) 화면 판을 올리기 전에 7번처럼 설계 쪽에 넘겨 사용자가 정하게 한다. 올리면 그 뒤 판은 다시 확인에 세지 않는다.
2. **값을 옮긴다.** 그림 방향의 `palette`, `meanings`(색과 `cue`), `motion`(시간, 움직임, 줄인 모습, 번쩍임)을 화면 코드의 한 곳에 옮기고 쓰는 곳을 그 이름으로 바꾼다. 뜻은 색과 `cue`를 함께 넣는다. 색만으로 가르지 않는다. 움직임은 `trigger`에 붙이고 `blocks_input`이 아니면 입력을 막지 않는다. `timing: "rule"`인 움직임은 규칙 값을 읽어 쓰고 숫자를 베끼지 않는다. 줄인 모습은 그림 방향의 `motion.reduced`가 말하는 설정에 잇는다.
3. **에셋을 넣는다.** 장부의 `files`와 `actions`를 쓴다. 장부에 없는 그림(코드로 그린 임시 그림 포함)을 넣으면 먼저 장부에 적는다(임시면 `placeholder`). 넣은 뒤 asset-sourcing 검사를 돌린다.
4. **규칙이 그대로인지 본다.** 1번과 같은 명령과 시드로 다시 돌려 결과 파일이 바이트까지 같은지 본다. 다르면 화면 코드가 규칙을 건드린 것이다. 고친 곳을 되돌려 가며 찾는다. 규칙과 데이터 파일의 diff가 비었는지도 본다. 봇이 없으면 "봇 확인 못함"이라고 적고 사람이 한 판을 끝까지 한다.
5. **색을 검사한다.** 아래 '실행'의 `check_screen_colors.py`로 화면 코드의 색을 팔레트와 견준다. 팔레트 밖 색은 셋 중 하나로 한다. 그림체에 늘 필요한 색(나뭇결 명암, 종이 결)이면 그림 방향의 '승인한 방향을 바꿀 때'로 `palette.colors`에 이름을 붙여 더하고 그 이름을 쓴다. 팔레트 색으로 바꿔도 되면 바꾼다. 한 번만 쓰는 색(개발용 화면)이면 남길 까닭을 기록의 '팔레트 밖 색'에 적는다. 뜻 색이 코드에 없다는 경고는 그 뜻이 정말 화면에 있는지 6번에서 본다.
6. **뜻마다 화면을 찍는다.** 그림 방향의 `meanings`마다 그 상태가 나오는 화면을 실제 화면 크기로 찍어 기록의 '뜻마다 화면' 표에 적는다(뜻 id, 상태를 만든 방법, 이미지, 단서가 보이는지).
   - 찍기와 보기는 [하위 에이전트에게 맡긴다](../art-direction/references/long-work.md#화면과-샘플을-여러-장-볼-때).
   - 화면 조작은 자동으로 한다(브라우저 자동화, 엔진의 캡처나 시험 장면). 드문 상태는 시드나 시험용 설정으로 만들고, 만들지 못하면 "못 봄"과 까닭을 적는다. 시험용 설정은 개발용 빌드나 시험 장면에만 두고 기록에 적는다. 출시 결과물에 남기지 않는다.
   - 뜻을 나르는 움직임(`meanings`가 있는 `motion.moves`)은 움직임 줄이기를 켠 화면도 찍어 줄인 모습에서 뜻이 남는지 본다.
   - 한 판을 끝까지 자동으로 돌려 오류(페이지 오류, 예외 로그)가 없는지 본다.
   - 글꼴처럼 찍는 환경에 없는 것이 있으면 사용자 컴퓨터의 것을 빌리거나 사용자에게 찍어 달라고 한다. 글이 네모로 나온 화면으로 글 단서를 "보인다"고 하지 않는다.
   - 찍은 화면을 승인한 스타일 샘플과 움직임 영상과 나란히 사용자에게 보인다. 사용자가 보고 괜찮다고 하면 기록에 날짜와 함께 적는다. 보다가 정하거나 고칠 것이 생겨 멈추면 [이어 갈 일](../art-direction/references/long-work.md#멈출-때-이어-갈-일을-적는다)을 적는다.
7. **설계 쪽에 넘긴다.** 바꾼 화면으로 플레이 기록이나 판정이 있으면, 또는 그 화면으로 다시 확인 중이면, 바뀐 뜻과 움직임 목록을 들고 게임 설계 쪽의 순서를 따른다(ai-agent-studio면 art-handoff의 '그림이 바뀌었을 때'). 다시 확인할지는 사용자가 정한다. 정하기 전에는 새 화면의 판 로그를 판정 세션에 넣지 않는다.

결정이나 승인을 기다리며 멈추고 그 뒤에도 할 일이 남으면 [이어 갈 일](../art-direction/references/long-work.md#멈출-때-이어-갈-일을-적는다)을 적는다.

검사 통과는 미술 승인이 아니고, 같은 봇 출력은 플레이 느낌이 같다는 뜻이 아니다. 읽힘이 바뀐 화면을 사람이 다시 확인할지는 7번에서 사용자가 정한다.

## 이럴 때 읽을 곳

| 이럴 때 | 읽을 곳 |
|---|---|
| 기록을 쓸 때 | [references/integration-record.md](references/integration-record.md) |
| 색 검사의 조건과 한계 | [references/color-check.md](references/color-check.md) |
| 입히다 보니 그림 방향(색, 단서, 움직임, 예산)을 바꿔야 할 때 | [art-direction](../art-direction/SKILL.md)의 '승인한 방향을 바꿀 때'. 바꾼 뒤 이 흐름을 다시 한다 |

## 실행

Python 3 표준 라이브러리만 쓴다. 파일을 읽기만 하고 고치지 않는다. 입력을 읽지 못하거나 주어진 곳에 화면 코드 파일이 없을 때 종료 코드 1이고, 팔레트 밖 색은 경고다. 스크립트를 다른 코드에서 불러 쓰지 않는다(설치된 스킬 폴더에 캐시 파일이 생긴다).

```text
python <skill-directory>/scripts/check_screen_colors.py <project>/art/direction.json <화면 코드 폴더나 파일> [...]
```

Windows에서는 `py`로 실행해도 된다.
