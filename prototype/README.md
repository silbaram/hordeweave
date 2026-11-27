# Hordeweave 첫 3분 프로토타입

`docs/plans/2D_뱀서류_게임_기획_v0.3.md`의 '첫 3분 프로토타입'을 웹으로 만든 시험판이다. 브리프와 가설은 `design/concepts.json`의 `hordeweave`에 있다. 가설 확인이 끝나면 버려도 되는 코드다.

## 실행

```powershell
cd prototype
npm install
npm run dev
```

브라우저에서 터미널에 나온 주소(보통 http://localhost:5173)를 연다. 5173을 다른 프로그램이 쓰고 있으면 `npm run dev -- --port 5180`처럼 다른 포트로 띄운다.

- 이동: WASD 또는 방향키 · 특수 이동: Space · 일시정지: Esc
- 전사(proto-0.6부터): 이동과 상관없이 마우스 쪽을 바라본다. 앞쪽 베기는 마우스 쪽으로 나가고, 점프는 마우스 포인터 자리에 내린다(멀면 최대 거리까지만). 마법사는 이동 방향을 바라보고 순간이동도 이동 방향으로 간다
- 레벨업: 1/2/3 또는 카드 클릭
- 무기와 스킬 트리(proto-0.8부터): 타이틀에서 Enter를 누르면 직업의 무기 셋 중 하나를 고르고(1/2/3, 판 끝까지 그대로) 시작한다. 레벨업마다 스킬 포인트 하나로 무기 트리의 가지 셋 중 하나(1/2/3 또는 클릭)의 다음 칸을 찍는다. 가지는 수치 칸 셋 뒤에 모양 칸 하나. 전사 검(왕복 베기)·도끼(내려찍기)·창(찌르기), 마법사 냉기·불·전기 고리. 직업 없는 설정(봇 기준선)은 무기 없이 강화 셋을 고른다
- 타이틀에서 1/2로 직업(전사/마법사), F/H로 그림(평평/HD-2D)을 고르고 Enter로 시작한다. 특수 이동(전사 점프, 마법사 순간이동)은 Space.

## 빌드

| 빌드 | 내용 | 플레이 기록 |
|---|---|---|
| proto-0.1 (커밋 0a20c6e) | 첫 시험. 특수 이동은 이동만 한다 | `playtests/pt_20261123_1`, `pt_20261124_1` (13판) |
| proto-0.2 (커밋 4d81dc8) | 가설 move_reshapes_route 재시험. 점프 착지·순간이동 도착 지점에 충격파, 도착 지점 표시, 특수 이동 판의 질문 하나 | `playtests/pt_20261125_1` (8판) |
| proto-0.3 | 가설 class_roles. 직업 2개: 전사(체력 130, 점프 돌진·착지 충격파), 마법사(체력 80, 순간이동 회피: 충격파 없음·무적 0.4초·대기 4초). 직업 선택 화면, 전사 임시 스프라이트 | 아직 없음 |
| proto-0.4 | readable_burst(나중에 조정으로 돌림). HD-2D 그림(three.js)과 평평한 그림을 F/H로 견줌 | 정식 판정 없음 |
| proto-0.5 | 전사 자동 공격을 앞쪽 베기로(design/content/classes.md, 조정이라 가설 없음). 대기 시간마다 이동 방향(멈추면 바라보는 방향) 앞쪽 150도·60px 부채꼴을 쓸어 벤다. 마법사는 마력 고리 그대로. 정해진 순서와 판 끝 질문 없이 자유롭게 해 본다 | 아직 없음 |
| proto-0.6 | 전사를 마우스로 겨눈다(design/content/classes.md 사용자 결정, 조정이라 가설 없음). 전사는 마우스 쪽을 바라보고 베며, 점프는 마우스 포인터 자리에 최대 104px까지 내린다. 마우스가 없는 봇은 proto-0.5와 같은 판을 낸다(같은 시드 결과 같음) | 아직 없음 |
| proto-0.7 | 첫 레벨업 공격 갈래(design/content/skills.md 사용자 결정, 조정이라 가설 없음). 전사 검·도끼·창, 마법사 냉기·불·전기. 수치는 config.ts의 branches(가정). 직업 없는 설정은 proto-0.6과 같은 시드에서 같은 판을 낸다 | 아직 없음 |
| proto-0.8 | 판 시작 무기 고르기와 레벨업 스킬 트리(design/content/skills.md 사용자 결정 "라 스킬 트리", 조정이라 가설 없음). 무기마다 가지 셋, 가지마다 수치 칸 셋과 모양 칸 하나(config.ts의 tree, trees, shapes, 가정). 직업 없는 설정은 proto-0.7과, 무기 없는 직업 판(봇)은 proto-0.6과 같은 시드에서 같은 판을 낸다 | 아직 없음 |

## 플레이 기록

- 타이틀에서 직업(1 전사, 2 마법사)과 그림(F/H)을 고른다. proto-0.3·0.4는 브리프가 정한 순서를 따랐고, proto-0.5는 순서 없이 자유롭게 한다(판 끝 질문도 없다). 지금 빌드의 판만 센다.
- 판이 끝나면 질문을 묻는다(특수 이동 판은 넷, 없는 판은 셋). 문장은 브리프와 같다.
- 판 기록은 브라우저(localStorage)에 쌓인다. 타이틀에서 **L**을 눌러 모두 내려받는다. 브라우저 데이터를 지우면 사라지므로 자주 내려받는다.
- 플레이 중에는 지표를 보여 주지 않는다(결과를 보면 행동이 바뀐다).

## 지표와 기준선

```powershell
npm run baseline              # 고리 봇 기준선(시드 1~20) → ../reports/baseline.json
npm run movebaseline          # 특수 이동 봇 기준선(proto-0.2는 ../reports/move_baseline.json, 그 뒤 빌드는 move_baseline_<빌드>.json)
npm run classbaseline         # 직업별 봇 기준선 → ../reports/class_baseline.json
npm run hypotheses -- <기록 폴더나 파일 ...>   # 브리프 가설의 지표
npm run summarize -- <내려받은 기록.json>
```

지표 정의는 `src/metrics.ts`의 `DEFINITIONS`에 있고 두 스크립트가 출력에 찍는다. 조정할 수 있는 수치는 모두 `src/config.ts`에 있다.

보는 용도로 봇 판을 띄우려면 `?bot=circle&seed=3`(idle, kite, random, circle, escape, randuse, dive)을 붙인다. 직업은 `&cls=warrior` 또는 `&cls=mage`.

## 파일

| 파일 | 내용 |
|---|---|
| `src/sim.ts` | 규칙(DOM 없음, 시드 고정). 게임과 봇이 같이 쓴다 |
| `src/render.ts`, `src/sprites.ts` | 640×360 도트 렌더, 빛 레이어·블룸·틸트시프트, 읽힘 보정 |
| `src/main.ts` | 화면 흐름, 입력, 질문, 기록 저장 |
| `src/bots.ts`, `src/metrics.ts` | 기준선 봇과 지표 |
| `scripts/` | 기준선, 기록 요약 |
