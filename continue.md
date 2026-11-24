# 이어 갈 일 (2026-11-25 +09:00)
이어 받는 법: playtest-verdict 스킬을 불러 쓴다. '먼저 읽을 것'부터 읽는다. 위 시각 뒤에 그 파일들이 바뀌었으면(git 기록, 고친 시각) 먼저 사용자에게 알린다. 남은 일을 다 하면 이 파일과 '지울' 일하던 파일을 지운다. 다시 답을 기다리며 멈추면 이 파일을 새 내용으로 고쳐 쓴다. 같은 대화에서 이어 가도 똑같이 한다.
- 하던 일: playtest-verdict, 플레이 — move_reshapes_route 재시험(proto-0.2, 도착 충격파). 사용자가 8판을 플레이하는 중
- 정할 것: 없음(사용자가 플레이를 마치고 기록 파일을 알려 주면 된다)
- 정한 뒤 할 일:
  1. 기록 파일(다운로드 폴더의 hordeweave-run-*.json 중 build proto-0.2)을 playtests/pt_<날짜>_1/로 옮긴다. 순서(점프→순간이동→순간이동→점프 ×2)와 질문 답 4개를 확인한다.
  2. prototype에서 `npm run hypotheses -- ../playtests/<새 세션>` > 그 세션 폴더의 summary.txt.
  3. data/playtests.json에 세션 기록(build는 proto-0.2 커밋, game_build proto-0.2). notes에 플레이 전 결정을 적는다: 잣대 확정 2026-11-25(플레이 전), 주장의 말 '적 무리'는 질문 밖 화면 문구에 없지만 사용자가 분명한 말로 정함(2026-11-25).
  4. studio-judge로 move_reshapes_route 판정 → proposed로 기록 → 가설 카드(판정 뒤)로 보이고 확정받는다.
- 이미 한 것: 첫 13판 판정 확정(herd_and_burst 버팀, readable_burst 모름+keep_unknown, move_reshapes_route 틀림→cut). 가설 3 재작성과 잣대 확정(2026-11-25). systems.json(전장 시스템 id battlefield, 가설 없는 3개 확인함). 전장은 '넓은 야외 전장(첫 후보 설원)'으로 문구를 고침. proto-0.2 구현·봇 기준선(reports/move_baseline.json)·브라우저 한 판 확인. check: 오류 0, 경고 0
- 먼저 읽을 것: design/concepts.json의 move_reshapes_route, reports/move_baseline.json의 result, data/playtests.json의 verdicts, prototype/README.md
- 일하던 파일: 없음
