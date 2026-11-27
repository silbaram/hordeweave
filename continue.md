# 이어 갈 일 (2026-11-27 14:05 +09:00)
이어 받는 법: playtest-verdict 스킬을 불러 쓴다. '먼저 읽을 것'부터 읽는다. 위 시각 뒤에 그 파일들이 바뀌었으면(git 기록, 고친 시각) 먼저 사용자에게 알린다. 남은 일을 다 하면 이 파일과 '지울' 일하던 파일을 지운다. 다시 답을 기다리며 멈추면 이 파일을 새 내용으로 고쳐 쓴다. 같은 대화에서 이어 가도 똑같이 한다.
- 하던 일: playtest-verdict, 조정으로 돌린 뒤 — 사용자 결정 "조정으로 돌리기"(2026-11-27)로 readable_burst(HD-2D 읽힘)를 조정으로 돌렸다. 그 때문에 생긴 경고 하나(전장 시스템에 가설 없음)와 배운 것 한 줄을 정하고, 미뤄 둔 class_roles 틀림 뒤 길로 간다
- 정할 것:
  1. 추천이 있는 둘을 추천대로 모두 할까요? (아니면 하나씩)
     a. 넓은 야외 전장(battlefield)에 시험하는 가설이 없어졌다(readable_burst가 조정). 시험하지 않고 만들까요?
        - 고를 수 있는 것: 시험하지 않고 만든다 / herd_and_burst를 잇는다 / 브리프에 새 가설을 더한다
        - 추천: 시험하지 않고 만든다. 까닭 문장: "그림 설정은 조정이라 가설로 시험하지 않고 시험판에서 해 보며 고른다". 2026-11-25에도 같은 확인을 했었고(HD-2D 시험으로 2026-11-26에 지움), herd_and_burst는 그때도 버팀이었는데 잇지 않았다
        - 정하지 않으면: check에 경고가 남는다(다음 단계를 막지는 않는다)
     b. CLAUDE.md를 만들어 '## 배운 것'에 한 줄을 남길까요? 줄: "- 파이썬 실행 → `py`를 쓴다 (`python3`는 Microsoft Store 바로가기라 실행되지 않는다)"
        - 고를 수 있는 것: 만든다 / 만들지 않는다
        - 추천: 만든다. 다음 대화도 반드시 부딪히는 환경 사실이다(studio-data references/lessons.md: 환경 사실은 첫 번째에 남기되, 파일이 없으면 만들기 전에 묻는다)
        - 정하지 않으면: 다음 대화가 python3로 한 번 실패한 뒤 py로 바꾼다
  2. (1 다음에, 따로) class_roles 틀림(확정) 뒤 길: 규칙 하나 바꿔 다시 시험(changes.md '다시 시험할 때') / 컨셉 되돌리기('컨셉을 되돌릴 때') / 조정으로 돌리기('조정으로 돌릴 때'). class_roles는 필러 '직업마다 이동의 역할이 다르다'에 걸린 주장이라 조정인지는 사용자와 따져 본다. 판정 뒤 새 내용(직업, 스킬)으로 길을 바꾸면 브리프를 고치기 전에 content-ideas를 권한다
- 정한 뒤 할 일:
  - 1a 추천대로면: design/systems.json(CRLF, indent=2) battlefield에 "acknowledged": {"system_untested": "그림 설정은 조정이라 가설로 시험하지 않고 시험판에서 해 보며 고른다 [결정: 사용자 2026-11-27]"}, note에 한 줄 더함(hypotheses의 readable_burst는 기록으로 둔다). 다른 길이면 system-design SKILL.md '6. 경고를 처리한다'대로
  - 1b 만들면: 프로젝트 맨 위 CLAUDE.md에 '## 배운 것' 절과 그 줄. 더한 줄을 보고에 그대로 보인다. 거절하면 쓰지 않고 이 대화에서 다시 묻지 않는다
  - 그다음 check(경고는 class_roles 틀림 확정 하나만 남아야 한다), 커밋, 2를 묻는다
  - 사용자가 두 그림 중 고른 것을 말하면 concepts.json hordeweave notes에 사용자 결정으로 적는다(그림 방향은 나중에 art-handoff·art-direction에서 샘플로)
- 이미 한 것: 다시 깐 스킬 적용(setup claude, playtest-verdict 다시 불러옴). readable_burst에 "tuning"(2026-11-27, 사용자의 말 "조정으로 돌리기")과 concepts.json notes. 지난 판정과 기준은 그대로 남김. check PASS(경고 2: battlefield system_untested, class_roles 틀림 확정), --fail-on-assumed FAIL은 class_roles 틀림 하나뿐. 브라우저로 proto-0.4 한 판(HD-2D, 시드 1, 전사)을 끝까지: 켜짐, 판 끝 질문 셋, 판 기록(build proto-0.4, look, answers, 순서를 어기면 deviation) 확인, 시험 기록은 지움. package.json에서 없는 lookreport 스크립트를 뺌. 시험판 proto-0.4와 설계 변경을 커밋(메시지 "Turn the HD-2D readability test into a tuning and keep proto-0.4 for trying both looks"). .claude/와 skills-lock.json(다시 깐 스킬)은 커밋하지 않음
- 먼저 읽을 것: design/systems.json battlefield, system-design SKILL.md '6. 경고를 처리한다', studio-data references/lessons.md, playtest-verdict references/changes.md '다시 시험할 때'·'컨셉을 되돌릴 때'·'조정으로 돌릴 때', py .claude/skills/studio-data/scripts/studio.py hypothesis hordeweave.class_roles
- 일하던 파일: 없음
