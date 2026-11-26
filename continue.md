# 이어 갈 일 (2026-11-26 21:50 +09:00)
이어 받는 법: playtest-verdict 스킬을 불러 쓴다(6단계 '틀렸으면 되돌아간다'. 전사 자동 공격 이야기는 content-ideas). '먼저 읽을 것'부터 읽는다. 위 시각 뒤에 그 파일들이 바뀌었으면(git 기록, 고친 시각) 먼저 사용자에게 알린다. 남은 일을 다 하면 이 파일과 '지울' 일하던 파일을 지운다. 다시 답을 기다리며 멈추면 이 파일을 새 내용으로 고쳐 쓴다. 같은 대화에서 이어 가도 똑같이 한다.
- 하던 일: playtest-verdict 6단계 — class_roles가 틀림으로 확정됐다(사용자 2026-11-26, (나) 마법사 위급 사용 17/52 = 0.33 < 0.60. 전사 (가)와 두 직업 (다)는 신호 없음). check에 approved_concept_refuted 경고 1
- 정할 것:
  1. 틀림 뒤 어느 길로 갈지(약속서에 '틀리면'이 없다)
     - 고를 수 있는 것: 마법사 순간이동 규칙 하나를 바꿔 다시 시험(changes.md '다시 시험할 때') / 컨셉 되돌리기(changes.md '컨셉을 되돌릴 때')
     - 추천: 규칙 하나 바꿔 다시 시험. 틀린 것은 마법사가 순간이동을 쓰는 때 하나이고, 전사 역할과 몰아 잡기는 기준을 넘었다
     - 정하지 않으면: 다음 시험판을 만들 수 없고 경고가 남는다
     - 참고: '위급'의 뜻을 넓히는 것은 결과를 본 뒤 기준을 바꾸는 일이라 criteria_history after_results: true로 남기고 새 세션으로 다시 시험해야 한다(판정 에이전트 메모)
  2. (1이 다시 시험이면) 무엇을 바꿀지: 마법사 순간이동 규칙 하나. 함께 전사 자동 공격을 넣을지는 content-ideas when-called.md '가설에 판정이 있을 때'의 세 길(하나 먼저 넣고 나머지는 판정 뒤 / 되돌리기 / 한꺼번에 넣고 notes에 적기)에서 사용자가 고른다
  3. content-ideas 범위(지난 물음, 답 없이 넘어감. 사용자가 꺼내면): 좁게 넓히기 / 나중 것으로
  4. 다시 깐 스킬 커밋(지난 물음, 답 없이 넘어감. 사용자가 꺼내면). 추천 커밋
- 정한 뒤 할 일: 다시 시험이면 changes.md '다시 시험할 때' 1~5(브리프 prototype·가설 고치기 → 다음 편집에서 class_roles 판정 cut, cut_reason·criteria_history → 바꾼 규칙이 지표를 저절로 움직이는지 봇 기준선 → sample.events 다시 어림(이 컨셉은 없음) → systems.json 고치고 시험판 proto-0.4). 되돌리기면 그 절 1~5(컨셉 상태는 범위 훅이 사용자에게 묻는다)
- 이미 한 것: 세션 pt_20261126_1 기록, studio-judge 제안(틀림) → 사용자 확정(approved). 세션·판정·classes.md·이 파일을 커밋함. check 오류 0·경고 1(approved_concept_refuted)·PASS
- 먼저 읽을 것: `studio.py hypothesis hordeweave.class_roles`, playtests/pt_20261126_1/summary.txt의 class_roles 절, .claude/skills/playtest-verdict/references/changes.md('다시 시험할 때', '컨셉을 되돌릴 때'), .claude/skills/content-ideas/references/when-called.md, design/content/classes.md, design/systems.json의 special_move·classes
- 일하던 파일: 없음
