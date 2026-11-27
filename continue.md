# 이어 갈 일 (2026-11-27 14:35 +09:00)
이어 받는 법: playtest-verdict 스킬을 불러 쓴다. '먼저 읽을 것'부터 읽는다. 위 시각 뒤에 그 파일들이 바뀌었으면(git 기록, 고친 시각) 먼저 사용자에게 알린다. 남은 일을 다 하면 이 파일과 '지울' 일하던 파일을 지운다. 다시 답을 기다리며 멈추면 이 파일을 새 내용으로 고쳐 쓴다. 같은 대화에서 이어 가도 똑같이 한다.
- 하던 일: playtest-verdict, 6단계(틀렸으면 되돌아간다) — 미뤄 둔 class_roles(직업 시험) 틀림(확정, pt_20261126_1) 뒤 길을 정한다. 사용자에게는 쉬운 말로 묻는다(사용자가 '읽힘 가설' 같은 기록용 이름을 몰랐다. 사용자가 "하나씩 정할자"라고 해서 한 번에 하나씩 묻는다)
- 정할 것:
  1. 직업 시험(전사는 점프로 적 무리에 뛰어들고, 마법사는 위급할 때 순간이동으로 빠져나간다는 예상)이 틀림으로 끝났습니다. 다음 길을 무엇으로 할까요?
     - 결과(쉬운 말): 전사는 예상대로(점프 178번 중 169번이 적 무리 쪽, 0.95). 두 직업 모두 적을 몰아 고리 한 번에 많이 맞힘(전사 6.50, 마법사 8.25, 목표보다 높음). 마법사 순간이동 52번 중 위급할 때 쓴 것은 17번(0.33)뿐, 기준은 60%. 판 끝 질문에는 4판 중 3판 '피하거나 빠져나갈 때'라고 답함(기록상으로는 덜 급할 때 미리 쓴 경우가 많음)
     - 고를 수 있는 것: 조정으로 돌린다(다시 시험하지 않고 마법사 순간이동은 해 보며 손본다) / 규칙 하나 바꿔 다시 시험(예: 순간이동을 늘 적에게서 먼 쪽으로, 잠깐 무적 → 8판 다시) / 컨셉 되돌리기(다른 게임 아이디어로)
     - 추천: 조정으로 돌린다. 틀린 것은 '마법사가 순간이동을 언제 쓰나' 하나이고, 이것은 changes.md '조정으로 돌릴 때'의 예('순간이동을 쓰는 때, 이동기의 종류') 그대로다. 전사 쪽과 적 몰기는 예상대로였다. 사용자도 2026-11-26에 "지금 이동기로 계속 검증을 하는데 이게 중요한게 아니라"고 했다. 컨셉 되돌리기는 적 몰기와 이동 시험이 맞음으로 끝나 권하지 않는다
     - 정하지 않으면: 직업 쪽 틀림이 남아 다음 단계(직업·스킬 내용 짜기, 본 게임 엔진 정하기)로 넘어가지 않는다
  2. (1을 '조정으로 돌린다'로 정한 뒤, 따로) 직업 시스템(classes)을 시험하는 가설이 없어진다(system_untested). 시험 없이 만들까요? 추천: 시험 없이 만든다(까닭 예: "직업마다 이동의 쓰임은 조정이라 시험판에서 해 보며 손본다")
- 정한 뒤 할 일:
  - 조정으로 돌리면: concepts.json class_roles에 "tuning": {"date": "<그날>", "why": "<사용자의 말 그대로>"}(판정과 기준은 그대로), concepts.json notes에 결정. check로 approved_concept_refuted가 사라지고 classes에 system_untested가 나는지 본다 → 2를 묻는다 → systems.json classes(CRLF, indent=2)에 확인을 적는다. --fail-on-assumed가 통과하는지 본다(남은 가설: herd_and_burst·move_reshapes_route 버팀, readable_burst·class_roles 조정). 커밋. 그다음 길을 사용자에게 묻는다: 직업·스킬 내용 짜기(content-ideas, 사용자 씨앗 "전사 스킬을 마법사 스킬같은 느낌이 아니라 기본으로 나가는것도 바꾸는건 어때?", design/content/classes.md) 또는 본 게임 엔진 정하기(production-handoff)
  - 다시 시험하면: changes.md '다시 시험할 때'를 따른다(바꿀 규칙 하나를 사용자와 정하고, 지난 판정은 cut, builds에 새 빌드, 기준선 다시)
  - 컨셉을 되돌리면: changes.md '컨셉을 되돌릴 때'
  - 사용자가 두 그림(평평/HD-2D) 중 고른 것을 말하면 concepts.json hordeweave notes에 사용자 결정으로 적는다(그림 방향은 나중에 art-handoff·art-direction에서 샘플로)
- 이미 한 것(2026-11-27): 다시 깐 스킬 적용(setup claude, playtest-verdict 다시 불러옴). 사용자 결정 "조정으로 돌리기"로 readable_burst에 tuning, 시험판 proto-0.4를 그대로 두어 F/H로 두 그림을 해 보게 함(브라우저로 한 판 끝까지 확인), 커밋 74adbf8. 사용자 결정 "시험 없이 만들기"로 systems.json battlefield에 system_untested 확인, 커밋 1c537a0. 사용자 결정 "만들기"로 CLAUDE.md '## 배운 것'에 py 한 줄. check PASS(경고 1: class_roles 틀림 확정). .claude/와 skills-lock.json(다시 깐 스킬)은 커밋하지 않음
- 먼저 읽을 것: py .claude/skills/studio-data/scripts/studio.py hypothesis hordeweave.class_roles, playtest-verdict references/changes.md '조정으로 돌릴 때'·'다시 시험할 때'·'컨셉을 되돌릴 때', concept-exploration references/brief.md '재미가 무너지는 주장만 가설로 삼는다', design/content/classes.md
- 일하던 파일: 없음
