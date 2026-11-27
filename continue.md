# 이어 갈 일 (2026-11-27 14:50 +09:00)
이어 받는 법: playtest-verdict 스킬을 불러 쓴다. '먼저 읽을 것'부터 읽는다. 위 시각 뒤에 그 파일들이 바뀌었으면(git 기록, 고친 시각) 먼저 사용자에게 알린다. 남은 일을 다 하면 이 파일과 '지울' 일하던 파일을 지운다. 다시 답을 기다리며 멈추면 이 파일을 새 내용으로 고쳐 쓴다. 같은 대화에서 이어 가도 똑같이 한다.
- 하던 일: playtest-verdict, 조정으로 돌린 뒤 정리 — 사용자 결정 "조정으로 돌리기"(2026-11-27)로 class_roles(직업 시험)도 조정으로 돌렸다. 남은 경고와 마지막 확인(게이트)을 정리하고 다음 큰 단계로 간다. 사용자에게는 쉬운 말로, 한 번에 하나씩 묻는다(사용자가 '읽힘 가설' 같은 기록용 이름을 몰랐고, "하나씩 정할자"라고 했다)
- 정할 것:
  1. 직업 시스템(classes)을 시험하는 가설이 없어졌다(class_roles가 조정). 시험 없이 만들까요?
     - 고를 수 있는 것: 시험 없이 만든다 / 경고를 둔 채 직업 내용 짜기(content-ideas)에서 새 시험이 나오면 그때 잇는다
     - 추천: 시험 없이 만든다. 까닭 문장: "직업마다 이동의 쓰임은 조정이라 가설로 시험하지 않고 시험판에서 해 보며 손본다". 나중에 직업 내용 짜기에서 새 시험이 생기면 그때 잇고 이 확인을 지운다(battlefield를 2026-11-26에 그렇게 했다)
     - 정하지 않으면: check에 경고가 남는다(다음 단계를 막지는 않는다)
  2. (1 다음에, 따로) 적 몰기 시험(herd_and_burst, 맞음 확정)의 시험 설계 값 넷이 AI가 제안만 한 값([가정])으로 남아 마지막 확인(check --fail-on-assumed)을 막는다: random 봇이 방향을 바꾸는 간격 1초, 봇 판 수 20판, '1분 전에 죽은 판은 뺀다'의 1분, 뺀 판이 2판(넘으면 …). 이미 그 값으로 시험과 판정을 마쳤다. 사용자가 그 값을 받아들이면 태그만 [결정: 사용자 <날짜>]로 바꾼다(숫자를 바꾸지 않으면 판정 기준 지문은 그대로다, brief.md '문턱과 시험 설계 값은 잣대다'). 결과를 본 뒤 정하는 셈이라는 것을 말해 준다
  3. (그다음) 다음 큰 단계: 직업·스킬 내용 짜기(content-ideas, 사용자 씨앗 "전사 스킬을 마법사 스킬같은 느낌이 아니라 기본으로 나가는것도 바꾸는건 어때?", design/content/classes.md) / 본 게임 엔진 정하기(production-handoff)
- 정한 뒤 할 일:
  - 1을 시험 없이 만들기로 하면: design/systems.json(CRLF, indent=2) classes에 "acknowledged": {"system_untested": "<까닭> [결정: 사용자 <날짜>]"}와 note 한 줄(hypotheses의 class_roles는 기록으로 둔다). check
  - 2를 받아들이면: concepts.json herd_and_burst test의 그 네 태그를 [결정: 사용자 <날짜>]로 바꾸고, 같은 값이 다른 칸(failure_signal, success_criteria)에도 있으면 함께 바꾼다(criteria_tag_mismatch). check --fail-on-assumed가 PASS인지 본다
  - 각 결정 뒤 커밋
  - 사용자가 두 그림(평평/HD-2D) 중 고른 것을 말하면 concepts.json hordeweave notes에 사용자 결정으로 적는다(그림 방향은 나중에 art-handoff·art-direction에서 샘플로)
- 이미 한 것(2026-11-27): 다시 깐 스킬 적용(setup claude, playtest-verdict 다시 불러옴). readable_burst 조정(커밋 74adbf8, 시험판 proto-0.4는 F/H로 두 그림을 해 보게 둠), battlefield 시험 없이 만들기(1c537a0), CLAUDE.md '## 배운 것'에 py 한 줄(267ee30). class_roles에 tuning(why "조정으로 돌리기 — …")과 concepts.json notes(필러 '직업마다 이동의 역할이 다르다'는 그대로 둔다), 커밋. check PASS(경고 1: classes system_untested). approved_concept_refuted는 사라졌다. --fail-on-assumed FAIL은 herd_and_burst test의 [가정] 넷뿐. .claude/와 skills-lock.json(다시 깐 스킬)은 커밋하지 않음
- 먼저 읽을 것: design/systems.json classes, system-design SKILL.md '6. 경고를 처리한다', py .claude/skills/studio-data/scripts/studio.py hypothesis hordeweave.herd_and_burst, concept-exploration references/brief.md '문턱과 시험 설계 값은 잣대다', numeric-provenance SKILL.md '규칙' 6번
- 일하던 파일: 없음
