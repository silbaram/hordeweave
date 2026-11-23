# 화면 코드 색 검사

[art-integration](../SKILL.md) 5번의 `scripts/check_screen_colors.py`가 보는 조건이다. 조건과 예외는 이 표에만 적는다.

## 검사 표

| 검사 | 오류 | 경고 |
|---|---|---|
| 입력 | 그림 방향 파일을 읽지 못했다. `palette.colors`가 비었거나 `#RRGGBB`가 아닌 값이 있다. 주어진 경로가 없다. 주어진 곳에 화면 코드 파일이 없다 | 화면 코드 파일을 UTF-8로 읽지 못했다 |
| 팔레트 밖 색 | | 화면 코드의 색이 팔레트에 없다(파일:줄, 값). 대소문자는 가리지 않고, `#RGB`·`#RGBA`는 `#RRGGBB`로 늘려 보고, `#RRGGBBAA`·`#RGBA`의 투명도는 떼고 견준다. 숫자 꼴 `0xRRGGBB`도 읽고, `0x` 뒤 8자리는 앞 6자리(RRGGBBAA)나 뒤 6자리(AARRGGBB) 중 하나가 팔레트에 있으면 팔레트 색으로 본다. `url(` 바로 뒤와 `href=` 값의 `#`는 색으로 보지 않는다 |
| 쓰이지 않은 뜻 색 | | `meanings`의 색이 화면 코드 어디에도 없다 |

화면 코드 파일은 확장자로 고른다: CSS·SCSS·LESS, HTML, JS·TS(JSX·TSX), Vue, Svelte, SVG, GDScript와 Godot 장면·리소스(`.tscn`, `.tres`), 셰이더(`.gdshader`, `.shader`, `.glsl`, `.hlsl`, `.wgsl`), C#, Lua. 폴더를 주면 그 안을 모두 보되 `node_modules`, `.git`, `dist`, `build`, `out`, `.godot`, `Library`, `Temp` 폴더는 뺀다(묶은 결과물과 받은 라이브러리).

## 한계

- `#` 뒤의 16진수와 `0x` 뒤의 6·8자리 16진수만 색으로 본다. `0x`의 6·8자리 숫자가 색이 아닌 값(비트 마스크, 주소)이면 잘못 잡힌다. 경고의 줄을 보고 가린다. `rgb()`, `hsl()`, 이름 색(`red`), 숫자로 만든 색(Godot의 `Color(0.5, 0.2, 0.1)`, Unity의 `new Color(...)`)은 보지 않는다. 그런 색을 쓰는 게임은 그 코드를 따로 읽어 기록에 적는다.
- 글자 바로 뒤나 `&` 뒤의 `#`(HTML 문자 참조 `&#123456;`)은 색으로 보지 않는다. CSS의 id 선택자(`#add`, `#fade`)와 해시 경로(`location.hash = "#bad"`)는 16진수로만 된 이름이면 색으로 잘못 잡힐 수 있다. 경고의 줄을 보고 가린다. SVG 참조(`url(#fade)`)와 링크(`href="#add"`)는 빼고 본다.
- 그림 파일(PNG 등) 안의 색은 보지 않는다. 그것은 asset-sourcing과 사람의 눈이 본다.
- 뜻 색이 코드에 있다고 그 뜻이 화면에 보이는 것은 아니다. 보이는지는 6번의 '뜻마다 화면'으로 본다.
