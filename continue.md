# 이어 가기

지금 위치: 설계 · 판정 — 13판(pt_20261123_1, pt_20261124_1) 판정을 확정했다(2026-11-24). 다음은 가설 3 재시험 계획.

확정 판정(data/playtests.json):
- herd_and_burst: 버팀
- readable_burst: 모름 (next_needs: 읽힘을 가르는 지표를 새로 정하거나 다른 플레이어. 재시험 전에 needs_resolved 또는 keep_unknown을 적어야 함)
- move_reshapes_route: 틀림. 사용자 의견(2026-11-24): 지금 점프·순간이동은 빠른 이동일 뿐이고, 착지 충격파 같은 스킬이 붙으면 의미가 달라질 것

다음(사용자 승인 대기): 규칙 하나 바꾸기 = 특수 이동 도착 지점에 충격파. 순서는 playtest-verdict/references/changes.md '다시 시험할 때'.
1. 지금 상태(proto-0.1)를 커밋해 플레이한 빌드를 고정한다.
2. 가설 3 문장·지표를 고치고(criteria_history, 지난 판정 cut), 봇 기준선(탈출용·무작위 사용 봇)으로 지표가 가를 수 있는지 먼저 본다.
3. 사용자가 문턱을 플레이 전에 확정한 뒤 proto-0.2로 다시 플레이.

지표 계산: prototype에서 `npm run hypotheses -- ../playtests/pt_20261123_1 ../playtests/pt_20261124_1`.
한글 출력: `PYTHONIOENCODING=utf-8`로 studio.py를 실행.
