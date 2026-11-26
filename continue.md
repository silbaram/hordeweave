# 이어 갈 일 (2026-11-26 14:40 +09:00)
이어 받는 법: playtest-verdict 스킬을 불러 쓴다. '먼저 읽을 것'부터 읽는다. 위 시각 뒤에 그 파일들이 바뀌었으면(git 기록, 고친 시각) 먼저 사용자에게 알린다. 남은 일을 다 하면 이 파일과 '지울' 일하던 파일을 지운다. 다시 답을 기다리며 멈추면 이 파일을 새 내용으로 고쳐 쓴다. 같은 대화에서 이어 가도 똑같이 한다.
- 하던 일: playtest-verdict, 플레이 — 직업 시험(class_roles, proto-0.3) 8판을 사용자에게 넘겼다. 플레이 전 정할 것은 모두 정했다(2026-11-26)
- 정할 것:
  1. 사용자가 다시 깐 스킬(.claude/skills/*, .claude/agents/studio-judge.md, .claude/settings.json, skills-lock.json; ai-agent-studio 9b48032)을 따로 커밋할지
     - 고를 수 있는 것: 커밋한다 / 그대로 둔다
     - 추천: 커밋한다. 판정에 쓴 스킬 판이 기록과 함께 남는다
     - 정하지 않으면: 막히는 일은 없다. 스킬 변경이 커밋되지 않은 채 남는다
- 정한 뒤 할 일: 1이 커밋이면 'Update studio skills to ai-agent-studio 9b48032' 같은 커밋 하나. 사용자가 8판을 마치고 내려받으면(다운로드 폴더, hordeweave-run-*.json, game_build proto-0.3) → playtests/pt_<날짜>_1로 복사 → prototype에서 `npm run hypotheses -- ../playtests/pt_<날짜>_1 > ../playtests/pt_<날짜>_1/summary.txt` → data/playtests.json에 세션 기록(build는 proto-0.3을 담은 커밋 `git log -1 --format=%h -- prototype/src`, game_build proto-0.3, observations는 class_roles만. herd_and_burst·readable_burst 관찰값은 적지 않음. notes에 플레이 전 결정 2026-11-26: 판 수·위급 기준 확정, (다) 직업별 기준선, readable_burst 모름 유지, builds 안 붙임, '위급'은 분명한 말, content-ideas 없이 시험. 순서를 어긴 판은 deviation) → studio-judge로 class_roles 판정 → 가설 카드(판정 뒤)로 보이고 사용자 확정
- 이미 한 것: 플레이 전 정할 것 7개를 사용자가 정함(design/concepts.json hordeweave notes 2026-11-26). class_roles에 [가정] 없음, 지문 1fc4003a. design/content/classes.md(씨앗). classbaseline.ts가 직업별 herd 기준선·목표(전사 4→4.8, 마법사 3→3.6)를 reports/class_baseline.json에 남김. hypotheses.ts v3이 직업별 기준선·목표를 찍음. readable_burst keep_unknown을 proto-0.3까지로. check 오류 0·경고 0·PASS. 브라우저에서 직업마다 한 판 확인(2026-11-25, 그 뒤 prototype/src 안 바뀜). pt_20261125_1 기록·판정과 직업 작업 전부를 커밋함
- 먼저 읽을 것: `studio.py hypothesis hordeweave.class_roles`, reports/class_baseline.json의 herd, prototype/scripts/hypotheses.ts의 class_roles 절, .claude/skills/playtest-verdict/SKILL.md 2·3단계
- 일하던 파일: 없음
