# classes

## 정할 것
- 종류: 직업. 이번 개수: 직업 2개 [결정: 사용자 2026-11-25] (전사, 마법사).
- 사용자 결정(2026-11-25): 특수 이동을 직업마다 '역할 나누기'로 하고, 직업 체계는 '지금 최소로 넣기'로 바로 브리프에 넣었다. content-ideas 스킬이 생기기 전이었다.
- 사용자 결정(2026-11-26): 스킬을 새로 깐 뒤에도 content-ideas 없이 지금 직업 그대로 시험한다(가설 hordeweave.class_roles, 시험판 proto-0.3). 법칙과 벌은 아직 짜지 않았다. 직업 스킬이나 셋째 직업을 정할 때 이 파일을 다시 열고 이 씨앗에서 시작한다.
- 열어 둔 것(2026-11-26): 아래 셋째 씨앗으로 '직업마다 자동 공격을 달리하기'를 content-ideas로 열었다. 사용자 결정(2026-11-26): 직업 시험(proto-0.3)을 먼저 하고, 게임과 브리프에 넣는 일(5단계)은 class_roles 판정 뒤에 한다. 법칙과 벌은 그동안 짠다. 아직 정하지 않았다: 범위(브리프의 범위 밖 '스킬 여러 개', MVP '마력 고리 스킬 연출과 타격 범위 읽힘', 필러 '어디서 터뜨릴지가 결정이다', 시스템 classes의 shared_ring 규칙과 닿는다), 바꿀 직업(전사만인지 둘 다인지).
- 다시 열기(2026-11-27): 마지막 확인 통과 뒤 사용자 결정 "직업 내용 짜기"로 이 파일을 다시 열었다. 판정: 적 몰기(hordeweave.herd_and_burst)와 이동이 길을 바꿈(hordeweave.move_reshapes_route)은 버팀, 직업 시험(hordeweave.class_roles)은 틀림 뒤 조정으로 돌림. 기획서 v0.3(docs/plans)은 "고리 스킬은 화려함을 확인하는 예시이며 확정 무기가 아니다", "여러 스킬을 만들기보다 하나의 이펙트를 게임 화면에서 화려하게 완성한다"고 적었다. 먼저 범위를 묻는다(사용자는 한 번에 하나씩 정한다).
- 범위(사용자 결정 2026-11-27, "범위 넓히기"): 직업마다 자동 공격을 하나씩 따로 둔다. 브리프의 범위 밖 '스킬 여러 개'는 '한 직업이 스킬을 여러 개 갖지 않는다'로 좁힌다. 시험판에 넣고, 핵심 놀이에 닿으면 시험한다. 브리프(범위 밖, MVP '마력 고리 스킬 연출과 타격 범위 읽힘')와 classes의 shared_ring 규칙은 5단계에서 고친다. 위험: 공격 둘을 다듬느라 하나하나의 완성도가 낮아질 수 있다(안티필러 '스킬 여러 개를 늘려 한 스킬의 완성도를 대신하기').
- 바꿀 직업(사용자 결정 2026-11-27, "전사만"): 전사의 자동 공격만 새로 짠다. 마법사는 마력 고리를 그대로 쓴다.
- 이번에 정하지 않을 것(사용자 결정 2026-11-27, "이대로 두기"): 수치(피해, 크기, 대기 시간, 체력. 나중에 플레이하며 맞춘다), 마법사 공격(마력 고리 그대로), 점프·순간이동(지금 그대로), 셋째 직업, 한 직업이 스킬 여러 개 갖기(범위 밖). 생김새와 이름도 정하지 않고, 떠오르면 기록에만 남긴다.

## 씨앗
- 사용자(2026-11-25): "스킬이 순간이동은 위급한 상황을 회피하는거고 점프는 전사가 공격 돌진 느낌이 나서 순간이동은 자꾸 회피하게 되는데?"
- 사용자(2026-11-25): "직업 시스템을 추가할껀데 그렇게 되면 전사는 점프로 전장 한가운대로 마법사는 몸이 약하니깐 회피스킬로 전장이탈이라는 개념이 될꺼 같은데"
- 사용자(2026-11-26): "전사 스킬을 마법사 스킬같은 느낌이 아니라 기본으로 나가는것도 바꾸는건 어때?"

## 법칙
(2026-11-27 에이전트 제안, 사용자 결정 2026-11-27 "받아들이기"로 여섯을 그대로 받아들였다. 대상은 전사의 자동 공격 하나다. 필수는 어기면 그 벌을 내지 않고(씨앗 벌은 예외), 선택은 어기면 위험으로 적고 낸다.)

법칙 1. 공격이 맞히는 적의 수는 플레이어가 서는 자리와 적을 몰아 둔 모양으로 정해지고, 공격이 적을 찾아가지 않는다
- 까닭: 공격이 저절로 나가면 남는 실력은 자리 잡기다 (출처: Geometry Survivor design notes, https://legitsauce.pages.dev/blog/geometry-survivor-design-notes/). 가장 가까운 적을 저절로 노리면 플레이어의 뜻이 줄어든다 (출처: Implementing Directional Target Selection for Player Combat, https://ravenwhisp.github.io/Ravenwhisp/blog/implementing-directional-target-selection-for-player-combat)
- 이 게임에 대면: '어디서 터뜨릴지가 결정이다'. 적을 몰아 한 번에 여러 마리를 맞히는 놀이(hordeweave.herd_and_burst, 버팀)를 전사도 그대로 한다
- 필수
- 걸러지는 예: 가장 가까운 적에게 저절로 날아가 꽂히는 칼날
- 필러와 부딪음: 없음

법칙 2. 실제로 맞는 범위가 화면에 그려진 모양과 같고, 맞기 전에 보인다
- 까닭: 판정이 그림보다 넓은데 그림으로 보이지 않으면 위험을 배우기 어렵다 (출처: Why some hitboxes are so bad, https://www.pcgamer.com/why-some-hitboxes-are-so-bad). 판정과 효과가 어긋날 때 명확성 문제가 드러난다 (출처: Clarity in League, https://www.leagueoflegends.com/en-gb/news/dev/clarity-in-league/)
- 이 게임에 대면: '읽히는 화려함'. 고리의 점선 원(magic_ring의 range_marker)처럼 전사 공격도 맞을 곳이 미리 보인다
- 필수
- 걸러지는 예: 휘두르는 그림보다 넓게 맞는 베기, 휘두른 뒤에야 어디까지 맞았는지 아는 공격
- 필러와 부딪음: 없음

법칙 3. 마법사 고리와 맞히는 모양이 다르다. 크기·빠르기만 다른 원이 아니다
- 까닭: 잘 된 게임은 무기마다 놀이가 통째로 달라 사실상 직업 하나처럼 쓰인다 (출처: Hades weapon guide, https://www.pcgamer.com/how-to-upgrade-hades-weapons-tier-list-titan-blood/). 근접 무기도 휘두르기와 찌르기처럼 맞히는 모양으로 갈린다 (출처: Brotato Wiki Weapons, https://brotato.wiki.spellsandguns.com/Weapons)
- 이 게임에 대면: 씨앗("마법사 스킬같은 느낌이 아니라"), '직업마다 이동의 역할이 다르다'. 직업을 고르는 까닭이 이동만이 아니라 공격에도 생긴다
- 필수
- 걸러지는 예: 고리보다 작고 자주 터지는 원
- 필러와 부딪음: 없음

법칙 4. 적에게 가까이 붙을수록 이득이 크고, 그만큼 맞을 위험을 진다
- 까닭: 가까이서 때리는 역할은 더 맞기 쉬워 그만큼 균형이 맞는다 (출처: Melee DPS, https://gamedesignskills.com/game-design/melee-dps/). 근접은 높은 위험을 큰 피해나 여러 대상으로 갚는 일이 많다 (출처: Is ranged combat always better than melee combat, https://gamedev.net/forums/topic/720114-is-ranged-combat-always-better-than-melee-combat/). 가까이 싸울수록 보상을 줘서 들어가게 만든다 (출처: Game Design Spotlight #20 Outriders, https://www.mmobomb.com/game-design-spotlight-20-how-playing-aggressive-outriders-keeps-you-alive-long-run)
- 이 게임에 대면: '직업마다 이동의 역할이 다르다'. 전사는 튼튼하고(classes의 body) 점프로 무리 한가운데로 들어가므로, 공격도 들어간 뒤에 가장 잘 맞는다
- 선택
- 걸러지는 예: 마법사 고리보다 멀리까지 닿는 전사 공격, 적에게서 멀어질 때 가장 잘 맞는 공격
- 필러와 부딪음: 없음

법칙 5. 공격의 빛과 색은 맞히는 순간에만 짧게 모인다
- 까닭: 효과가 끄는 눈길은 그 효과의 중요도에 맞아야 한다 (출처: Clarity in League, https://www.leagueoflegends.com/en-gb/news/dev/clarity-in-league/)
- 이 게임에 대면: '터지는 순간에 빛을 모은다', 안티필러 '화면을 상시 밝게 채우는 이펙트'
- 선택
- 걸러지는 예: 전사 둘레를 늘 빛나며 도는 칼
- 필러와 부딪음: 없음

법칙 6. 지금의 강화 셋(범위, 발동 속도, 피해)이 전사 공격에도 저마다 다른 뜻으로 닿는다
- 까닭: 같은 능력치라도 근접과 원거리에 다르게 들게 하고, 범위를 늘리면 맞는 넓이는 커지되 다른 값이 조금 준다 (출처: Brotato Wiki Range, https://brotato.wiki.spellsandguns.com/Range)
- 이 게임에 대면: growth의 level_up·upgrade_ring 규칙. 전사를 골라도 레벨업 고르기가 뜻을 잃지 않는다
- 선택
- 걸러지는 예: 범위를 올려도 아무것도 바뀌지 않는 찌르기
- 필러와 부딪음: 없음

### 뺀 법칙
없음

## 벌
(2026-11-27 에이전트 제안. 세 벌 모두 항목은 전사의 자동 공격 하나다. 세 벌 모두 전사가 고리를 쓰지 않으므로, 고리로 판정한 적 몰기(hordeweave.herd_and_burst)를 전사에게 다시 볼지는 5단계 전에 정한다.)

벌 가. 씨앗: 전사의 자동 공격이 고리가 아니라 앞쪽을 크게 베는 칼질이다(바라보는 방향이 맞을 곳을 정한다)
| 항목(가칭) | 역할 | 플레이어가 하는 일 | 돕는 필러 | 기대는 규칙 | 따르는 법칙 | 위험 |
|---|---|---|---|---|---|---|
| 앞쪽 베기 | 전사의 자동 공격 | 적 무리를 한쪽으로 몰아 두고, 칼이 나갈 때 무리 쪽을 향해 선다. 맞은 적은 앞으로 밀려난다 | 어디서 터뜨릴지가 결정이다, 직업마다 이동의 역할이 다르다 | 새 규칙(classes의 shared_ring을 바꾼다. 방향은 special_move의 use처럼 이동 중인 방향, 멈추면 바라보는 방향) | 1, 2, 3, 4, 5, 6 | 도망치는 쪽과 베는 쪽이 같아 등 뒤의 적은 못 벤다. 이동 키 하나로 피하기와 겨누기를 함께 해서 답답할 수 있다 |
- 변형: 앞쪽 부채꼴 대신 앞으로 길고 좁게 찌르기. 구조는 같고 모양만 다르다. 좁은 대신 멀리 닿아 법칙 4와 부딪을 수 있다
법칙 대조: 1 따름 · 2 따름 · 3 따름 · 4 따름 · 5 따름 · 6 따름

벌 나. 걸어온 길이 맞을 곳을 정한다
| 항목(가칭) | 역할 | 플레이어가 하는 일 | 돕는 필러 | 기대는 규칙 | 따르는 법칙 | 위험 |
|---|---|---|---|---|---|---|
| 발자취 베기 | 전사의 자동 공격 | 대기 시간 동안 걸어온 길이 바닥에 흐린 선으로 남고, 대기 시간이 끝나면 그 선 전체에서 칼바람이 한 번에 터진다. 적 무리 사이나 둘레를 지나가도록 길을 그린다 | 어디서 터뜨릴지가 결정이다, 직업마다 이동의 역할이 다르다 | 새 규칙(classes의 shared_ring을 바꾼다) | 1, 2, 3, 4, 5, 6 | 무리 사이를 걸어야 해서 맞기 쉽다. 바닥 선이 HD-2D 바닥이나 잔광에 묻힐 수 있다. 점프로 건너뛴 구간을 길에 넣을지 정해야 한다 |
법칙 대조: 1 따름 · 2 따름 · 3 따름 · 4 따름 · 5 따름 · 6 따름(발동 속도를 올리면 더 자주 터지는 대신 길이 짧아진다)

벌 다. 멈췄다 움직이는 순간이 칼이 나갈 때를 정한다
| 항목(가칭) | 역할 | 플레이어가 하는 일 | 돕는 필러 | 기대는 규칙 | 따르는 법칙 | 위험 |
|---|---|---|---|---|---|---|
| 버티고 베기 | 전사의 자동 공격 | 멈춰 서 있으면 칼에 기운이 차고, 다 찬 뒤 움직이기 시작하면 그 방향으로 크게 벤다. 적이 다가오는 동안 버티다가 무리 쪽으로 걸어 나가며 벤다 | 어디서 터뜨릴지가 결정이다, 직업마다 이동의 역할이 다르다 | 새 규칙(classes의 shared_ring을 바꾼다. 대기 시간 대신 멈춰 선 시간) | 1, 2, 3, 4, 5, 6 | 쉬지 않고 움직이는 장르라 멈추기가 답답하거나 너무 위험할 수 있다. 계속 움직이면 칼이 나가지 않는다. 기운이 차는 빛이 서 있는 동안 길게 켜지면 법칙 5에 어긋나므로 다 찼을 때만 짧게 보여야 한다 |
법칙 대조: 1 따름 · 2 따름 · 3 따름 · 4 따름 · 5 따름(다 찼을 때만 빛을 보일 때) · 6 따름(발동 속도는 기운이 차는 빠르기)

## 조사 메모
- Geometry Survivor design notes, https://legitsauce.pages.dev/blog/geometry-survivor-design-notes/: 공격이 저절로 나가면 남는 실력은 자리 잡기다
- Implementing Directional Target Selection for Player Combat, https://ravenwhisp.github.io/Ravenwhisp/blog/implementing-directional-target-selection-for-player-combat: 바라보는 방향과 가까움으로 대상을 고르면 가장 가까운 적만 노릴 때보다 플레이어의 뜻이 남는다
- Why some hitboxes are so bad, https://www.pcgamer.com/why-some-hitboxes-are-so-bad: 판정이 그림을 넘는데 효과로 보이지 않으면 배우기 어렵다
- Clarity in League, https://www.leagueoflegends.com/en-gb/news/dev/clarity-in-league/: 판정과 효과가 어긋날 때 명확성이 드러나고, 눈길은 중요도에 맞춘다
- Hades weapon guide, https://www.pcgamer.com/how-to-upgrade-hades-weapons-tier-list-titan-blood/: 무기마다 놀이가 통째로 달라 사실상 직업 하나다
- Brotato Wiki Weapons, https://brotato.wiki.spellsandguns.com/Weapons: 근접 무기는 휘두르기와 찌르기로 갈리고 둘 다 여러 마리를 맞힌다
- Brotato Wiki Range, https://brotato.wiki.spellsandguns.com/Range: 범위 능력치가 근접에는 절반만 들고, 범위를 늘리면 넓이는 커지되 공격 속도가 조금 준다
- Vampire Survivors evolution guide, https://digitaltrends.com/gaming/vampire-survivors-evolution-guide/: 기본 채찍은 바라보는 쪽으로 가로로 벤다(방향이 있는 자동 근접 공격의 예)
- Melee DPS, https://gamedesignskills.com/game-design/melee-dps/: 가까이서 때리는 역할은 더 맞기 쉬워 균형이 맞는다
- Is ranged combat always better than melee combat, https://gamedev.net/forums/topic/720114-is-ranged-combat-always-better-than-melee-combat/: 근접은 높은 위험을 큰 피해, 범위, 여러 대상으로 갚는다
- Game Design Spotlight #20 Outriders, https://www.mmobomb.com/game-design-spotlight-20-how-playing-aggressive-outriders-keeps-you-alive-long-run: 가까이 싸울수록 회복을 줘서 들어가게 만든다
- 버린 것: 이 장르에서는 공격이 가장 가까운 적을 저절로 노리는 일이 흔하다는 게시판 의견(itch.io 글들, 검색 요약으로만 봄). 지키기로 한 것 '어디서 터뜨릴지가 결정이다'와 맞지 않아 법칙으로 내지 않았다
- 버린 것: 무기가 많을수록 다시 할 까닭이 는다는 말(Hades 개발자 인터뷰를 다룬 기사들). 안티필러 '스킬 여러 개를 늘려 한 스킬의 완성도를 대신하기'와 범위 결정(직업마다 공격 하나)에 맞지 않아 버렸다
- 조사 한계: 출처는 검색 결과의 요약으로 읽었고 글 전체를 열어 보지 않았다

## 고른 것
- 사용자 결정(2026-11-27, "가 앞쪽 베기 부터 가자"): 벌 가(앞쪽 베기)부터 간다. 변형(길게 찌르기)이 아니라 앞쪽 부채꼴이다. 까닭: 사용자가 골랐다(세 벌의 법칙 대조가 같아 에이전트는 추천하지 않았다). '부터'이므로 벌 나(발자취 베기)와 다(버티고 베기)는 지우지 않고 다음 후보로 둔다.
- 다듬기(사용자 결정 2026-11-27, "이대로 두기"): 앞쪽 베기를 고치지 않고 이 모양으로 넘긴다. 대기 시간마다 저절로, 이동 중인 방향(멈추면 바라보는 방향)으로 앞쪽 넓은 부채꼴을 베고, 맞은 적은 앞으로 밀려나며, 벨 곳은 앞쪽에 점선으로 늘 보인다. 남은 위험(등 뒤의 적을 못 벤다, 이동 키 하나로 피하기와 겨누기를 함께 한다)은 플레이로 가린다.
- 해 본 느낌(사용자 2026-11-27, proto-0.5, 5180에서 플레이): "해봤는데 바로 앞쪽으로 칼질을 하는데 키보드로만 하니깐 따라오는 몹들을 치기 위해서 뒤를 돌아봐야 하는데 키보드로는 타이밍을 잡기가 어려워". 다듬기에서 남긴 위험 둘(등 뒤의 적을 못 벤다, 이동 키 하나로 피하기와 겨누기를 함께 한다)이 플레이에서 드러났다. 이 말은 선호가 아니라 해 본 사람의 관찰로 적는다(가설이 없어 판정에는 쓰지 않는다). 고칠 길은 사용자에게 묻는 중이다: 방향키로 칼 방향을 따로 정하기, 칼 나갈 때를 더 잘 보이게만, 다른 후보(벌 나·다)로 바꾸기, 마우스로 겨누기(입력 제약 "키보드만"을 바꾼다). 늘 뒤로 베기(법칙 4의 걸러지는 예 "적에게서 멀어질 때 가장 잘 맞는 공격")와 적이 많은 쪽으로 저절로 베기(법칙 1, 필수)는 법칙에 어긋나 안으로 내지 않았다.
### 뺀 것
없음

## 넘긴 곳
- 가설: 더하지 않음. 앞쪽 베기는 공격의 종류라 조정이다(brief.md '재미가 무너지는 주장만 가설로 삼는다'). 적 몰기(hordeweave.herd_and_burst, 버팀)는 사용자 결정(2026-11-27, "그대로 두기")으로 그대로 둔다. 그 시험은 직업이 생기기 전 특수 이동 없이 마력 고리로 했고, 고리는 마법사가 그대로 쓴다. 이동이 길을 바꿈(hordeweave.move_reshapes_route, 버팀)은 이미 builds로 그 시험 빌드만 센다
- 규칙: system-design의 classes(shared_ring → attack_by_class, slash_fire, slash_hit, slash_marker, slash_light), growth의 upgrade_ring(강화가 앞쪽 베기에 닿는 법), special_move의 arrival_shockwave(직업의 자동 공격과 같은 피해), magic_ring의 note(마법사의 자동 공격)
- 수치: 정하지 않음(사용자 결정 "이대로 두기"의 '이번에 정하지 않을 것'). 시험판을 만들 때 가정 값으로 둔다. 지금 data/에는 게임 수치 파일이 없고 수치는 prototype/src/config.ts에 있다
- 나머지: 기록에만 둠(이름 '앞쪽 베기'는 가칭)
- 시험판: prototype proto-0.5(2026-11-27). 전사 앞쪽 베기를 넣고 정해진 순서와 판 끝 질문 없이 자유롭게 해 본다. 수치는 prototype/src/config.ts의 slash(가정 값)
- 해 보기(사용자 결정 2026-11-27, "지금 수치로"): proto-0.5의 가정 값 그대로 해 보고 느낌대로 손본다. 마법사 마력 고리의 세기는 나중에 마법사 스킬을 짤 때 맞춘다(design/content/skills.md)
