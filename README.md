# The Midway of Madness — локальная вики

Автономная вики по кооперативному режиму **The Midway of Madness** (Dark Carnival Act 2: Cosmic Chaos) в Dota 2. Работает офлайн: просто откройте `index.html` в браузере.

**Онлайн-версия:** https://stasjan11.github.io/midway-of-madness-wiki/

![Скриншот](assets/heroes/legion_commander.png)

## Что внутри

- **28 достижений** с условиями и точными наградами из `dark_carnival.eventdef`, включая секретные достижения Аганима.
- **31 герой**: атрибут, роли, стартовый/покупаемый/бесплатный, event-изменения способностей. Добавлены Bex & Bogg и Dawnbreaker.
- **35 реликвий (antique)**: рецепты, альтернативные сборки, полная стоимость, пулы героев, вложенные компоненты. Apex, Arcanist's Armor, Vermillion Robe и Vindicator's Axe продаются готовыми.
- **186 сувениров** (184 в пулах + 2 неиспользуемых): основной и гибкий пулы, эффекты, аугменты. Добавлены 8 эксклюзивов Bex и Dawnbreaker.
- **Плюсы и минусы сувениров**: 119 редакционных разборов со скрытой ценой предмета — случайный рывок Katana, −45% скорости атаки у Old Pebble, здоровье вместо маны у Nothl Spear и другие ловушки. На странице сувенира есть блок «Плюсы и минусы», в списке — фильтр «⚠ С подвохом». Заметки обновлены под баланс 7026–7030.
- **569 аугментов способностей** и **238 аугментов сувениров**.
- **64 благословения** в 8 ветках: карта древа, стоимость, эффекты, разблокировка героев.
- **15 обычных раундов + секретная арена Аганима**, 6 сложностей, экономика, NPC и мини-игры.
- **Инструменты**: трекер коллекции, калькулятор Cogs, магазин с рероллами (предметы и готовые реликвии; цена растёт на 75 за каждого босса), шансы сувениров (Door Prize / LTO / Crumpy), карта синергий (рецепты реликвий, пересечения статов, связки сувениров со способностями) и **абузы** — курируемый список рабочих и закрытых эксплойтов со статусами, матчами и ссылками на Valve-трекер (`exploits.js`).
- Поиск по всей базе и фильтры по героям/пулам/категориям.

## Как открыть

1. Откройте `index.html` двойным кликом или перетащите в браузер.
2. Всё работает через `file://` — сервер не нужен.

Если браузер ограничивает локальные файлы, запустите простой сервер:

```powershell
cd midway-wiki
python -m http.server 8080
# http://localhost:8080
```

## Структура

```
midway-wiki/
├── index.html          # оболочка вики
├── styles.css          # тёмная тема Dark Carnival
├── app.js              # роутер, страницы, поиск, фильтры
├── data.js             # данные для браузера (window.DATA)
├── data.json           # те же данные в JSON
├── souvenir_notes.js   # редакционные плюсы и минусы сувениров
├── assets/
│   ├── heroes/         # портреты 31 героя
│   └── items/          # иконки предметов, реликвий и сувениров
├── raw/                # исходные текстовые файлы игры (для пересборки)
├── build_data.py       # парсер → data.json
├── extract_icons.py    # извлечение иконок из VPK через Source2Viewer-CLI
├── make_datajs.py      # data.json → data.js
└── icons.json          # карта item id → файл иконки
```

## Пересборка данных

Нужны:

- установленная Dota 2 (по умолчанию `F:\Steam\steamapps\common\dota 2 beta`);
- Python 3.10+;
- пакеты `vdf`, `keyvalues3`, `vpk`;
- [ValveResourceFormat / Source2Viewer CLI](https://github.com/ValveResourceFormat/ValveResourceFormat/releases) — только для иконок.

```powershell
$env:MIDWAY_RAW="$PWD\raw7030"
python build_data.py
python make_datajs.py
```

`MIDWAY_RAW` указывает на распакованную сборку; без переменной парсер читает `raw/`. `build_data.py` читает файлы из выбранной папки, которые, в свою очередь, получены из локального VPK и зеркала [GameTracking-Dota2](https://github.com/SteamDatabase/GameTracking-Dota2). Если Valve выпустит хотфикс, обновите папку и пересоберите данные.

После пересборки поднимите версию ассетов в `index.html` (`styles.css?v=`, `data.js?v=`, `app.js?v=`): GitHub Pages кеширует файлы на 10 минут, и без нового `?v=` правки не видны до истечения кеша.

## Важные оговорки

- Награды за достижения взяты из `eventdef`, а не из сторонних таблиц. Секретные достижения Аганима дают фразы чат-колеса; за «Короля кукол» — комплект The Cosmic King для Ringmaster.
- Для достижения **«Соберите 22 разные реликвии»** в клиенте перечислены 26 предметов; Grove Bow и Imp Claw в список не входят.
- Два сувенира (`monkeys_paw`, `riftshadow_crystal`) есть в определениях, но не входят ни в один пул героев.
- Русская локализация неполная: при отсутствии строки используется английская. Названия предметов и способностей оставлены как в игре.
- **Плюсы и минусы сувениров** — субъективные заметки по описаниям и механике, а не поля из `vdata`. Они лежат отдельно в `souvenir_notes.js`, не участвуют в расчётах и не перезаписываются парсером.
- Калькулятор магазина считает равномерный выбор из пула и цену реролла по полям `m_nRerollStartingCost` (75), `m_nRerollEscalatingCost` (15), `m_nRerollQuadraticCost` (5) и **+75 за каждого побеждённого босса** (по тексту патча 7.42b). В vdata есть дополнительные веса (`m_flAntiqueWeightMultiplier = 0.1`, `m_flNotAffordableWeightMultiplier = 0.04`, `m_flAlreadySeenNotBoughtWeightMultiplier = 0.5`), но без точного алгоритма и текущего золота игрока они не применяются. Шансы магазина — оценка.
- **Сувениры не продаются в обычных слотах магазина.** Их источники — Door Prize (3 карты: эксклюзив, общий main, flex), LTO-слот (по карте весов 63/13/5/5/15) и Crumpy после боссов. Поэтому у сувениров отдельный экран шансов, а рероллы магазина на них не действуют.
- Секретный босс **The Apex Mage** доступен только на Insanity: Rubick после первой комнаты (25%, нужна скрытая комната), Aghanim's Scepter, повторная встреча через 12 комнат и четыре кнопки всей командой.
- Khanda использует иконку `angels_demise` из своего `AbilityTextureName`.

## Источники

- `scripts/dark_carnival_game_mode_achievements.vdata`
- `scripts/dark_carnival_game_mode_encounters.vdata`
- `scripts/events/dark_carnival.eventdef`
- `scripts/dark_carnival_game_mode_item_pool.vdata`
- `scripts/events/dark_carnival/blessings.vdata`
- `scripts/dark_carnival_game_mode.vdata`
- `dota_addons/dark_carnival/scripts/npc/npc_items_custom.txt`
- `dota_addons/dark_carnival/scripts/npc/npc_items_relics.txt`
- `dota_addons/dark_carnival/scripts/npc/npc_items_affixes.txt`
- `dota_addons/dark_carnival/scripts/npc/npc_items_souvenir_affixes.txt`
- `dota_addons/dark_carnival/resource/addon_english.txt`
- локализация `dark_carnival_game_mode_*.txt`, `abilities_*.txt`, `dota_*.txt`

Данные извлечены из build **7030** (патч **7.42b**, 13 декабря 2026). Названия и изображения принадлежат Valve.
