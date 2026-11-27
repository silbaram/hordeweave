# 이어 갈 일 (2026-11-27 16:35 +09:00)
이어 받는 법: 답이 1번이면 content-ideas, 2번이면 production-handoff 스킬을 불러 쓴다. '먼저 읽을 것'부터 읽는다. 위 시각 뒤에 그 파일들이 바뀌었으면(git 기록, 고친 시각) 먼저 사용자에게 알린다. 남은 일을 다 하면 이 파일과 '지울' 일하던 파일을 지운다. 다시 답을 기다리며 멈추면 이 파일을 새 내용으로 고쳐 쓴다. 같은 대화에서 이어 가도 똑같이 한다.
- 하던 일: playtest-verdict 정리를 마쳤다. 마지막 확인(check --fail-on-assumed)이 PASS다. 이제 다음 큰 단계를 고른다. 사용자에게는 쉬운 말로, 한 번에 하나씩 묻는다(사용자가 '읽힘 가설' 같은 기록용 이름을 몰랐고, "하나씩 정할자"라고 했다)
- 정할 것:
  1. (정함) 직업 시스템은 사용자 결정 "시험 없이 만들기"(2026-11-27)
  2. (정함) 적 몰기 시험(herd_and_burst)의 시험 설계 값 넷은 사용자 결정 "받아들이기"(2026-11-27)로 태그만 [결정: 사용자 2026-11-27]로 바꿨다. 판정 기준 지문 2471cd62 그대로
  3. (지금 묻는 것) 다음 큰 단계: 1번 직업·스킬 내용 짜기(content-ideas. 사용자 씨앗 "전사 스킬을 마법사 스킬같은 느낌이 아니라 기본으로 나가는것도 바꾸는건 어때?", 기록 design/content/classes.md) / 2번 본 게임 엔진 정하기(production-handoff). 추천: 1번. 까닭: 전사의 기본 공격을 바꾸면 고리로 적을 몰아 맞히는 핵심 놀이(herd_and_burst가 본 것)를 건드릴 수 있어, 엔진을 정하기 전 싼 시험판에서 먼저 짜고 필요하면 시험하는 편이 덜 든다. 정하지 않으면: 마지막 확인은 통과한 채로 멈춰 있다
- 정한 뒤 할 일:
  - 1번이면: content-ideas 1단계부터(check ., 브리프·systems.json·design/content/classes.md 읽기, 씨앗을 사용자 말 그대로 적기, MVP·범위 밖에 걸리는지 말하기)
  - 2번이면: production-handoff 첫 단계(게이트 확인, 엔진 조건을 브리프와 가설 시험에서 뽑기)
  - 각 결정 뒤 커밋
  - 사용자가 두 그림(평평/HD-2D) 중 고른 것을 말하면 concepts.json hordeweave notes에 사용자 결정으로 적는다(그림 방향은 나중에 art-handoff·art-direction에서 샘플로)
- 이미 한 것(2026-11-27): 다시 깐 스킬 적용(setup claude). readable_burst 조정(74adbf8, 시험판 proto-0.4는 F/H로 두 그림을 해 보게 둠), battlefield 시험 없이 만들기(1c537a0), CLAUDE.md '## 배운 것'에 py 한 줄(267ee30), class_roles 조정(f691ee8), classes 시험 없이 만들기(1dfd7a7). herd_and_burst test의 [가정] 넷(1초, 20판, 1분, 2판)을 [결정: 사용자 2026-11-27]로 바꾸고 concepts.json notes에 적음(readable_burst test의 '20판 [가정]씩'은 조정이라 그대로 둠). check PASS(경고 0, 확인한 경고 4), --fail-on-assumed PASS. .claude/와 skills-lock.json(다시 깐 스킬)은 커밋하지 않음
- 먼저 읽을 것: 1번이면 .claude/skills/content-ideas/SKILL.md, design/content/classes.md / 2번이면 .claude/skills/production-handoff/SKILL.md. 둘 다 py .claude/skills/studio-data/scripts/studio.py check .
- 일하던 파일: 없음
