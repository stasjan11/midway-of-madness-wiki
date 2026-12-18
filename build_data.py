# -*- coding: utf-8 -*-
import os, re, json, math, html
import vdf, keyvalues3

ROOT = os.path.dirname(os.path.abspath(__file__))
RAW = os.environ.get("MIDWAY_RAW") or os.path.join(ROOT, "raw")
OUT = os.path.join(ROOT, "data.json")
BUILD = "7041"
PATCH = "7.42b"
ICONS = json.load(open(os.path.join(ROOT, "icons.json"), encoding="utf-8"))

def icon_path(item_id):
    fn = ICONS.get(item_id)
    return "assets/items/" + fn if fn else None

# ---------------------------------------------------------------- helpers
def load_kv1(path):
    with open(path, encoding="utf-8-sig", errors="replace") as f:
        return vdf.parse(f, mapper=dict)

def load_kv1_utf16(path):
    with open(path, encoding="utf-16", errors="replace") as f:
        return vdf.parse(f, mapper=dict)

def tokens(path):
    d = load_kv1(path)
    return d.get("lang", {}).get("Tokens", {})

def merge_loc(*dicts):
    out = {}
    for d in dicts:
        for k, v in d.items():
            out[k] = v
    return out

def ci_map(d):
    m = {}
    for k, v in d.items():
        m.setdefault(k.lower(), v)
    return m

def clean_token(v):
    if not isinstance(v, str):
        return v
    v = v.replace("#|m|#", "").replace("#|f|#", "")
    if v.startswith("#"):
        v = v[1:]
    return v

def tr(key, default=None):
    if key is None:
        return default if default is not None else ""
    k = key[1:] if key.startswith("#") else key
    v = LOC_CI.get(k.lower())
    if v is None:
        return default if default is not None else clean_token(key)
    return clean_token(v)

def fmt_num(x):
    if isinstance(x, bool):
        return "Да" if x else "Нет"
    if isinstance(x, (int, float)):
        if abs(x - round(x)) < 1e-9:
            return str(int(round(x)))
        return ("%g" % x)
    s = str(x).strip()
    if re.fullmatch(r"-?\d+\.0+", s):
        return s.split(".")[0]
    return s

def flatten_values(d, prefix=""):
    out = {}
    if not isinstance(d, dict):
        return out
    for k, v in d.items():
        if isinstance(v, dict):
            if "value" in v:
                out[k] = fmt_num(v["value"])
            else:
                out.update(flatten_values(v, k + "."))
        elif isinstance(v, list):
            out[k] = ", ".join(fmt_num(x) for x in v)
        else:
            out[k] = fmt_num(v)
    return out

def render(text, values):
    if not text:
        return ""
    flat = flatten_values(values)
    aliases = {
        "damage": ["bonus_damage", "damage", "certain_strike_damage"],
        "health": ["bonus_health", "health"],
        "mana": ["bonus_mana", "mana"],
        "attack": ["bonus_attack_damage", "bonus_attack_speed", "attack"],
        "evasion": ["bonus_evasion", "evasion"],
        "armor": ["bonus_armor", "armor"],
        "move_speed": ["bonus_movement_speed", "bonus_move_speed", "move_speed"],
        "attack_range": ["bonus_attack_range", "attack_range_bonus", "attack_range"],
        "cast_range": ["bonus_ability_cast_range", "bonus_cast_range", "cast_range"],
        "AbilityCooldown": ["cooldown", "AbilityCooldown"],
        "cooldown": ["cooldown", "AbilityCooldown"],
    }
    def repl(m):
        key = m.group(1)
        if key in flat:
            return html.escape(str(flat[key]), quote=False)
        for ak in aliases.get(key, []):
            if ak in flat:
                return html.escape(str(flat[ak]), quote=False)
        # try suffix match (some descriptions use short keys)
        for fk, fv in flat.items():
            if fk.endswith("." + key):
                return html.escape(str(fv), quote=False)
        return m.group(0)
    text = text.replace("%%", "%")
    text = re.sub(r"%([A-Za-z0-9_]+)%", repl, text)
    def brace_repl(m):
        key = m.group(1)
        if key in flat:
            return html.escape(str(flat[key]), quote=False)
        if key == "boost_icon":
            return ""
        return ""
    text = re.sub(r"\{[sd]:([A-Za-z0-9_]+)\}", brace_repl, text)
    return text

def strip_html(text):
    return re.sub(r"<[^>]+>", "", text or "").strip()

def pretty_stat(k):
    s = re.sub(r"([a-z])([A-Z])", r"\1 \2", k)
    s = s.replace("_", " ").strip()
    return s[:1].upper() + s[1:]

STAT_LABELS = {
    "bonus_armor": "Броня",
    "bonus_move_speed": "Скорость передвижения",
    "bonus_movement_speed": "Скорость передвижения",
    "bonus_evasion": "Уклонение",
    "bonus_attack_speed": "Скорость атаки",
    "bonus_attack_damage": "Урон от атаки",
    "attack_damage": "Урон от атаки",
    "bonus_damage": "Урон",
    "attack_lifesteal": "Вампиризм",
    "spell_lifesteal": "Вампиризм заклинаний",
    "melee_attack_range": "Дальность атаки в ближнем бою",
    "vision_loss": "Потеря обзора",
    "bonus_health": "Здоровье",
    "bonus_mana": "Мана",
    "bonus_all_stats": "Все атрибуты",
    "bonus_strength": "Сила",
    "bonus_agility": "Ловкость",
    "bonus_intellect": "Интеллект",
    "bonus_health_regen": "Реген здоровья",
    "bonus_mana_regen": "Реген маны",
    "bonus_attack_range": "Дальность атаки",
    "bonus_ability_cast_range": "Дальность заклинаний",
    "attack_range_bonus": "Дальность атаки",
    "cast_range_bonus": "Дальность заклинаний",
    "bonus_spell_amp": "Усиление заклинаний",
    "bonus_lifesteal": "Вампиризм",
    "bonus_spell_lifesteal": "Вампиризм заклинаний",
    "bonus_aoe": "Радиус действия",
    "cooldown_reduction": "Снижение перезарядки",
    "bonus_selected_stat": "Выбранный атрибут",
    "bonus_selected_health": "Выбранное здоровье",
    "bonus_selected_armor": "Выбранная броня",
    "bonus_selected_attack_speed": "Выбранная скорость атаки",
    "bonus_primary_stat": "Основной атрибут",
    "bonus_secondary_stat": "Остальные атрибуты",
    "duration": "Длительность",
    "damage": "Урон",
    "radius": "Радиус",
    "range": "Дальность",
}

def stat_label(k):
    return STAT_LABELS.get(k, pretty_stat(k))

def stats_text(values):
    parts = []
    for k, v in values.items():
        if k.startswith("special_bonus") or k in ("current_level",):
            continue
        if re.fullmatch(r"0(\.0+)?", str(v).strip()):
            continue
        parts.append("%s: %s" % (stat_label(k), v))
    return "; ".join(parts)

# ---------------------------------------------------------------- localization
EN_DC = tokens(os.path.join(RAW, r"dota\pak01_dir\resource\localization\dark_carnival_game_mode_english.txt"))
RU_DC = tokens(os.path.join(RAW, r"dota\pak01_dir\resource\localization\dark_carnival_game_mode_russian.txt"))
EN_AB = tokens(os.path.join(RAW, r"dota\pak01_dir\resource\localization\abilities_english.txt"))
RU_AB = tokens(os.path.join(RAW, r"dota\pak01_dir\resource\localization\abilities_russian.txt"))
EN_DOTA = tokens(os.path.join(RAW, r"dota\pak01_dir\resource\localization\dota_english.txt"))
RU_DOTA = tokens(os.path.join(RAW, r"dota\pak01_dir\resource\localization\dota_russian.txt"))
ADDON_EN = tokens(os.path.join(RAW, r"dota_addons\dark_carnival\resource\addon_english.txt"))
LOC = merge_loc(EN_DOTA, EN_AB, RU_DOTA, RU_AB, ADDON_EN, EN_DC, RU_DC)
LOC_CI = ci_map(LOC)

TRANS_RU_PATH = os.path.join(ROOT, "translations_ru.json")
TRANS_RU = json.load(open(TRANS_RU_PATH, encoding="utf-8")) if os.path.exists(TRANS_RU_PATH) else {}

def item_name(item_id):
    for pref in ("DOTA_Tooltip_Ability_", "DOTA_Tooltip_ability_", "DOTA_Tooltip_item_"):
        key = pref + item_id
        v = LOC_CI.get(key.lower())
        if v:
            return clean_token(v)
    return item_id.replace("item_", "").replace("_", " ").title()

def item_desc(item_id):
    for pref in ("DOTA_Tooltip_ability_", "DOTA_Tooltip_Ability_"):
        for suf in ("_Description", "_desc"):
            v = LOC_CI.get((pref + item_id + suf).lower())
            if v:
                return clean_token(v)
    return ""

def ability_name(ab_id):
    for pref in ("DOTA_Tooltip_Ability_", "DOTA_Tooltip_ability_"):
        v = LOC_CI.get((pref + ab_id).lower())
        if v:
            return clean_token(v)
    return ab_id.replace("_", " ").title()

def hero_display_name(hero_id, hero_file_text=None):
    if hero_id == "bex":
        return "Bex & Bogg"
    if hero_file_text:
        m = re.search(r'"workshop_guide_name"\s+"([^"]+)"', hero_file_text)
        if m:
            return m.group(1)
    return hero_id.replace("_", " ").title()

# ---------------------------------------------------------------- base item costs
def parse_base_item_costs(path):
    text = open(path, encoding="utf-8-sig", errors="replace").read()
    parts = re.split(r'\n\t"(item_[^"]+)"\s*\n\t\{', text)
    costs = {}
    for i in range(1, len(parts) - 1, 2):
        name = parts[i]
        body = parts[i + 1][:2500]
        m = re.search(r'"ItemCost"\s+"(\d+)"', body)
        if m:
            costs[name] = int(m.group(1))
    return costs

def load_base_items():
    path = os.path.join(RAW, r"dota\pak01_dir\scripts\npc\items.txt")
    text = open(path, encoding="utf-8-sig", errors="replace").read()
    # The shipped file has two malformed empty requirement blocks.
    text = re.sub(r'(?m)^\s*""\s*$', '', text)
    text = re.sub(r'(?m)^\s*"ItemRequirements"\s*$\n(?=\s*\})', '', text)
    try:
        return load_kv1_text(text).get("DOTAAbilities", {})
    except Exception:
        return {}

def load_kv1_text(text):
    import io
    with io.StringIO(text) as f:
        return vdf.parse(f, mapper=dict)

BASE_ITEMS = load_base_items()
BASE_COSTS = parse_base_item_costs(os.path.join(RAW, r"dota\pak01_dir\scripts\npc\items.txt"))

# ---------------------------------------------------------------- heroes
hero_pool = keyvalues3.read(os.path.join(RAW, r"dota\pak01_dir\scripts\dark_carnival_game_mode_item_pool.vdata"))
pool_by_short = {}
for short, v in hero_pool.items():
    if not isinstance(v, dict) or "m_sHeroName" not in v:
        continue
    pool_by_short[short] = {
        "npc": v["m_sHeroName"],
        "items": list(v["m_Items"]["m_vecItemNames"]),
        "antiques": list(v["m_Antiques"]["m_vecItemNames"]),
        "main": list(v["m_Souvenirs"]["m_vecItemNames"]),
        "flex": list(v["m_FlexSouvenirPool"]["m_vecItemNames"]),
    }

hero_list_text = open(os.path.join(RAW, r"dota_addons\dark_carnival\scripts\npc\herolist.txt"), encoding="utf-8-sig").read()
herolist = re.findall(r'"(npc_dota_hero_[a-z0-9_]+)"\s+"\d+"', hero_list_text)
hero_order = [h.replace("npc_dota_hero_", "") for h in herolist]

def hero_file(short):
    p = os.path.join(RAW, r"dota\pak01_dir\scripts\npc\heroes", "npc_dota_hero_%s.txt" % short)
    if os.path.exists(p):
        return open(p, encoding="utf-8-sig", errors="replace").read()
    return ""

def parse_hero(short):
    text = hero_file(short)
    block = ""
    m = re.search(r'\n\t"npc_dota_hero_%s"\s*\n\t\{(.*?)\n\t\}' % re.escape(short), text, re.S)
    if m:
        block = m.group(1)
    def g(key):
        mm = re.search(r'"%s"\s+"([^"]*)"' % re.escape(key), block)
        return mm.group(1) if mm else ""
    attr = g("AttributePrimary")
    attr_map = {
        "DOTA_ATTRIBUTE_STRENGTH": ("Сила", "Strength", "str"),
        "DOTA_ATTRIBUTE_AGILITY": ("Ловкость", "Agility", "agi"),
        "DOTA_ATTRIBUTE_INTELLIGENCE": ("Интеллект", "Intelligence", "int"),
        "DOTA_ATTRIBUTE_UNIVERSAL": ("Универсал", "Universal", "all"),
    }
    attr_ru, attr_en, attr_key = attr_map.get(attr, ("Универсал", "Universal", "all"))
    roles = [x.strip() for x in g("Role").split(",") if x.strip()]
    abilities = []
    for slot in range(1, 8):
        ab = g("Ability%d" % slot)
        if ab and not ab.startswith("special_bonus"):
            abilities.append({"slot": slot, "id": ab, "name": ability_name(ab)})
    return {
        "short": short,
        "npc": "npc_dota_hero_" + short,
        "name": hero_display_name(short, text),
        "attr": attr_key,
        "attrRu": attr_ru,
        "attrEn": attr_en,
        "roles": roles,
        "melee": g("AttackCapabilities") == "DOTA_UNIT_CAP_MELEE_ATTACK",
        "complexity": int(g("Complexity") or 1),
        "abilities": abilities,
        "file": text,
    }

# custom hero changes
custom_heroes = load_kv1(os.path.join(RAW, r"dota_addons\dark_carnival\scripts\npc\npc_heroes_custom.txt")).get("DOTAHeroes", {})

def custom_changes(short):
    base = parse_hero(short)
    base_abs = {a["slot"]: a["id"] for a in base["abilities"]}
    node = custom_heroes.get("npc_dota_hero_%s_dc" % short)
    if not node:
        return []
    changes = []
    for slot in range(1, 8):
        key = "Ability%d" % slot
        ab = node.get(key)
        if not ab or ab.startswith("special_bonus"):
            continue
        old = base_abs.get(slot)
        if ab != old:
            changes.append({"slot": slot, "old": old, "oldName": ability_name(old) if old else None,
                            "new": ab, "newName": ability_name(ab)})
    return changes

# starters / unlocks
mode_def = keyvalues3.read(os.path.join(RAW, r"dota\pak01_dir\scripts\dark_carnival_game_mode.vdata"))
mode = mode_def["dark_carnival_act2"]
starter_npcs = list(mode["m_vecPlaytestHeroes"])
starter_shorts = [x.replace("npc_dota_hero_", "") for x in starter_npcs]

bless = keyvalues3.read(os.path.join(RAW, r"dota\pak01_dir\scripts\events\dark_carnival\blessings.vdata"))
hero_unlocks = {}
for u in bless["m_vecHeroUnlocks"]:
    hero_unlocks[u["strHero"]] = {
        "cost": int(u["nCost"]),
        "chapter2": bool(u.get("bRequiresAct2Chapter2", False)),
    }
# Heroes outside the starter list and the blessing tree are free unlocks.
for short in hero_order:
    if short not in starter_shorts and short not in hero_unlocks:
        hero_unlocks[short] = {"cost": 0, "chapter2": False}

# ---------------------------------------------------------------- antiques & recipes
custom_items = load_kv1(os.path.join(RAW, r"dota_addons\dark_carnival\scripts\npc\npc_items_custom.txt")).get("DOTAAbilities", {})

def parse_recipes():
    recipes = {}
    for name, node in custom_items.items():
        if str(node.get("ItemRecipe", "")) != "1":
            continue
        result = node.get("ItemResult")
        if not result:
            continue
        req = node.get("ItemRequirements", {})
        alts = []
        if isinstance(req, dict):
            for k in sorted(req.keys()):
                line = req[k]
                if not isinstance(line, str):
                    continue
                alts.append([c.strip().rstrip("*") for c in line.split(";") if c.strip()])
        cost = int(node.get("ItemCost", 0) or 0)
        recipes[result] = {
            "recipeId": name,
            "recipeName": item_name(name),
            "recipeCost": cost,
            "alternatives": alts,
        }
    return recipes

RECIPES = parse_recipes()

achievement_items = [
    "item_dc_apex","item_dc_arcanists_armor","item_dc_ballista","item_dc_devils_will",
    "item_dc_elven_tunic","item_dc_force_boots","item_dc_giants_ring","item_dc_havoc_hammer",
    "item_dc_khanda","item_dc_minotaur_horn","item_dc_paladin_sword","item_dc_penta_edged_sword",
    "item_dc_princes_knife","item_dc_spell_prism","item_dc_telescope","item_dc_timeless_relic",
    "item_dc_trickster_cloak","item_dc_trident","item_dc_vambrace","item_dc_vermillion_robe",
    "item_dc_vindicators_axe","item_necronomicon_4","item_slippers_of_the_abyss",
    "item_treads_of_ermacor","item_wand_of_the_brine","item_watchers_gaze",
]
achievement_single_items = list(achievement_items)
additional_antiques = ["item_dc_trident", "item_dc_grove_bow", "item_dc_imp_claw"]
intermediate_antiques = [
    "item_dc_keen_optic","item_dc_fairy_trinket","item_dc_quickening_charm",
    "item_pelt_of_the_old_wolf","item_broom_handle","item_vampire_fangs","item_dc_enchanted_quiver",
]
all_antique_ids = list(dict.fromkeys(achievement_items + additional_antiques + intermediate_antiques))
# Future-proof: include antique IDs that appear in hero pools but are not in the hand-written lists.
pool_antique_ids = sorted({x for p in pool_by_short.values() for x in p["antiques"]})
all_antique_ids += [i for i in pool_antique_ids if i not in all_antique_ids]

def item_cost(item_id):
    if item_id in custom_items:
        try:
            return int(custom_items[item_id].get("ItemCost", 0) or 0)
        except Exception:
            pass
    return BASE_COSTS.get(item_id, 0)

def alt_cost(alt):
    return sum(item_cost(x) for x in alt)

def total_cost(result):
    r = RECIPES.get(result)
    if not r:
        return item_cost(result)
    if not r["alternatives"]:
        return r["recipeCost"] + item_cost(result)
    return r["recipeCost"] + min(alt_cost(a) for a in r["alternatives"])

def item_icon_id(item_id):
    # event icon naming; actual path resolution happens later in JS / assets
    if item_id.startswith("item_dark_carnival_relic_"):
        return item_id.replace("item_", "")
    if item_id.startswith("item_dc_"):
        return "dc_" + item_id[len("item_dc_"):]
    if item_id == "item_devils_will" or item_id == "item_dc_devils_will":
        return "devils_will"
    if item_id == "item_necronomicon_4":
        return "necronomicon_4"
    if item_id == "item_treads_of_ermacor":
        return "treads_of_ermacor_agi"
    return item_id.replace("item_", "")

def antique_record(item_id):
    node = custom_items.get(item_id, {})
    base_node = BASE_ITEMS.get(item_id, {})
    vals = node.get("AbilityValues", {}) if isinstance(node.get("AbilityValues", {}), dict) else {}
    if not vals:
        vals = base_node.get("AbilityValues", {}) if isinstance(base_node.get("AbilityValues", {}), dict) else {}
    def node_field(key):
        return node.get(key, base_node.get(key, ""))
    desc = item_desc(item_id)
    rec = RECIPES.get(item_id)
    alts = []
    if rec:
        for alt in rec["alternatives"]:
            alts.append([{
                "id": x,
                "name": item_name(x),
                "cost": item_cost(x),
                "antique": x in all_antique_ids,
            } for x in alt])
    pools = [s for s, p in pool_by_short.items() if item_id in p["antiques"]]
    builds_into = [r for r, rr in RECIPES.items() if any(item_id in a for a in rr["alternatives"])]
    category = "intermediate" if item_id in intermediate_antiques else ("additional" if item_id in additional_antiques else "final")
    if item_id == "item_dc_vambrace":
        category = "achievement-part"
    flat = flatten_values(vals)
    if not desc.strip():
        desc = "Характеристики: " + stats_text(flat)
    behavior = str(node_field("AbilityBehavior") or "")
    return {
        "id": item_id,
        "name": item_name(item_id),
        "icon": icon_path(item_id),
        "cooldown": str(node_field("AbilityCooldown") or ""),
        "manaCost": str(node_field("AbilityManaCost") or ""),
        "castRange": str(node_field("AbilityCastRange") or ""),
        "sharedCooldown": str(node_field("AbilitySharedCooldown") or ""),
        "maxLevel": int(node_field("MaxLevel") or 1),
        "behavior": behavior,
        "passive": "PASSIVE" in behavior,
        "cost": item_cost(item_id),
        "recipeCost": rec["recipeCost"] if rec else 0,
        "totalCost": total_cost(item_id),
        "desc": render(desc, vals),
        "values": flatten_values(vals),
        "recipe": {
            "id": rec["recipeId"],
            "name": item_name(rec["recipeId"]),
            "cost": rec["recipeCost"],
        } if rec else None,
        "alternatives": alts,
        "heroes": pools,
        "buildsInto": builds_into,
        "achievement": item_id in achievement_items,
        "achievementSingle": item_id in achievement_single_items,
        "category": category,
        "note": "",
    }

ANTIQUES = [antique_record(x) for x in all_antique_ids]
ANTIQUE_BY_ID = {a["id"]: a for a in ANTIQUES}

# ---------------------------------------------------------------- souvenirs
relics = load_kv1(os.path.join(RAW, r"dota_addons\dark_carnival\scripts\npc\npc_items_relics.txt")).get("DOTAAbilities", {})

# souvenir affixes
souv_affixes_raw = load_kv1(os.path.join(RAW, r"dota_addons\dark_carnival\scripts\npc\npc_items_souvenir_affixes.txt")).get("DOTAAbilities", {})
souv_aug_by_base = {}
for aid, node in souv_affixes_raw.items():
    av = node.get("AbilityValues", {})
    if not isinstance(av, dict):
        continue
    base = None
    stats = {}
    for k, v in av.items():
        if isinstance(k, str) and k.startswith("item_dark_carnival_relic_") and isinstance(v, dict):
            base = k
            stats = v
            break
    if not base:
        continue
    adjective = node.get("AffixAdjective") or ""
    noun = node.get("AffixNoun") or ""
    title = adjective if adjective == noun else (adjective + " — " + noun if noun else adjective)
    if not title:
        title = ability_name(base)
    souv_aug_by_base.setdefault(base, []).append({
        "id": aid,
        "name": title,
        "stats": {k: fmt_num(v) for k, v in stats.items()},
        "values": {k: fmt_num(v) for k, v in stats.items()},
    })

# souvenir pools reverse
main_heroes = {}
flex_heroes = {}
for short, p in pool_by_short.items():
    for x in p["main"]:
        main_heroes.setdefault(x, []).append(short)
    for x in p["flex"]:
        flex_heroes.setdefault(x, []).append(short)

SOUVENIRS = []
for sid, node in relics.items():
    vals = node.get("AbilityValues", {}) if isinstance(node.get("AbilityValues", {}), dict) else {}
    main = main_heroes.get(sid, [])
    flex = flex_heroes.get(sid, [])
    tier = "main+flex" if main and flex else ("main" if main else ("flex" if flex else "unused"))
    flat = flatten_values(vals)
    desc = render(item_desc(sid), vals)
    _cd = str(node.get("AbilityCooldown", "") or "")
    if _cd:
        desc = desc.replace("%AbilityCooldown%s", fmt_num(_cd) + "s").replace("%AbilityCooldown%", fmt_num(_cd))
    if "%AbilityCooldown%" in desc or "%AbilityCooldown%s" in desc:
        desc = desc.replace("Cooldown: %AbilityCooldown%s", "").replace("cooldown: %AbilityCooldown%s", "")
    if not desc.strip():
        desc = "Характеристики: " + stats_text(flat)
    behavior = str(node.get("AbilityBehavior", "") or "")
    ru = TRANS_RU.get(sid, {})
    _ru_desc = ru.get("desc") or ""
    if _cd and _ru_desc:
        _ru_desc = _ru_desc.replace("%AbilityCooldown%s", fmt_num(_cd) + "с").replace("%AbilityCooldown%", fmt_num(_cd))
    SOUVENIRS.append({
        "id": sid,
        "name": item_name(sid),
        "nameRu": ru.get("name") or "",
        "descRu": _ru_desc,
        "icon": icon_path(sid),
        "cooldown": str(node.get("AbilityCooldown", "") or ""),
        "manaCost": str(node.get("AbilityManaCost", "") or ""),
        "castRange": str(node.get("AbilityCastRange", "") or ""),
        "sharedCooldown": str(node.get("AbilitySharedCooldown", "") or ""),
        "behavior": behavior,
        "passive": "PASSIVE" in behavior,
        "desc": desc,
        "values": flat,
        "main": main,
        "flex": flex,
        "tier": tier,
        "exclusive": bool(main and len(main) == 1 and not flex),
        "augments": souv_aug_by_base.get(sid, []),
        "cost": int(node.get("ItemCost", 0) or 0),
    })
SOUVENIRS.sort(key=lambda x: x["name"].lower())
SOUV_BY_ID = {s["id"]: s for s in SOUVENIRS}

# ---------------------------------------------------------------- ability augments
affix_raw = load_kv1(os.path.join(RAW, r"dota_addons\dark_carnival\scripts\npc\npc_items_affixes.txt")).get("DOTAAbilities", {})
HEROES_ALL = list(pool_by_short.keys())

def find_hero_prefix(rest):
    for h in sorted(HEROES_ALL, key=len, reverse=True):
        if rest == h or rest.startswith(h + "_"):
            return h
    return None

ABILITY_AUGS = {h: [] for h in HEROES_ALL}
GENERIC_AUGS = []
for aid, node in affix_raw.items():
    if not aid.startswith("item_dark_carnival_affix_"):
        continue
    rest = aid[len("item_dark_carnival_affix_"):]
    hero = find_hero_prefix(rest)
    av = node.get("AbilityValues", {})
    if not isinstance(av, dict):
        continue
    entries = []
    for ab_id, stats in av.items():
        if not isinstance(stats, dict):
            continue
        if not ab_id.startswith("item_"):
            entries.append((ab_id, stats))
    if not entries:
        continue
    recs = []
    for ab_id, stats in entries:
        stat_items = []
        for sk, sv in stats.items():
            stat_items.append({"key": sk, "label": pretty_stat(sk), "value": fmt_num(sv)})
        recs.append({
            "id": aid,
            "abilityId": ab_id,
            "abilityName": ability_name(ab_id),
            "stats": stat_items,
        })
    if hero:
        ABILITY_AUGS[hero].extend(recs)
    else:
        GENERIC_AUGS.extend(recs)

for h in ABILITY_AUGS:
    ABILITY_AUGS[h].sort(key=lambda x: (x["abilityName"], x["stats"][0]["key"] if x["stats"] else ""))

# ---------------------------------------------------------------- general augments
GENERIC_SOCKET_IDS = [
    "item_dark_carnival_affix_item_stat_bonus",
    "item_dark_carnival_affix_item_active_bonus",
    "item_dark_carnival_affix_item_extra_charge",
    "item_dark_carnival_affix_support_adjacent",
    "item_dark_carnival_affix_support_all",
]
SOCKET_AUGMENTS = []
for aid in GENERIC_SOCKET_IDS:
    node = affix_raw.get(aid, {})
    vals = node.get("AbilityValues", {}) if isinstance(node.get("AbilityValues", {}), dict) else {}
    SOCKET_AUGMENTS.append({
        "id": aid,
        "name": item_name(aid),
        "desc": render(item_desc(aid), vals),
        "values": flatten_values(vals),
    })

EVENT_AUGMENTS = []
event_affix_path = os.path.join(RAW, r"dota_addons\dark_carnival\scripts\npc\npc_items_affixes_event_npcs.txt")
if os.path.exists(event_affix_path):
    event_affix_raw = load_kv1(event_affix_path).get("DOTAAbilities", {})
    for aid, node in event_affix_raw.items():
        vals = node.get("AbilityValues", {}) if isinstance(node.get("AbilityValues", {}), dict) else {}
        desc = render(item_desc(aid), vals)
        desc = re.sub(r"<img[^>]*>", "", desc)
        # The internal name encodes the NPC and the trade-off direction.
        npc = "Event NPC"
        if "tiny_" in aid: npc = "Tubby"
        elif "tonko_" in aid: npc = "Keeno"
        elif "glass_cannon" in aid: npc = "Bashy"
        elif "splashy_" in aid: npc = "Splashy"
        elif "life_broker_" in aid: npc = "Asmodeal"
        elif "zappy_" in aid: npc = "Zappy"
        EVENT_AUGMENTS.append({
            "id": aid,
            "name": item_name(aid),
            "npc": npc,
            "desc": desc,
            "values": flatten_values(vals),
        })
    EVENT_AUGMENTS.sort(key=lambda x: (x["npc"], x["name"]))

# Eldritch socket augments: descriptions only say "weakens you", so read the modifier data.
modifiers_path = os.path.join(RAW, r"dota\pak01_dir\scripts\dark_carnival_game_mode_modifiers.vdata")
modifiers = keyvalues3.read(modifiers_path) if os.path.exists(modifiers_path) else {}
ELDRITCH_AUGMENTS = []
MOD_LABELS = {
    "MODIFIER_PROPERTY_MOVESPEED_BONUS_PERCENTAGE": "Скорость передвижения, %",
    "MODIFIER_PROPERTY_MOVESPEED_BONUS_CONSTANT": "Скорость передвижения",
    "MODIFIER_PROPERTY_BASEDAMAGEOUTGOING_PERCENTAGE": "Базовый урон, %",
    "MODIFIER_PROPERTY_PREATTACK_BONUS_DAMAGE": "Урон от атаки",
    "MODIFIER_PROPERTY_SPELL_AMPLIFY_PERCENTAGE": "Усиление заклинаний, %",
    "MODIFIER_PROPERTY_ATTACKSPEED_PERCENTAGE": "Скорость атаки, %",
    "MODIFIER_PROPERTY_ATTACKSPEED_BONUS_CONSTANT": "Скорость атаки",
    "MODIFIER_PROPERTY_EXTRA_HEALTH_PERCENTAGE": "Макс. здоровье, %",
    "MODIFIER_PROPERTY_HEALTH_BONUS": "Здоровье",
    "MODIFIER_PROPERTY_EXTRA_MANA_PERCENTAGE": "Макс. мана, %",
    "MODIFIER_PROPERTY_MANA_BONUS": "Мана",
    "MODIFIER_PROPERTY_STATS_STRENGTH_BONUS": "Сила",
    "MODIFIER_PROPERTY_STATS_AGILITY_BONUS": "Ловкость",
    "MODIFIER_PROPERTY_STATS_INTELLECT_BONUS": "Интеллект",
    "EDarkCarnivalGameModeAttribute_ItemCostIncrease": "Цена предметов, %",
}
for aid, node in affix_raw.items():
    if "eldritch" not in aid:
        continue
    mod_name = node.get("EldritchModifier")
    if not mod_name:
        continue
    mod = modifiers.get(mod_name) if hasattr(modifiers, "get") else None
    if not isinstance(mod, dict):
        continue
    stats = {}
    for section in ("m_mapModifierFunctions", "m_mapGameModeAttributes"):
        part = mod.get(section, {})
        if isinstance(part, dict):
            for k, v in part.items():
                stats[MOD_LABELS.get(k, pretty_stat(k))] = fmt_num(v)
    per_rar = {}
    part = mod.get("m_mapModifierFunctionsPerRarity", {})
    if isinstance(part, dict):
        for k, v in part.items():
            per_rar[MOD_LABELS.get(k, pretty_stat(k))] = fmt_num(v)
    first_stat = next(iter(stats), "штраф")
    ELDRITCH_AUGMENTS.append({
        "id": aid,
        "name": "Eldritch — " + first_stat,
        "desc": render(item_desc(aid), {}),
        "stats": stats,
        "perRarity": per_rar,
    })
ELDRITCH_AUGMENTS.sort(key=lambda x: x["name"])

SOCKET_TOOLS = []
for aid in ("item_dark_carnival_socket_tool_upgrade", "item_dark_carnival_socket_tool_duplicate", "item_dark_carnival_socket_tool_extract", "item_dark_carnival_socket_tool_cleanse"):
    node = custom_items.get(aid, {})
    if node:
        SOCKET_TOOLS.append({
            "id": aid,
            "name": item_name(aid),
            "desc": render(item_desc(aid), {}),
        })

GENERAL_AUGMENTS = {
    "socket": SOCKET_AUGMENTS,
    "eventNpc": EVENT_AUGMENTS,
    "eldritch": ELDRITCH_AUGMENTS,
    "tools": SOCKET_TOOLS,
}

# ---------------------------------------------------------------- heroes build
HEROES = []
for short in hero_order:
    if short not in pool_by_short:
        continue
    base = parse_hero(short)
    p = pool_by_short[short]
    changes = custom_changes(short)
    unlock = hero_unlocks.get(short)
    HEROES.append({
        "id": short,
        "npc": base["npc"],
        "name": base["name"],
        "attr": base["attr"],
        "attrRu": base["attrRu"],
        "attrEn": base["attrEn"],
        "roles": base["roles"],
        "melee": base["melee"],
        "complexity": base["complexity"],
        "start": short in starter_shorts,
        "unlockCost": unlock["cost"] if unlock else 0,
        "chapter2": bool(unlock and unlock["chapter2"]),
        "portrait": "assets/heroes/%s.png" % short,
        "items": [{"id": x, "name": item_name(x), "icon": icon_path(x), "cost": item_cost(x)} for x in p["items"]],
        "antiqueIds": p["antiques"],
        "main": p["main"],
        "flex": p["flex"],
        "augments": ABILITY_AUGS.get(short, []),
        "changes": changes,
        "abilities": base["abilities"],
    })
HERO_BY_ID = {h["id"]: h for h in HEROES}

# ---------------------------------------------------------------- achievements
ach_def = keyvalues3.read(os.path.join(RAW, r"dota\pak01_dir\scripts\dark_carnival_game_mode_achievements.vdata"))

eventdef = load_kv1_utf16(os.path.join(RAW, r"dota\pak01_dir\scripts\events\dark_carnival.eventdef"))
root = eventdef.get("EVENT_ID_DARK_CARNIVAL", {})
reward_actions = {}
def collect_rewards(o):
    if isinstance(o, dict):
        for k, v in o.items():
            if isinstance(v, dict) and "action_id" in v and "rewards" in v:
                reward_actions[k] = v
            collect_rewards(v)
    elif isinstance(o, list):
        for v in o:
            collect_rewards(v)
collect_rewards(root)

EMOTICONS = {
    "447": "Cogliacci (ухмылка)",
    "448": "Cogliacci (недоумение)",
    "449": "Cogliacci (смех)",
    "450": "Cogliacci (шок)",
    "451": "Cogliacci (злость)",
    "452": "Cogliacci (череп)",
    "453": "Cogliacci (в очках)",
    "454": "Cogliacci (насмешка)",
    "455": "Cogliacci (apex)",
}
CHAT = {
    "843": "«Tide»",
    "844": "Cogliostro и Cogliacci (спрей/фраза)",
    "845": "Slark (спрей/фраза)",
    "847": "«Well done! I love it!»",
    "848": "«I win!»",
    "849": "«You killed me! Oh no! Wait, I'm unkillable.»",
    "850": "«You're doing terribly.»",
    "851": "«Don't pick fights with a god.»",
    "858": "«Here I am! OR AM I HERE? I'M IN YOUR HEAD!»",
    "859": "«Whew! That was hard! That's a thing I would say if it hadn't been easy!»",
}
REWARD_ITEMS = {
    "37180": "Cogliacci Bundle (Ringmaster)",
    "37194": "The Cosmic King (Ringmaster)",
    "34397": "Cosmic Chaos Baby Roshan",
    "31345": "Dark Carnival Ward",
    "36254": "Dark Carnival Candy Sack",
}

def reward_text(block):
    if not block:
        return "Награда не указана в клиенте (откроется позже)"
    parts = []
    rewards = block.get("rewards", {})
    if not isinstance(rewards, dict):
        return "Награда не указана в клиенте (откроется позже)"
    for r in rewards.values():
        if not isinstance(r, dict):
            continue
        cls = r.get("reward_class", "")
        g = r.get("grants", {})
        if not isinstance(g, dict):
            continue
        if cls == "CandySack":
            q = 0
            gi = g.get("grant_consumable_item_charges", {})
            if isinstance(gi, dict):
                try:
                    q = int(gi.get("quantity", 0))
                except Exception:
                    q = 0
            parts.append("%d× Dark Carnival Candy Sack" % q)
        elif cls in ("Cosmetic", "HeroCosmeticReward"):
            item = str(g.get("grant_item", ""))
            parts.append(REWARD_ITEMS.get(item, "Предмет #%s" % item))
        elif cls == "Bauble":
            if "grant_emoticon" in g:
                eid = str(g["grant_emoticon"])
                parts.append("Эмотикон: " + EMOTICONS.get(eid, "#" + eid))
            if "grant_permanent_chat_wheel_messages" in g:
                cid = str(g["grant_permanent_chat_wheel_messages"])
                parts.append("Чат-колесо: " + CHAT.get(cid, "#" + cid))
            if "grant_chat_wheel_messages" in g:
                cid = str(g["grant_chat_wheel_messages"])
                parts.append("Чат-колесо: " + CHAT.get(cid, "#" + cid))
        elif cls == "Trophy":
            parts.append("Midway of Madness Completionist Trophy")
        elif cls == "Treasure":
            parts.append("Сокровище Dark Carnival")
        elif cls == "StoreCoin":
            parts.append("Монеты магазина Dark Carnival")
        else:
            parts.append(cls or "Награда")
    return ", ".join(parts) if parts else "Награда не указана в клиенте (откроется позже)"

def condition_text(key, req):
    rtype = req.get("m_eType", "")
    stat = req.get("m_eStat", "")
    target = req.get("m_nTarget")
    cond = req.get("m_eCondition", "")
    minasc = req.get("m_nMinAscension")
    asc_names = ["Клоун", "Остряк", "Шут", "Арлекин", "Король кукол", "Безумие"]
    if key == "play_the_mode":
        return "Сыграйте один забег в Midway of Madness."
    if key.startswith("beat_ascension_") and key[-1].isdigit():
        lvl = int(key[-1])
        return "Победите Кольяччи на сложности «%s» или выше." % asc_names[lvl]
    if key == "beat_ascension_3_all_heroes":
        return "Победите Кольяччи на «Короле кукол» или выше каждым из 31 героя."
    if key == "beat_ascension_3_no_lives":
        return "Победите Кольяччи на «Шуте» или выше, не покупая жизни."
    if key == "reach_aghanim":
        return "Доберитесь до секретной арены Аганима на сложности «Безумие»."
    if key == "beat_aghanim":
        return "Победите Аганима, The Apex Mage, на секретной арене."
    if key == "unlock_a_hero":
        return "Разблокируйте любого героя за 100 шестерёнок."
    if key == "unlock_all_heroes":
        return "Разблокируйте всех героев режима."
    if key.startswith("upgrade_points_"):
        return "Получите %s очков улучшений (уровень пропуска)." % key.rsplit("_", 1)[-1]
    if key == "discover_an_antique":
        return "Соберите любую реликвию (антиквариат)."
    if key == "discover_all_antiques":
        return "Соберите 22 разные реликвии из 26, которые считаются для достижения."
    if key == "win_with_all_souvenirs":
        return "Соберите всю коллекцию сувениров (засчитывается после победы над первым боссом)."
    if key == "million_damage":
        return "Нанесите 1 000 000 урона за один забег и победите Кольяччи."
    if key == "three_stars_all_rooms":
        return "Получите 3 звезды в каждой комнате забега и победите Кольяччи."
    if key == "kill_10000_enemies":
        return "Убейте 10 000 врагов (суммарно по всем забегам)."
    if key == "ability_level_8":
        return "Прокачайте базовую способность или ультимейт до 8 уровня."
    if key == "heal_1000000":
        return "Исцелите 1 000 000 здоровья (суммарно)."
    if key == "earn_1000000_gold":
        return "Заработайте 1 000 000 золота (суммарно)."
    if key == "egg_keeper_double_or_nothing":
        return "Выиграйте Double or Nothing у Яйкина (Eggmund)."
    if key == "big_top_brawl_last_standing":
        return "Останьтесь последним выжившим в Big Top Brawl."
    if key == "all_achievements":
        return "Выполните все остальные достижения режима."
    if rtype == "EDarkCarnivalAchievementRequirement_EventActionCollection":
        if req.get("m_bRequireWholeCollection"):
            return "Соберите всю коллекцию: %s." % req.get("m_sEventActionPrefix", "")
        return "Выполните %s действие(й)." % (target or 1)
    if rtype == "EDarkCarnivalAchievementRequirement_AntiqueCollection":
        return "Соберите %s реликвий." % ("все" if req.get("m_bRequireWholeCollection") else (target or 1))
    if rtype == "EDarkCarnivalAchievementRequirement_SouvenirCollection":
        return "Соберите все сувениры."
    if rtype == "EDarkCarnivalAchievementRequirement_Stat":
        stat_map = {
            "EDarkCarnivalPlayerStat_GamesPlayed": "Сыграйте %s забегов.",
            "EDarkCarnivalPlayerStat_TotalKills": "Убейте %s врагов.",
            "EDarkCarnivalPlayerStat_MostDamageInBeatenRun": "Нанесите %s урона за победный забег.",
            "EDarkCarnivalPlayerStat_TotalHealing": "Исцелите %s здоровья.",
            "EDarkCarnivalPlayerStat_TotalGoldEarned": "Заработайте %s золота.",
        }
        return (stat_map.get(stat, "%s: %s") % (target or "?")) if stat in stat_map else "%s: %s" % (stat, target)
    if cond == "EDarkCarnivalAchievementCondition_BeatWithoutBuyingLives":
        return "Победите на сложности не ниже «Шута», не покупая жизни."
    return "Условие: %s" % rtype

ACH_NAME_RU = {
    "reach_aghanim": "Доберитесь до Аганима",
    "beat_aghanim": "Победите Аганима",
    "beat_ascension_3_all_heroes": "Одолейте Кольяччи на «Короле кукол» каждым героем",
    "discover_all_antiques": "Соберите 22 разные реликвии",
    "win_with_all_souvenirs": "Соберите всю коллекцию сувениров",
}
ACHIEVEMENTS = []
for key, node in ach_def.items():
    if not isinstance(node, dict) or "m_unAchievementID" not in node:
        continue
    reqs = node.get("m_vecRequirements", [])
    req = reqs[0] if isinstance(reqs, list) and reqs else {}
    aid = int(node["m_unAchievementID"])
    reward_key = node.get("m_sRewardEventAction", "")
    ach_name = ACH_NAME_RU.get(key) or strip_html(tr(node.get("m_sLocDescription", "")))
    ACHIEVEMENTS.append({
        "id": aid,
        "key": key,
        "name": ach_name,
        "condition": condition_text(key, req),
        "reward": reward_text(reward_actions.get(reward_key)),
        "rewardKey": reward_key,
        "chapter2": bool(node.get("m_bRequiresAct2Chapter2", False)),
        "hidden": bool(node.get("m_bHideProgress", False)),
        "minAscension": req.get("m_nMinAscension"),
        "target": req.get("m_nTarget"),
        "type": req.get("m_eType"),
    })
ACHIEVEMENTS.sort(key=lambda x: x["id"])

# ---------------------------------------------------------------- blessings
bless_nodes = []
type_nodes = bless.get("m_mapBlessingTypes", {})
color_cat = {}
for nid, n in bless["m_mapBlessings"].items():
    if n.get("strLocPathTitle"):
        color_cat[tuple(n.get("color", []))] = n["strLocPathTitle"]

def bless_type_name(t):
    return tr("DOTA_LabyrinthBlessing_%s_Name:f" % t, t.replace("_", " ").title())

def clean_icu_plural(s, value):
    if not isinstance(s, str) or ", plural," not in s:
        return s
    def pick(m):
        opts = {}
        for om in re.finditer(r'(=\d+|\w+)\s*\{([^{}]*)\}', m.group(1)):
            opts[om.group(1)] = om.group(2)
        try:
            n = int(value)
        except Exception:
            n = 1
        if "=%d" % n in opts:
            return opts["=%d" % n]
        if n == 1 and "one" in opts:
            return opts["one"]
        mod10, mod100 = n % 10, n % 100
        if "few" in opts and 2 <= mod10 <= 4 and not 12 <= mod100 <= 14:
            return opts["few"]
        if "many" in opts and (mod10 == 0 or mod10 >= 5 or 11 <= mod100 <= 14):
            return opts["many"]
        return opts.get("other", next(iter(opts.values()), ""))
    return re.sub(r'\{[A-Za-z0-9_]+,\s*plural,\s*((?:[^{}]*\{[^{}]*\})+)\}', pick, s)

def bless_type_desc(t, value):
    s = tr("DOTA_LabyrinthBlessing_%s_Desc:f" % t, "")
    s = s.replace("{s:instance_amount}", fmt_num(value)).replace("{d:instance_amount}", fmt_num(value))
    return clean_icu_plural(s, value)

for nid, n in bless["m_mapBlessings"].items():
    color = tuple(n.get("color", []))
    cat_token = color_cat.get(color, "#DOTA_Dark_Carnival_Blessings_Category_1")
    btype = n.get("BlessingType", "")
    bless_nodes.append({
        "key": nid,
        "id": int(n.get("nID", 0)),
        "type": btype,
        "name": bless_type_name(btype),
        "desc": bless_type_desc(btype, n.get("flValue", 0)),
        "cost": int(n.get("nCost", 0)),
        "value": n.get("flValue", 0),
        "start": bool(n.get("bStartNode", False)),
        "x": n.get("vecPos", [0, 0])[0],
        "y": n.get("vecPos", [0, 0])[1],
        "size": n.get("flSize", 4),
        "color": list(color),
        "category": tr(cat_token),
    })

edges = []
for e in bless.get("m_vecPaths", []):
    edges.append({"a": e.get("Node1"), "b": e.get("Node2"), "color": list(e.get("color", []))})

categories = []
seen = set()
for n in bless_nodes:
    if n["category"] not in seen:
        seen.add(n["category"])
        categories.append(n["category"])

def find_dict_by_key(o, key):
    if isinstance(o, dict):
        if key in o and isinstance(o[key], dict):
            return o[key]
        for v in o.values():
            r = find_dict_by_key(v, key)
            if r is not None:
                return r
    elif isinstance(o, list):
        for v in o:
            r = find_dict_by_key(v, key)
            if r is not None:
                return r
    return None

def cogs_to_level(n, base, per_level):
    return n * base + per_level * n * (n - 1) // 2

bless_action = find_dict_by_key(root, "dark_carnival_blessing_level")
bless_max_level = int((bless_action or {}).get("max_grants", 0) or 0)
bless_total_points = sum(int(n["cost"]) for n in bless_nodes)
bless_base = int(bless.get("m_nBlessingLevelBaseCost", 20))
bless_per = int(bless.get("m_nBlessingLevelCostPerLevel", 2))

BLESSINGS = {
    "nodes": bless_nodes,
    "edges": edges,
    "categories": categories,
    "heroUnlocks": [{"hero": h, **hero_unlocks[h]} for h in hero_unlocks],
    "startHeroes": starter_shorts,
    "levelCost": {
        "base": bless_base,
        "perLevel": bless_per,
        "partyBonusPct": int(bless.get("m_nPartyBonusPctPerMember", 5)),
    },
    "maxLevel": bless_max_level,
    "totalNodeCost": bless_total_points,
    "cogsToMaxLevel": cogs_to_level(bless_max_level, bless_base, bless_per),
    "cogsForAllNodes": cogs_to_level(bless_total_points, bless_base, bless_per),
}

# ---------------------------------------------------------------- rounds / mode info
rounds = []
round_names = mode.get("m_vecRoundNameLocTokens", [])
for i, rd in enumerate(mode.get("m_vecRounds", [])):
    encs = [tr(x) for x in rd.get("m_vecEncounterNames", [])]
    # The first entry is the starting room, not a scored round.
    if i == 0 and rd.get("m_vecEncounterNames") == ["starting_room"]:
        continue
    rn = i  # rounds after the starting room line up with m_vecRoundNameLocTokens
    raw_encs = rd.get("m_vecEncounterNames", [])
    secret = "combat_15_aghanim" in raw_encs
    rname = tr(round_names[rn - 1]) if 0 <= rn - 1 < len(round_names) else "Раунд %d" % rn
    if secret:
        rname = "The Apex Mage"
    rounds.append({
        "n": rn,
        "name": rname,
        "encounters": encs,
        "xp": int(rd.get("m_nPerPlayerXPPool", 0)),
        "gold": int(rd.get("m_nPerPlayerGoldPool", 0)),
        "shopMax": int(rd.get("m_nShopMaxItemCost", 0)),
        "chickenGold": int(rd.get("m_nCrateBonusChickenGold", 0)),
        "boss": bool(rd.get("m_bBossesBecomeElite", False)),
        "noRewards": bool(rd.get("m_bNoCombatRewards", False)),
        "secret": secret,
    })

asc_names = []
for i in range(6):
    key = "DOTA_DarkCarnivalGameMode_AscensionName_%d" % i
    if i == 5:
        key = "DOTA_DarkCarnivalGameMode_AscensionName_Infinite_NoLevel"
    asc_names.append(tr(key))
asc_mods = [tr("DOTA_DarkCarnivalGameMode_AscensionModifier_%d" % i) for i in range(6)]
DIFFICULTIES = [{
    "level": i + 1,
    "name": asc_names[i],
    "modifier": asc_mods[i],
    "damageBonusPct": 6 * i,
    "healthBonusPct": 9 * i,
} for i in range(6)]

OPTIONAL_META = {
    "capture_point": ("Защита (Defend)", "Защитите контрольные точки и союзника от волн врагов.", True),
    "escort": ("Сопровождение (Escort)", "Проведите союзника к кристаллам.", False),
    "rescue": ("Спасение (Rescue)", "Освободите и спасите союзника.", True),
    "retrieval": ("Доставка (Retrieval)", "Принесите кристаллы союзнику.", False),
    "channel": ("Захват аванпостов (Channel)", "Захватите оба аванпоста, чтобы освободить союзника.", True),
    "press": ("Кнопки (Press)", "Нажмите все кнопки вместе с союзником.", False),
}
OPTIONAL_OBJECTIVES = []
for o in mode.get("m_vecOptionalObjectives", []):
    raw = o.get("m_sName", "")
    key = raw.replace("npc_dota_dark_carnival_optional_objective_", "").replace("_logic", "")
    name, desc, linear = OPTIONAL_META.get(key, (key.replace("_", " ").title(), "", bool(o.get("m_bAllowLinearMaps"))))
    OPTIONAL_OBJECTIVES.append({
        "key": key,
        "name": name,
        "desc": desc,
        "linear": bool(o.get("m_bAllowLinearMaps", False)),
        "chanceIfEligible": round(100.0 / 3.0, 1),
    })

_rubick_cfg = next((x for x in (mode.get("m_vecScheduledAirlockEventNPCs", []) or []) if "rubick" in str(x.get("m_sEventNPCName", ""))), {})
RUBICK_CFG = {
    "spawnChancePct": float(_rubick_cfg.get("m_flSpawnChance", 25) or 0),
    "minAscensionLevel": int(_rubick_cfg.get("m_nMinAscensionLevel", 5) or 0),
    "returnDelay": int(_rubick_cfg.get("m_nReturnVisitRoundDelay", 12) or 0),
    "requiresHiddenRound": bool(_rubick_cfg.get("m_bRequiresHiddenRound", False)),
}

MODE_INFO = {
    "title": "The Midway of Madness",
    "titleRu": tr("DOTA_Dark_Carnival_Tabs_PVE"),
    "players": int(mode.get("m_nPlayerCount", 4)),
    "lives": int(mode.get("m_nPlayerStartingRespawns", 2)),
    "respawnTime": float(mode.get("m_flPlayerRespawnTime", 6)),
    "lifePrice": int(mode.get("m_nLifePrice", 500)),
    "lifeMaxPrice": int(mode.get("m_nLifeMaxPrice", 800)),
    "starThresholds": list(mode.get("m_vecScoreThresholds", [30, 60, 90])),
    "shopSlots": int(mode.get("m_nShopMaxItems", 3)),
    "rerollStart": int(mode.get("m_nRerollStartingCost", 75)),
    "rerollBossStep": 75,
    "rerollStep": int(mode.get("m_nRerollEscalatingCost", 15)),
    "rerollQuadratic": int(mode.get("m_nRerollQuadraticCost", 5)),
    "discountPct": int(mode.get("m_flPriceDiscount", 20)),
    "shopWeights": {
        "antique": float(mode.get("m_flAntiqueWeightMultiplier", 0.1)),
        "upgradeItem": float(mode.get("m_flShopUpgradeItemWeightMultiplier", 12)),
        "notAffordable": float(mode.get("m_flNotAffordableWeightMultiplier", 0.04)),
        "notAffordableReroll": float(mode.get("m_flNotAffordableRerollWeightMultiplier", 0.2)),
        "alreadySeen": float(mode.get("m_flAlreadySeenNotBoughtWeightMultiplier", 0.5)),
        "skippedAffordable": float(mode.get("m_flSkippedAffordableItemsWeightMultiplier", 0.05)),
        "lowCostUpgraded": float(mode.get("m_flLowCostUpgradedItemWeightMultiplier", 0.02)),
        "maxRelicOffers": int(mode.get("m_nShopMaxRelicOffers", 0)),
        "ltoCount": int(mode.get("m_nNumLimitedTimeOffers", 1)),
        "ltoSouvenirChancePct": float(mode.get("m_flLimitedTimeOfferSouvenirChance", 40)),
        "ltoShardChancePct": float(mode.get("m_flLimitedTimeOfferShardChance", 20)),
        "ltoTypeWeights": {k.replace("EDarkCarnivalLimitedTimeSlotType_", ""): float(v) for k, v in (mode.get("m_mapLimitedTimeSlotTypeToWeight", {}) or {}).items()},
        "baseLegendaryAffixChance": float(mode.get("m_flBaseLegendaryAffixChance", 0.01)),
        "escalatingLegendaryAffixChance": float(mode.get("m_flEscalatingLegendaryAffixChance", 0.002)),
        "rareAffixChance": float(mode.get("m_flRareAffixChance", 0.08)),
        "uncommonAffixChance": float(mode.get("m_flUncommonAffixChance", 0.3)),
    },
    "souvenirTimer": int(mode.get("m_nSouvenirPickTimeLimit", 30)),
    "maxEnemies": int(mode.get("m_nMaxEnemiesAlive", 100)),
    "startingHealthLossPerDeath": int(mode.get("m_nPlayerMaxHealthLostPerNoRespawnDeath", 30)),
    "maxHealthLossFromDeaths": int(mode.get("m_nMaxHealthLostForNoRespawnDeaths", 90)),
    "ascensionDamagePct": float(mode.get("m_flAscensionBonusDamagePerLevel", 6)),
    "ascensionHealthPct": float(mode.get("m_flAscensionBonusHealthPerLevel", 9)),
    "ticketsPerStar": int(mode.get("m_nCarnivalTicketsPerStar", 1)),
    "ticketsFirstForm": int(mode.get("m_nCarnivalTicketsForFirstForm", 16)),
    "ticketsSecondForm": int(mode.get("m_nCarnivalTicketsForSecondForm", 16)),
    "ticketsAscensionUnlock": int(mode.get("m_nCarnivalTicketsForAscensionUnlock", 100)),
    "ticketsAscensionBonusPct": float(mode.get("m_flCarnivalTicketsBonusPctPerAscensionLevel", 0) or 0),
    "crateChickenChanceInN": int(mode.get("m_nCrateBonusChickenChance", 0) or 0),
    "crateChickenDuration": float(mode.get("m_flCrateBonusChickenDuration", 0) or 0),
    "crateCountDefault": 4,
    "crateRespawnDefault": 12,
    "optionalObjectives": OPTIONAL_OBJECTIVES,
    "optionalObjectiveGroups": [
        {"rounds": list(g.get("m_vecRounds", [])), "count": int(g.get("m_nObjectiveCount", 1))}
        for g in mode.get("m_vecOptionalObjectiveRoundGroups", [])
    ],
    "optionalObjectiveSpawnDelay": float(mode.get("m_flOptionalObjectiveSpawnDelay", 0) or 0),
    "rounds": rounds,
    "difficulties": DIFFICULTIES,
    "hiddenRoundMinAscension": int(mode.get("m_nHiddenRoundMinAscension", 0) or 0),
    "hiddenRoundChancePct": float(mode.get("m_flHiddenRoundChance", 0) or 0),
    "rubick": RUBICK_CFG,
}

# ---------------------------------------------------------------- npcs / mechanics
NPCS = [
    {"name": "Помятыш (Crumpy)", "role": "Сувениры",
     "text": "Предлагает случайный сувенир, редкую или легендарную примочку для одного из ваших сувениров."},
    {"name": "Яйкин (Eggmund)", "role": "Яйцо / Double or Nothing",
     "text": "Даёт яйцо: оно снижает получаемое лечение и разбивается при смерти. Верните яйцо — команда получит золото. Можно сыграть в Double or Nothing и удвоить награду (или потерять всё)."},
    {"name": "Асмодель (Life Broker)", "role": "Жизни",
     "text": "Обменивает одну жизнь на золото, скидку в магазине или предмет Unwavering Condition."},
    {"name": "Промосчик (Shifty / Augment Smith)", "role": "Аугменты предметов",
     "text": "Оставьте предмет — через 2 комнаты он вернётся, и во всех его ячейках будут примочки."},
    {"name": "Ковщик (Smitty / Augment Tuner)", "role": "Тюнинг примочек",
     "text": "Меняет все примочки предмета на улучшения только одной способности, сувенира или предмета."},
    {"name": "Переработус (Scrappy)", "role": "Разбор предметов",
     "text": "Уничтожает предмет, чтобы изъять из него все примочки."},
    {"name": "Копирка (Ditto)", "role": "Копирование примочек",
     "text": "Создаёт копию случайной примочки в выбранном предмете."},
    {"name": "Рубик (Rubick)", "role": "Секретный маршрут / обмен",
     "text": "На «Безумии» (Ascension %d+) может появиться после первой комнаты — но только если забегу выпал скрытый раунд (шанс %s%%). Если скрытый раунд есть, Rubick приходит гарантированно (шанс спавна %s%%). Через %d комнат возвращается перед Кольяччи: отдайте ему Aghanim's Scepter и встаньте на четыре кнопки всей командой, чтобы открыть портал к Аганиму. Также обменивает способности на аугменты и предметы." % (RUBICK_CFG["minAscensionLevel"], fmt_num(MODE_INFO["hiddenRoundChancePct"]), fmt_num(RUBICK_CFG["spawnChancePct"]), RUBICK_CFG["returnDelay"])},
    {"name": "Торговец свитками (Scroll Dealer)", "role": "Расходники",
     "text": "Продаёт временные Aghanim's Scepter / Shard и два инструмента Augment Cleanser, снимающих Eldritch-проклятие с примочки."},
]

# ---------------------------------------------------------------- write
DATA = {
    "meta": {
        "build": BUILD,
        "patch": PATCH,
        "generated": __import__("datetime").date.today().isoformat(),
        "game": "Dota 2",
        "event": "Dark Carnival Act 2: Cosmic Chaos / The Midway of Madness",
        "counts": {
            "heroes": len(HEROES),
            "antiques": len(ANTIQUES),
            "souvenirs": len(SOUVENIRS),
            "abilityAugments": sum(len(v) for v in ABILITY_AUGS.values()),
            "souvenirAugments": sum(len(v) for v in souv_aug_by_base.values()),
            "blessings": len(bless_nodes),
            "achievements": len(ACHIEVEMENTS),
        },
        "note": "Данные извлечены из локальной установки Dota 2 (build " + BUILD + ") и GameTracking-Dota2. Русская локализация — из клиента; при отсутствии строки используется английская.",
    },
    "mode": MODE_INFO,
    "heroes": HEROES,
    "antiques": ANTIQUES,
    "souvenirs": SOUVENIRS,
    "abilityAugments": ABILITY_AUGS,
    "genericAugments": GENERIC_AUGS,
    "generalAugments": GENERAL_AUGMENTS,
    "blessings": BLESSINGS,
    "achievements": ACHIEVEMENTS,
    "npcs": NPCS,
    "icons": ICONS,
    "statLabels": STAT_LABELS,
}

with open(OUT, "w", encoding="utf-8") as f:
    json.dump(DATA, f, ensure_ascii=False, separators=(",", ":"))

print("WROTE", OUT, os.path.getsize(OUT))
print(json.dumps(DATA["meta"]["counts"], ensure_ascii=False, indent=2))


