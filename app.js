/* The Midway of Madness — local wiki */
(function () {
  "use strict";
  const D = window.DATA;
  const H = Object.fromEntries(D.heroes.map(h => [h.id, h]));
  const A = Object.fromEntries(D.antiques.map(a => [a.id, a]));
  const S = Object.fromEntries(D.souvenirs.map(s => [s.id, s]));
  const ACH = Object.fromEntries(D.achievements.map(a => [a.key, a]));
  const B = D.blessings;
  const BNODE = Object.fromEntries(B.nodes.map(n => [n.key, n]));
  const NOTES = window.SOUVENIR_NOTES || {};
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const num = n => Number(n || 0).toLocaleString("ru-RU");
  const cogsFmt = x => Number.isInteger(x) ? num(x) : x.toFixed(1).replace(".", ",");
  const slug = s => encodeURIComponent(s);
  const state = {
    view: "overview", id: null,
    heroSearch: "", heroAttr: "", heroStatus: "", heroRole: "",
    achFilter: "all", achSearch: "",
    antSearch: "", antHero: "", antCat: "",
    souvSearch: "", souvHero: "", souvTier: "",
    augHero: D.heroes[0] ? D.heroes[0].id : "", augSearch: "",
    blessSel: B.nodes.find(n => n.start) ? B.nodes.find(n => n.start).key : (B.nodes[0] && B.nodes[0].key),
    toolsTab: "collection", trackerCat: "souvenirs", trackerSearch: "",
    calc: { level: 0, cogs: 0, difficulty: 1, party: 1, stars: 45, firstClear: true },
    shop: { hero: D.heroes[0] ? D.heroes[0].id : "", round: 7, targetType: "item", target: "", souvenirTarget: "", rerolls: 5, locked: 0, free: 0, discount: 0, bosses: 0, shopView: "shop" },
    syn: { hero: D.heroes[0] ? D.heroes[0].id : "", mode: "relics", focus: "" }
  };

  const TRACK_KEY = "midway.collection.v1";
  const CALC_KEY = "midway.calc.v1";
  const EMPTY_TRACKER = () => ({ souvenirs: {}, antiques: {}, achievements: {}, heroes: {} });
  function loadJson(key, fallback) {
    try { const v = JSON.parse(localStorage.getItem(key)); return v && typeof v === "object" ? v : fallback; }
    catch (e) { return fallback; }
  }
  const TRACKER = Object.assign(EMPTY_TRACKER(), loadJson(TRACK_KEY, {}));
  for (const k of Object.keys(EMPTY_TRACKER())) TRACKER[k] = Object.assign({}, TRACKER[k]);
  state.calc = Object.assign({ level: 0, cogs: 0, difficulty: 1, party: 1, stars: 45, firstClear: true }, loadJson(CALC_KEY, {}));
  function saveTracker() { try { localStorage.setItem(TRACK_KEY, JSON.stringify(TRACKER)); } catch (e) {} }
  function saveCalc() { try { localStorage.setItem(CALC_KEY, JSON.stringify(state.calc)); } catch (e) {} }
  function trackTotal(cat) {
    return cat === "souvenirs" ? D.souvenirs.length : cat === "antiques" ? D.antiques.length : cat === "achievements" ? D.achievements.length : D.heroes.length;
  }
  function trackDone(cat) { return Object.keys(TRACKER[cat] || {}).length; }

  const ROLE_RU = {
    Carry: "Керри", Support: "Поддержка", Initiator: "Инициатор", Durable: "Танк",
    Disabler: "Контроль", Nuker: "Нюкер", Escape: "Побег", Pusher: "Пушер", Jungler: "Лесник"
  };
  const TIER_RU = { "main": "Основной пул", "flex": "Гибкий пул", "main+flex": "Встречается в обоих типах", "unused": "Не в пулах" };
  const ABILITY_LABELS = {
    AbilityCooldown: "КД способности", AbilityManaCost: "Стоимость маны", AbilityCastRange: "Дальность каста",
    AbilityCharges: "Заряды", AbilityChargeRestoreTime: "Восстановление заряда", additional_levels: "Доп. уровни",
    cooldown: "КД", mana_cost: "Мана", cast_range: "Дальность каста", radius: "Радиус", duration: "Длительность",
    damage: "Урон", damage_pct: "Урон, %", bonus_damage: "Бонусный урон", attack_speed: "Скорость атаки",
    move_speed: "Скорость передвижения", bonus_armor: "Броня", bonus_health: "Здоровье", bonus_mana: "Мана",
    lifesteal_pct: "Вампиризм, %", spell_amp: "Маг. усиление"
  };
  function plural(n, one, few, many) {
    const x = Math.abs(Number(n) || 0) % 100, y = x % 10;
    if (x > 10 && x < 20) return many;
    if (y > 1 && y < 5) return few;
    if (y === 1) return one;
    return many;
  }
  const CAT_RU = { "final": "Готовая реликвия", "additional": "Дополнительная", "intermediate": "Промежуточная", "achievement-part": "Часть достижения" };

  function icon(src, cls) {
    if (!src) return `<span class="ico ${cls || ""}" aria-hidden="true"></span>`;
    return `<img class="ico ${cls || ""}" src="${esc(src)}" alt="" loading="lazy" onerror="this.style.visibility='hidden'">`;
  }
  function portrait(h, cls) {
    return `<img class="portrait ${cls || ""}" src="${esc(h.portrait)}" alt="${esc(h.name)}" loading="lazy" onerror="this.style.visibility='hidden'">`;
  }
  function heroName(id) { return H[id] ? H[id].name : id; }
  function sName(s) { return s && (s.nameRu || s.name) || ""; }
  function sDesc(s) { return s && (s.descRu || s.desc) || ""; }
  const statLabel = k => (D.statLabels && D.statLabels[k]) || ABILITY_LABELS[k] || k;
  function autoCons(s) {
    const out = [];
    Object.entries(s.values || {}).forEach(([k, v]) => {
      if (k === "attack_speed_reduction") { out.push(`−${esc(v)}% скорости атаки за каждый стак.`); return; }
      const nums = String(v).match(/-?\d+(?:[.,]\d+)?/g);
      if (nums && nums.some(x => parseFloat(String(x).replace(",", ".")) < 0)) out.push(`${esc(statLabel(k))}: ${esc(v)}.`);
    });
    return out;
  }
  function souvNote(s) {
    const n = NOTES[s.id] || {};
    const pros = (n.pros || []).slice();
    const cons = (n.cons || []).slice();
    if (!cons.length) autoCons(s).forEach(x => cons.push(x));
    return { pros, cons, verdict: n.verdict || "", curated: !!(n.pros || n.cons || n.verdict) };
  }
  function notesBlock(s) {
    const n = souvNote(s);
    if (!n.pros.length && !n.cons.length) return "";
    const list = arr => arr.length ? `<ul class="plusminus">${arr.map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : '<div class="small dim">Нет заметных минусов.</div>';
    return `${sectionHead("Плюсы и минусы", n.curated ? "редакционные заметки, не из vdata" : "выведено из отрицательных значений")}
      <div class="grid g2">
        <div class="card pm-card pros"><h3>Плюсы</h3>${list(n.pros)}</div>
        <div class="card pm-card cons"><h3>Минусы</h3>${list(n.cons)}</div>
      </div>
      ${n.verdict ? `<div class="note" style="margin-top:12px"><b>Как играть:</b> ${esc(n.verdict)}</div>` : ""}
      <div class="small dim" style="margin-top:8px">Это субъективные заметки по описаниям и механике, а не поля из игровых файлов. Они не влияют на расчёты трекера и калькулятора.</div>`;
  }
  function heroChip(id) {
    const h = H[id];
    if (!h) return "";
    return `<a class="badge" href="#/hero/${slug(id)}">${esc(h.name)}</a>`;
  }
  function roleBadges(h) {
    return h.roles.map(r => `<span class="tag">${esc(ROLE_RU[r] || r)}</span>`).join(" ");
  }
  function attrBadge(h) {
    const cls = h.attr === "str" ? "red" : h.attr === "agi" ? "green" : h.attr === "int" ? "blue" : "purple";
    return `<span class="badge ${cls}">${esc(h.attrRu)}</span>`;
  }
  function heroStatusBadge(h) {
    if (h.start) return '<span class="badge green">Старт</span>';
    if (!h.unlockCost) return '<span class="badge green">Бесплатно</span>';
    return `<span class="badge ${h.chapter2 ? "purple" : "gold"}">${h.chapter2 ? "Глава 2 · " : ""}${num(h.unlockCost)} Cogs</span>`;
  }
  function descHtml(desc) {
    if (!desc) return `<span class="desc-empty">Описание в файлах отсутствует.</span>`;
    return `<div class="desc">${desc}</div>`;
  }
  function truncate(s, n) {
    s = String(s || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    return s.length > n ? s.slice(0, n - 1).trim() + "…" : s;
  }

  /* ---------------------------------------------------------------- navigation */
  const NAV = [
    ["overview", "🎪", "Обзор"],
    ["achievements", "🏆", "Достижения", D.achievements.length],
    ["heroes", "🦸", "Герои", D.heroes.length],
    ["antiques", "⚔️", "Реликвии", D.antiques.length],
    ["souvenirs", "🎁", "Сувениры", D.souvenirs.length],
    ["augments", "✨", "Аугменты", D.meta.counts.abilityAugments],
    ["blessings", "🌀", "Благословения", B.nodes.length],
    ["rounds", "🎟️", "Забег"],
    ["npcs", "🤡", "NPC и мини-игры"],
    ["tools", "🧰", "Инструменты"],
    ["about", "📜", "О данных"]
  ];
  function renderNav() {
    $("#nav").innerHTML = NAV.map(([id, ico, label, count]) => {
      const active = state.view === id || (state.view === "hero" && id === "heroes") ||
        (state.view === "antique" && id === "antiques") || (state.view === "souvenir" && id === "souvenirs");
      return `<a href="#/${id}" class="${active ? "active" : ""}"><span class="ico">${ico}</span><span>${label}</span>${count != null ? `<span class="count">${count}</span>` : ""}</a>`;
    }).join("");
  }

  /* ---------------------------------------------------------------- search */
  let SEARCH = [];
  function buildSearch() {
    const out = [];
    D.heroes.forEach(h => out.push({ type: "Герой", title: h.name, sub: `${h.attrRu} · ${h.roles.map(r => ROLE_RU[r] || r).join(", ")}`, url: `#/hero/${slug(h.id)}`, text: `${h.name} ${h.attrRu} ${h.roles.join(" ")}` }));
    D.antiques.forEach(a => out.push({ type: "Реликвия", title: a.name, sub: `${CAT_RU[a.category] || a.category} · ${num(a.totalCost)} золота`, url: `#/antique/${slug(a.id)}`, text: `${a.name} ${a.id} ${a.desc}` }));
    D.souvenirs.forEach(s => { const n = souvNote(s); out.push({ type: "Сувенир", title: sName(s), sub: TIER_RU[s.tier] || s.tier, url: `#/souvenir/${slug(s.id)}`, text: `${s.name} ${s.nameRu || ""} ${s.id} ${s.desc} ${s.descRu || ""} ${s.main.join(" ")} ${s.flex.join(" ")} ${n.pros.join(" ")} ${n.cons.join(" ")} ${n.verdict}` }); });
    D.achievements.forEach(a => out.push({ type: "Достижение", title: a.name, sub: a.condition, url: `#/achievements`, text: `${a.name} ${a.condition} ${a.reward}` }));
    B.nodes.forEach(n => out.push({ type: "Благословение", title: n.name, sub: `${n.category} · ${n.cost} очк. · ${n.desc}`, url: `#/blessings`, text: `${n.name} ${n.desc} ${n.category}` }));
    D.npcs.forEach(n => out.push({ type: "NPC", title: n.name, sub: n.role, url: `#/npcs`, text: `${n.name} ${n.role} ${n.text}` }));
    out.push({ type: "Механика", title: "Бонусная курица из ящика", sub: `Шанс 1 из ${D.mode.crateChickenChanceInN} (${(100 / D.mode.crateChickenChanceInN).toFixed(1)}%), 500–4 000 золота`, url: "#/rounds", text: "курица ящик crate chicken bonus chicken шанс 1 125 0.8 золото 500 4000 ящики" });
    out.push({ type: "Механика", title: "Опциональные объективы", sub: "Защита, сопровождение, спасение, доставка, аванпосты, кнопки", url: "#/rounds", text: "объектив опциональный защита сопровождение спасение доставка аванпост кнопки кристаллы capture escort rescue retrieval channel press objective" });
    out.push({ type: "Механика", title: "Выбор сувениров", sub: "3 карты: герой-эксклюзив, общий main, гибкий пул", url: "#/souvenirs", text: "сувенир выбор драфт 3 карты основной гибкий пул exclusive shared main flex Crumpy дверной приз" });
    D.heroes.forEach(h => (h.augments || []).forEach(a => out.push({ type: "Аугмент", title: `${a.abilityName} · ${h.name}`, sub: a.stats.map(x => `${x.label}: ${x.value}`).join(" · "), url: `#/augments`, text: `${h.name} ${a.abilityName} ${a.stats.map(x => x.label + " " + x.value).join(" ")}` })));
    D.generalAugments.socket.forEach(a => out.push({ type: "Общий аугмент", title: a.name, sub: Object.entries(a.values).map(([k, v]) => `${k}: ${v}`).join(" · "), url: "#/augments", text: `${a.name} ${a.desc} ${Object.entries(a.values).map(([k, v]) => k + " " + v).join(" ")}` }));
    D.generalAugments.eventNpc.forEach(a => out.push({ type: "Трейд-офф NPC", title: `${a.name} · ${a.npc}`, sub: a.desc.replace(/<[^>]+>/g, " "), url: "#/augments", text: `${a.name} ${a.npc} ${a.desc.replace(/<[^>]+>/g, " ")}` }));
    D.generalAugments.eldritch.forEach(a => out.push({ type: "Eldritch", title: a.name, sub: Object.entries(a.stats).map(([k, v]) => `${k}: ${v}`).join(" · "), url: "#/augments", text: `${a.name} eldritch ${Object.entries(a.stats).map(([k, v]) => k + " " + v).join(" ")}` }));
    D.generalAugments.tools.forEach(a => out.push({ type: "Инструмент", title: a.name, sub: a.desc.replace(/<[^>]+>/g, " "), url: "#/augments", text: `${a.name} ${a.desc.replace(/<[^>]+>/g, " ")}` }));
    SEARCH = out;
  }
  function doSearch(q) {
    q = q.trim().toLowerCase();
    const box = $("#search-results");
    if (q.length < 2) { box.classList.remove("show"); box.innerHTML = ""; return; }
    const res = SEARCH.filter(x => x.text.toLowerCase().includes(q)).slice(0, 24);
    if (!res.length) {
      box.innerHTML = `<div class="sr-item"><div><div class="t">Ничего не найдено</div><div class="s">Попробуйте другое слово</div></div></div>`;
    } else {
      box.innerHTML = res.map(x => `<div class="sr-item" data-url="${esc(x.url)}"><div class="sr-ico"></div><div><div class="t">${esc(x.title)}</div><div class="s">${esc(x.type)} · ${esc(truncate(x.sub, 110))}</div></div></div>`).join("");
    }
    box.classList.add("show");
  }

  /* ---------------------------------------------------------------- common blocks */
  function sectionHead(title, sub, extra) {
    return `<div class="section-head"><div><h2>${title}</h2>${sub ? `<div class="sub">${sub}</div>` : ""}</div>${extra || ""}</div>`;
  }
  function itemRow(it, href, sub) {
    return `<a class="list-row" href="${href}">${icon(it.icon, "sm")}<div class="grow"><div class="nm">${esc(sName(it))}</div>${sub ? `<div class="ds">${esc(sub)}</div>` : ""}</div></a>`;
  }
  function valueTable(values) {
    const keys = Object.keys(values || {}).filter(k => !/^0(\.0+)?$/.test(String(values[k]).trim()));
    if (!keys.length) return "";
    const label = k => (D.statLabels && D.statLabels[k]) || k.replace(/_/g, " ").replace(/^./, c => c.toUpperCase());
    return `<div class="table-wrap"><table><thead><tr><th>Параметр</th><th>Значение</th></tr></thead><tbody>${keys.map(k => `<tr><td>${esc(label(k))}</td><td class="gold">${esc(values[k])}</td></tr>`).join("")}</tbody></table></div>`;
  }
  function statsChips(stats) {
    return stats.map(s => `<span class="aug-stat"><b>${esc(s.value)}</b><span>${esc(s.label)}</span></span>`).join("");
  }
  function cdValue(item) {
    const cd = parseFloat(item.cooldown);
    return isFinite(cd) && cd > 0 ? cd : null;
  }
  function cdLabel(item) {
    const cd = cdValue(item);
    if (cd == null) return "";
    return `${item.passive ? "Внутр. КД" : "КД"}: ${Number.isInteger(cd) ? cd : cd.toFixed(1).replace(".", ",")} с`;
  }
  function paramBadges(item) {
    const out = [];
    if (item.behavior) out.push(`<span class="badge ${item.passive ? "" : "gold"}">${item.passive ? "Пассивный" : "Активный"}</span>`);
    const cd = cdLabel(item);
    if (cd) out.push(`<span class="badge red">${esc(cd)}</span>`);
    const mana = parseFloat(item.manaCost);
    if (isFinite(mana) && mana > 0) out.push(`<span class="badge">Мана: ${num(mana)}</span>`);
    const range = parseFloat(item.castRange);
    if (isFinite(range) && range > 0) out.push(`<span class="badge">Дальность: ${num(range)}</span>`);
    if (item.sharedCooldown) out.push(`<span class="badge purple">Общий КД: ${esc(item.sharedCooldown)}</span>`);
    return out.join("");
  }

  /* ---------------------------------------------------------------- overview */
  function viewOverview() {
    const m = D.mode;
    const ach = k => ACH[k];
    const rewardCards = [
      { k: "beat_ascension_3_all_heroes", title: "Cosmic Chaos Baby Roshan", note: "Арлекин+ каждым героем" },
      { k: "beat_ascension_0", title: "Cogliacci Bundle", note: "Победа на «Клоуне»" },
      { k: "upgrade_points_80", title: "Dark Carnival Ward", note: "80 очков улучшений" },
      { k: "all_achievements", title: "Completionist Trophy", note: "Все достижения" }
    ];
    return `
      <div class="banner">
        <div class="kicker">Dark Carnival · Act 2: Cosmic Chaos</div>
        <h1>The Midway of Madness</h1>
        <p>Кооперативный рогалик для 4 игроков: 15 раундов, три акта, шесть сложностей и финальный босс Кольяччи. Собирайте сувениры, копите шестерёнки, открывайте героев и превращайте обычные предметы в реликвии.</p>
        <div class="badges">
          <span class="badge gold">Патч ${esc(D.meta.patch)}</span>
          <span class="badge">Build ${esc(D.meta.build)}</span>
          <span class="badge purple">${D.heroes.length} героев</span>
          <span class="badge green">${D.souvenirs.filter(s => s.tier !== "unused").length} сувениров</span>
          <span class="badge red">${D.antiques.length} ${plural(D.antiques.length, "реликвия", "реликвии", "реликвий")}</span>
          <span class="badge">${D.achievements.length} достижений</span>
        </div>
      </div>

      <div class="grid g4">
        <div class="stat"><b>${m.players}</b><span>игрока в отряде</span></div>
        <div class="stat"><b>15</b><span>раундов за забег</span></div>
        <div class="stat"><b>${m.difficulties.length}</b><span>сложностей</span></div>
        <div class="stat"><b>${D.heroes.filter(h => h.start).length}</b><span>стартовых героев</span></div>
      </div>

      ${sectionHead("Как устроен забег", "Кратко о режиме")}
      <div class="grid g4">
        <div class="card"><h3>3 акта по 4 комнаты</h3><p class="muted">Три stage-блока: 3 обычные комнаты + финал. Между ними — сайдшоу (гонка на уницикле, канат, шар) и финальный босс Кольяччи. После победы доступен Encore.</p></div>
        <div class="card"><h3>Звёзды и экономика</h3><p class="muted">Звёзды дают золото, опыт и билеты. Порог очков: ${m.starThresholds.join(" / ")}. За каждого погибшего без возрождения теряется ${m.startingHealthLossPerDeath}% здоровья (максимум ${m.maxHealthLossFromDeaths}%).</p></div>
        <div class="card"><h3>Магазин и реролл</h3><p class="muted">${m.shopSlots} предмета в витрине, ${m.souvenirTimer} секунд на выбор сувенира. Реролл: ${m.rerollStart} золота, затем +${m.rerollStep} и квадратичный рост. Скидка на товары: ${m.discountPct}%.</p></div>
        <div class="card"><h3>Ящики и курица</h3><p class="muted">Шанс <b class="gold">1 из ${m.crateChickenChanceInN}</b> (${(100 / m.crateChickenChanceInN).toFixed(1)}%) выпустить бонусную курицу. Живёт ${m.crateChickenDuration} с, даёт от 500 до 4 000 золота в зависимости от раунда.</p><a class="badge gold" href="#/rounds">Подробнее</a></div>
      </div>

      ${sectionHead("Четыре слоя прогресса", "Что именно выпадает и улучшается")}
      <div class="grid g2">
        <div class="card"><h3>🎁 Сувениры</h3><p class="muted">Пассивные реликвии забега. У каждого героя свой основной пул (16 штук) и гибкий пул (15–19). Сувениры не занимают слот предмета, их можно носить без лимита. Всего в пулах ${D.souvenirs.filter(s => s.tier !== "unused").length} штук.</p><a class="badge gold" href="#/souvenirs">Открыть базу сувениров</a></div>
        <div class="card"><h3>✨ Аугменты</h3><p class="muted">Свитки зачарования меняют способности, предметы и сувениры. ${D.meta.counts.abilityAugments} аугментов способностей, ${D.meta.counts.souvenirAugments} аугментов сувениров. У большинства 4 уровня силы.</p><a class="badge gold" href="#/augments">Смотреть аугменты</a></div>
        <div class="card"><h3>⚔️ Реликвии (антиквариаты)</h3><p class="muted">Большинство собираются из обычных предметов + рецепт; часть новых продаётся готовой. ${D.antiques.length} записей: ${D.antiques.filter(a => a.achievement).length} входят в достижение «Соберите 22 разные реликвии». У каждого героя свой пул.</p><a class="badge gold" href="#/antiques">Рецепты реликвий</a></div>
        <div class="card"><h3>🌀 Благословения</h3><p class="muted">Мета-древо за шестерёнки (Cogs). ${B.nodes.length} узлов в ${B.categories.length} ветках: магазин, ресурсы, мощь, скидки, везение, выживание, атака, заклинания. Уровень пропуска: ${B.levelCost.base} + ${B.levelCost.perLevel} за уровень, бонус от пати +${B.levelCost.partyBonusPct}% за игрока.</p><a class="badge gold" href="#/blessings">Карта благословений</a></div>
      </div>

      ${sectionHead("Главные награды", "Точные условия из клиента")}
      <div class="grid g4">
        ${rewardCards.map(r => { const a = ach(r.k); return a ? `<a class="card hover" href="#/achievements"><div class="badge gold">${esc(r.note)}</div><h4 style="margin-top:10px">${esc(r.title)}</h4><div class="small muted">${esc(a.name)}</div></a>` : ""; }).join("")}
      </div>

      ${sectionHead("Статус героев", `${D.heroes.filter(h => h.start).length} стартовых + ${D.heroes.filter(h => !h.start && h.unlockCost).length} за Cogs + ${D.heroes.filter(h => !h.start && !h.unlockCost).length} бесплатно`)}
      <div class="grid g5">
        ${D.heroes.map(h => `<a class="card hover hero-card" href="#/hero/${slug(h.id)}">${portrait(h)}<div class="meta"><div class="name">${esc(h.name)}</div><div class="roles">${esc(h.roles.map(r => ROLE_RU[r] || r).join(" · "))}</div><div class="pill-row" style="margin-top:5px">${heroStatusBadge(h)}</div></div></a>`).join("")}
      </div>

      ${sectionHead("Сложности", "Следующая открывается после победы на текущей")}
      <div class="grid g3">
        ${D.mode.difficulties.map(d => `<div class="card"><div class="split"><h3>${esc(d.name)}</h3><span class="badge ${d.level >= 5 ? "red" : "gold"}">Уровень ${d.level}</span></div><div class="small muted">${d.modifier}</div><div class="pill-row" style="margin-top:8px"><span class="tag">+${d.damageBonusPct}% урона врагам</span><span class="tag">+${d.healthBonusPct}% здоровья</span></div></div>`).join("")}
      </div>

      <div class="note" style="margin-top:22px"><b>Важно:</b> 9 героев и часть наград уровня 4+ помечены как контент Act 2 Chapter 2 («The Summoning»). В клиенте они уже описаны, но могут быть недоступны до открытия главы. Все условия и награды ниже — из build ${esc(D.meta.build)}.</div>
    `;
  }

  /* ---------------------------------------------------------------- achievements */
  function viewAchievements() {
    let list = D.achievements.filter(a => {
      if (state.achFilter === "chapter" && !a.chapter2) return false;
      if (state.achFilter === "reward" && /не указана/.test(a.reward)) return false;
      if (state.achSearch && !(`${a.name} ${a.condition} ${a.reward}`.toLowerCase().includes(state.achSearch.toLowerCase()))) return false;
      return true;
    });
    return `
      <h1>Достижения</h1>
      <p class="muted">Все ${D.achievements.length} достижений режима. Награды сопоставлены по <span class="mono">reward event actions</span> из <span class="mono">dark_carnival.eventdef</span>; это точнее, чем таблицы в СМИ, где часть строк ещё была TBA.</p>
      <div class="controls">
        <div class="chips">
          <span class="chip ${state.achFilter === "all" ? "active" : ""}" data-achfilter="all">Все</span>
          <span class="chip ${state.achFilter === "reward" ? "active" : ""}" data-achfilter="reward">С наградой</span>
          <span class="chip ${state.achFilter === "chapter" ? "active" : ""}" data-achfilter="chapter">Act 2 Chapter 2</span>
        </div>
        <input type="text" id="ach-search" placeholder="Поиск по достижениям…" value="${esc(state.achSearch)}">
      </div>
      <div class="grid g2">
        ${list.map(a => `<div class="card">
          <div class="split"><span class="badge dim">#${a.id}</span>${a.chapter2 ? '<span class="badge purple">Act 2 Chapter 2</span>' : ""}</div>
          <h3 style="margin-top:9px">${esc(a.name)}</h3>
          <div class="small" style="color:#d8cde4">${esc(a.condition)}</div>
          <div class="panel" style="margin-top:12px"><div class="small muted">Награда</div><div class="gold" style="font-weight:600">${esc(a.reward)}</div></div>
        </div>`).join("") || `<div class="empty">Ничего не найдено.</div>`}
      </div>
    `;
  }

  /* ---------------------------------------------------------------- heroes */
  function viewHeroes() {
    const attrs = [["", "Все атрибуты"], ["str", "Сила"], ["agi", "Ловкость"], ["int", "Интеллект"], ["all", "Универсал"]];
    const roles = Array.from(new Set(D.heroes.flatMap(h => h.roles))).sort();
    let list = D.heroes.filter(h => {
      if (state.heroAttr && h.attr !== state.heroAttr) return false;
      if (state.heroStatus === "start" && !h.start) return false;
      if (state.heroStatus === "unlock" && h.start) return false;
      if (state.heroStatus === "chapter" && !h.chapter2) return false;
      if (state.heroRole && !h.roles.includes(state.heroRole)) return false;
      if (state.heroSearch && !(`${h.name} ${h.roles.join(" ")} ${h.attrRu}`.toLowerCase().includes(state.heroSearch.toLowerCase()))) return false;
      return true;
    });
    return `
      <h1>Герои</h1>
      <p class="muted">${D.heroes.length} героев. ${D.heroes.filter(h => h.start).length} открыты сразу, ${D.heroes.filter(h => !h.start && h.unlockCost).length} — за шестерёнки, ${D.heroes.filter(h => !h.start && !h.unlockCost).length} бесплатно. У каждого свой пул предметов, реликвий и сувениров; ниже — фильтры по роли, атрибуту и статусу.</p>
      <div class="controls">
        <input type="text" id="hero-search" placeholder="Поиск героя…" value="${esc(state.heroSearch)}">
        <select id="hero-attr"><option value="">Все атрибуты</option>${attrs.filter(x => x[0]).map(([v, l]) => `<option value="${v}" ${state.heroAttr === v ? "selected" : ""}>${l}</option>`).join("")}</select>
        <select id="hero-status"><option value="">Все статусы</option><option value="start" ${state.heroStatus === "start" ? "selected" : ""}>Стартовые</option><option value="unlock" ${state.heroStatus === "unlock" ? "selected" : ""}>За шестерёнки</option><option value="chapter" ${state.heroStatus === "chapter" ? "selected" : ""}>Глава 2</option></select>
        <select id="hero-role"><option value="">Все роли</option>${roles.map(r => `<option value="${esc(r)}" ${state.heroRole === r ? "selected" : ""}>${esc(ROLE_RU[r] || r)}</option>`).join("")}</select>
      </div>
      <div class="grid g4">
        ${list.map(h => `<a class="card hover hero-card" href="#/hero/${slug(h.id)}">${portrait(h)}<div class="meta"><div class="name">${esc(h.name)}</div><div class="roles">${esc(h.roles.map(r => ROLE_RU[r] || r).join(" · "))}</div><div class="pill-row" style="margin-top:5px">${attrBadge(h)}${heroStatusBadge(h)}</div></div></a>`).join("") || `<div class="empty">Ничего не найдено.</div>`}
      </div>
    `;
  }

  function viewHero(id) {
    const h = H[id];
    if (!h) return `<div class="empty">Герой не найден.</div>`;
    const antiques = h.antiqueIds.map(x => A[x]).filter(Boolean);
    const mainAll = h.main.map(x => S[x]).filter(Boolean);
    const exclusive = mainAll.filter(s => s.exclusive);
    const sharedMain = mainAll.filter(s => !s.exclusive);
    const flex = h.flex.map(x => S[x]).filter(Boolean);
    const groups = {};
    (h.augments || []).forEach(a => { (groups[a.abilityId] = groups[a.abilityId] || { name: a.abilityName, list: [] }).list.push(a); });
    return `
      <div class="breadcrumb"><a href="#/heroes">Герои</a> / ${esc(h.name)}</div>
      <div class="hero-head card" style="padding:22px">
        ${portrait(h, "lg")}
        <div class="info">
          <div class="pill-row">${attrBadge(h)}<span class="badge">${h.melee ? "Ближний бой" : "Дальний бой"}</span><span class="badge">${h.complexity === 1 ? "Простой" : h.complexity === 2 ? "Средний" : "Сложный"}</span>${heroStatusBadge(h)}</div>
          <h1>${esc(h.name)}</h1>
          <div class="muted">${esc(h.roles.map(r => ROLE_RU[r] || r).join(" · "))}</div>
        </div>
      </div>
      <div class="grid g5" style="margin-top:14px">
        <div class="stat"><b>${h.items.length}</b><span>предметов в пуле</span></div>
        <div class="stat"><b>${h.antiqueIds.length}</b><span>реликвий</span></div>
        <div class="stat"><b>${exclusive.length}</b><span>герой-эксклюзивных</span></div>
        <div class="stat"><b>${sharedMain.length}</b><span>общих основных</span></div>
        <div class="stat"><b>${flex.length}</b><span>гибких сувениров</span></div>
      </div>

      ${h.changes && h.changes.length ? `${sectionHead("Изменения в режиме", "Способности, заменённые на event-версии")}
        <div class="grid g2">${h.changes.map(c => `<div class="card"><div class="split"><span class="badge dim">Слот ${c.slot}</span><span class="tag">${esc(c.oldName || "—")}</span></div><h4 style="margin-top:8px">${esc(c.newName)}</h4><div class="small muted mono">${esc(c.new)}</div></div>`).join("")}</div>` : ""}

      ${sectionHead("Предметы в магазине", `${h.items.length} предметов, доступных этому герою`)}
      <div class="grid g4">
        ${h.items.map(it => `<div class="card"><div class="row">${icon(it.icon)}<div style="min-width:0"><div style="font-weight:600">${esc(it.name)}</div><div class="small muted">${it.cost ? num(it.cost) + " золота" : "—"}</div></div></div></div>`).join("")}
      </div>

      ${sectionHead("Реликвии", `${antiques.length} рецептов в пуле героя`)}
      <div class="grid g3">
        ${antiques.map(a => antiqueCard(a)).join("")}
      </div>

      ${sectionHead("Сувениры", `Эксклюзив — ${exclusive.length}, общий main — ${sharedMain.length}, гибкий — ${flex.length}`)}
      <div class="grid g3">
        <div class="card">
          <h3 style="color:var(--gold2)">Герой-эксклюзив</h3>
          <div class="small muted" style="margin-bottom:10px">Есть только у ${esc(h.name)}. Обычно меняют его способности.</div>
          <div class="list">${exclusive.map(s => itemRow(s, `#/souvenir/${slug(s.id)}`, truncate(sDesc(s), 95))).join("")}</div>
        </div>
        <div class="card">
          <h3>Общий основной пул</h3>
          <div class="small muted" style="margin-bottom:10px">Shared main: основной пул героя, но встречаются и у других.</div>
          <div class="list">${sharedMain.map(s => itemRow(s, `#/souvenir/${slug(s.id)}`, truncate(sDesc(s), 95))).join("")}</div>
        </div>
        <div class="card">
          <h3>Гибкий пул</h3>
          <div class="small muted" style="margin-bottom:10px">Flex: экономика, выживание, мобильность и универсальные эффекты.</div>
          <div class="list">${flex.map(s => itemRow(s, `#/souvenir/${slug(s.id)}`, truncate(sDesc(s), 95))).join("")}</div>
        </div>
      </div>

      ${sectionHead("Аугменты способностей", `${h.augments.length} улучшений, которые могут выпасть этому герою`)}
      ${Object.keys(groups).length ? Object.values(groups).map(g => `<div class="card" style="margin-bottom:10px"><h4>${esc(g.name)}</h4>${g.list.map(a => `<div class="aug-row"><div class="an">${esc(a.stats.map(s => s.label).join(" · "))}</div><div class="av">${statsChips(a.stats)}</div></div>`).join("")}</div>`).join("") : `<div class="empty">Для этого героя нет отдельных аугментов способностей.</div>`}
    `;
  }

  /* ---------------------------------------------------------------- antiques */
  function antiqueCard(a) {
    return `<a class="card hover" href="#/antique/${slug(a.id)}">
      <div class="row">${icon(a.icon)}<div style="min-width:0"><div style="font-weight:700">${esc(a.name)}</div><div class="small muted">${CAT_RU[a.category] || a.category}</div></div></div>
      <div class="desc" style="margin-top:8px;font-size:12px;max-height:58px;overflow:hidden">${truncate(a.desc, 120)}</div>
      <div class="pill-row" style="margin-top:9px"><span class="badge gold">${num(a.totalCost)} золота</span>${cdValue(a) != null ? `<span class="badge red">${esc(cdLabel(a))}</span>` : ""}${a.achievementSingle ? '<span class="badge green">Для достижения</span>' : a.achievement ? '<span class="badge purple">Только «все реликвии»</span>' : ""}<span class="badge">${a.heroes.length} гер.</span></div>
    </a>`;
  }
  function viewAntiques() {
    let list = D.antiques.filter(a => {
      if (state.antHero && !a.heroes.includes(state.antHero)) return false;
      if (state.antCat && a.category !== state.antCat) return false;
      if (state.antSearch && !(`${a.name} ${a.desc}`.toLowerCase().includes(state.antSearch.toLowerCase()))) return false;
      return true;
    });
    return `
      <h1>Реликвии</h1>
      <p class="muted">В режиме реликвии называются <b>antiques</b>. Большинство собираются из компонентов и рецепта; четыре новых (Apex, Arcanist's Armor, Vermillion Robe, Vindicator's Axe) можно купить готовыми. ${D.antiques.filter(a => a.achievement).length} из ${D.antiques.length} входят в достижение «Соберите 22 разные реликвии»; Grove Bow и Imp Claw — дополнительные и не входят.</p>
      <div class="note"><b>Важно:</b> часть реликвий — промежуточные (Keen Optic, Fairy's Trinket, Quickening Charm, Pelt of the Old Wolf, Broom Handle, Vampire Fangs, Enchanted Quiver). Они собираются в финальные и не считаются для достижения.</div>
      <div class="controls">
        <input type="text" id="ant-search" placeholder="Поиск реликвии…" value="${esc(state.antSearch)}">
        <select id="ant-hero"><option value="">Все герои</option>${D.heroes.map(h => `<option value="${h.id}" ${state.antHero === h.id ? "selected" : ""}>${esc(h.name)}</option>`).join("")}</select>
        <select id="ant-cat"><option value="">Все категории</option><option value="final" ${state.antCat === "final" ? "selected" : ""}>Готовые</option><option value="additional" ${state.antCat === "additional" ? "selected" : ""}>Дополнительные</option><option value="intermediate" ${state.antCat === "intermediate" ? "selected" : ""}>Промежуточные</option><option value="achievement-part" ${state.antCat === "achievement-part" ? "selected" : ""}>Часть достижения</option></select>
      </div>
      <div class="grid g3">${list.map(antiqueCard).join("") || `<div class="empty">Ничего не найдено.</div>`}</div>
      ${sectionHead("Сводная таблица рецептов", "Быстрый справочник: что во что собирается")}
        <div class="table-wrap"><table><thead><tr><th>Реликвия</th><th>Компоненты</th><th>Рецепт</th><th>Итого</th><th>КД</th><th>Герои</th><th>Достижение</th></tr></thead><tbody>
        ${list.map(a => `<tr><td><a href="#/antique/${slug(a.id)}" class="recipe-name">${icon(a.icon, "sm")}<b>${esc(a.name)}</b></a></td><td class="small">${a.alternatives.map(alt => alt.map(c => `<span class="comp-inline">${icon(D.icons[c.id] ? "assets/items/" + D.icons[c.id] : null, "xs")}<span>${esc(c.name)}</span></span>`).join('<span class="plus">+</span>')).join("<br><span class='dim'>или</span> ") || '<span class="dim">—</span>'}</td><td>${a.recipeCost ? num(a.recipeCost) : "—"}</td><td class="gold">${num(a.totalCost)}</td><td>${cdValue(a) != null ? esc(cdLabel(a)) : '<span class="dim">—</span>'}</td><td>${a.heroes.length}</td><td>${a.achievement ? '<span class="badge green">да</span>' : '<span class="dim">нет</span>'}</td></tr>`).join("")}
      </tbody></table></div>
    `;
  }
  function recipeTree(a) {
    if (!a.alternatives || !a.alternatives.length) return `<div class="muted small">Продаётся готовой, без рецепта.</div>`;
    return a.alternatives.map((alt, i) => `<div class="recipe-alt"><div class="alt-title">Вариант ${i + 1}</div><div class="comp-row">${alt.map(c => `<a class="comp" href="${c.antique ? `#/antique/${slug(c.id)}` : "#"}">${icon((A[c.id] && A[c.id].icon) || (D.icons[c.id] ? "assets/items/" + D.icons[c.id] : null), "sm")}<div><div class="nm">${esc(c.name)}</div><div class="pr">${c.cost ? num(c.cost) + " зол." : "цена неизвестна"}${c.antique ? " · реликвия" : ""}</div></div></a>`).join("")}</div></div>`).join("");
  }
  function viewAntique(id) {
    const a = A[id];
    if (!a) return `<div class="empty">Реликвия не найдена.</div>`;
    const builds = a.buildsInto.map(x => A[x]).filter(Boolean);
    return `
      <div class="breadcrumb"><a href="#/antiques">Реликвии</a> / ${esc(a.name)}</div>
      <div class="hero-head card" style="padding:22px">
        ${icon(a.icon, "xl")}
        <div class="info">
          <div class="pill-row"><span class="badge ${a.achievement ? "green" : "gold"}">${CAT_RU[a.category] || a.category}</span>${a.achievement ? '<span class="badge green">Входит в 26 для «Соберите 22»</span>' : '<span class="badge dim">Не входит в достижение</span>'}<span class="badge">${a.heroes.length} героев</span></div>
          <h1>${esc(a.name)}</h1>
          <div class="small muted mono">${esc(a.id)}</div>
          <div class="pill-row" style="margin-top:10px">${paramBadges(a)}</div>
        </div>
      </div>
      <div class="grid g3" style="margin-top:14px">
        <div class="stat"><b>${num(a.totalCost)}</b><span>полная стоимость, золото</span></div>
        <div class="stat"><b>${num(a.recipeCost)}</b><span>стоимость рецепта</span></div>
        <div class="stat"><b>${a.heroes.length}</b><span>героев в пуле</span></div>
      </div>
      <div class="grid g2" style="margin-top:16px">
        <div class="card">${sectionHead("Описание", "из игровых файлов")}${descHtml(a.desc)}${Object.keys(a.values).length ? `<div style="margin-top:12px">${valueTable(a.values)}</div>` : ""}${a.maxLevel > 1 ? `<div class="note" style="margin-top:10px">Значения указаны по уровням предмета <b>1–${a.maxLevel}</b>.</div>` : ""}</div>
        <div class="card">${sectionHead("Рецепт", a.recipe ? `Рецепт: ${esc(a.recipe.name)} · ${num(a.recipeCost)} золота` : "Без рецепта")}${recipeTree(a)}<div class="note" style="margin-top:12px">${a.recipe ? "Полная стоимость = рецепт + самый дешёвый вариант компонентов. Цены компонентов — из <span class=\"mono\">items.txt</span>; для промежуточных реликвий берётся их итоговая цена." : "Эта реликвия продаётся готовой — рецепт и компоненты не нужны."}</div></div>
      </div>
      ${builds.length ? sectionHead("Входит в", "Финальные реликвии, где используется этот предмет") + `<div class="grid g4">${builds.map(antiqueCard).join("")}</div>` : ""}
      ${sectionHead("Кто может собрать", "Пул героя из item_pool.vdata")}
      <div class="sr-hero">${a.heroes.map(heroChip).join("") || '<span class="muted">Ни у одного героя в текущих пулах.</span>'}</div>
      ${a.category === "additional" && !a.achievement ? `<div class="note red" style="margin-top:18px">Эта реликвия не входит в достижение «Соберите 22 разные реликвии».</div>` : ""}
      ${a.achievement ? `<div class="note purple" style="margin-top:18px"><b>Достижение:</b> входит в список 26 реликвий, из которых нужно собрать любые 22.</div>` : ""}
    `;
  }

  /* ---------------------------------------------------------------- souvenirs */
  function souvenirCard(s) {
    const note = souvNote(s);
    return `<a class="card hover tier-${s.tier.replace("+", "-")}" href="#/souvenir/${slug(s.id)}">
      <div class="row">${icon(s.icon)}<div style="min-width:0"><div style="font-weight:700">${esc(sName(s))}</div><div class="small muted">${TIER_RU[s.tier] || s.tier}${s.exclusive ? " · только этот герой" : ""}</div></div></div>
      <div class="desc" style="margin-top:8px;font-size:12px;max-height:62px;overflow:hidden">${truncate(sDesc(s), 145)}</div>
      <div class="pill-row" style="margin-top:9px"><span class="badge gold">${s.main.length + s.flex.length} гер.</span><span class="badge">${s.augments.length} аугм.</span>${note.cons.length ? '<span class="badge red">⚠ подвох</span>' : ""}</div>
    </a>`;
  }
  function viewSouvenirs() {
    let list = D.souvenirs.filter(s => {
      if (state.souvHero && !s.main.includes(state.souvHero) && !s.flex.includes(state.souvHero)) return false;
      if (state.souvTier === "risk" && !souvNote(s).cons.length) return false;
      if (state.souvTier === "exclusive" && !s.exclusive) return false;
      if (state.souvTier === "shared" && !(s.main.length && !s.exclusive)) return false;
      if (state.souvTier === "main" && !s.main.length) return false;
      if (state.souvTier === "flex" && !s.flex.length) return false;
      if (state.souvTier === "main+flex" && !(s.main.length && s.flex.length)) return false;
      if (state.souvTier === "unused" && s.tier !== "unused") return false;
      if (state.souvSearch) {
        const n = souvNote(s);
        const text = `${s.name} ${s.nameRu || ""} ${s.desc} ${s.descRu || ""} ${n.pros.join(" ")} ${n.cons.join(" ")} ${n.verdict}`.toLowerCase();
        if (!text.includes(state.souvSearch.toLowerCase())) return false;
      }
      return true;
    });
    return `
      <h1>Сувениры</h1>
      <p class="muted">${D.souvenirs.filter(s => s.tier !== "unused").length} сувениров в пулах героев. Основной пул — 16 штук, гибкий — 15–19. Из них <b>${D.souvenirs.filter(s => s.exclusive).length}</b> герой-эксклюзивных, <b>${D.souvenirs.filter(s => s.main.length && !s.exclusive).length}</b> общих основных и <b>${D.souvenirs.filter(s => s.flex.length).length}</b> встречаются в гибких пулах. Сувениры не занимают слот предмета и не имеют лимита; выбор длится ${D.mode.souvenirTimer} секунд.</p>
      <div class="note" style="margin:14px 0 0">Описания сувениров переведены на русский неофициально; в самой игре названия и тексты могут быть английскими. Названия-имена и термины по возможности оставлены узнаваемыми.</div>
      <div class="note purple" style="margin-top:10px"><b>Плюсы и минусы.</b> У части сувениров есть скрытая цена: случайный рывок, штраф к скорости атаки, потеря маны или зависимость от добивания. Такие предметы помечены значком <span class="badge red">⚠ подвох</span>, а на их странице есть разбор. Это редакционные заметки, а не поля из vdata.</div>
      ${sectionHead("Как происходит выбор", "Три карты на выбор")}
      <div class="grid g3">
        <div class="card"><h3>1. Герой-эксклюзив</h3><p class="muted">Одна карта из <b>4–5 сувениров</b>, которые есть только у этого героя. Обычно именно они меняют его способность или ультимейт — например, Napalm Array у Gyrocopter.</p><span class="badge gold">Main pool · Hero-Exclusive</span></div>
        <div class="card"><h3>2. Общий основной пул</h3><p class="muted">Одна карта из <b>11–12 shared main</b> сувениров. Они входят в основной пул героя, но встречаются и у других героев со схожим стилем.</p><span class="badge purple">Main pool · Shared Main</span></div>
        <div class="card"><h3>3. Гибкий пул</h3><p class="muted">Одна карта из <b>15–19 flex</b> сувениров: экономика, выживание, мобильность и универсальные эффекты.</p><span class="badge green">Flex pool</span></div>
      </div>
      <div class="note" style="margin-top:14px"><b>Итого:</b> на старте забега приз у входа (Door Prize) даёт <b>3 варианта</b> — по одному из каждой корзины. Основной пул — это не одна корзина, а две: <b>4–5 hero-exclusive + 11–12 shared main = 16</b>. Гибкий пул идёт отдельно. Вы выбираете <b>1 из 3</b>, таймер — ${D.mode.souvenirTimer} секунд, лимита на количество сувениров нет.</div>
      <div class="note purple" style="margin-top:10px"><b>После боссов</b> у Crumpy другой выбор: случайный сувенир, Rare/Legendary аугмент для одного из ваших сувениров или обмен одного сувенира на другой. Это уже не тот же экран из трёх карт.</div>
      <div class="controls">
        <input type="text" id="souv-search" placeholder="Поиск сувенира…" value="${esc(state.souvSearch)}">
        <select id="souv-hero"><option value="">Все герои</option>${D.heroes.map(h => `<option value="${h.id}" ${state.souvHero === h.id ? "selected" : ""}>${esc(h.name)}</option>`).join("")}</select>
        <select id="souv-tier"><option value="">Все пулы</option><option value="risk" ${state.souvTier === "risk" ? "selected" : ""}>⚠ С подвохом</option><option value="exclusive" ${state.souvTier === "exclusive" ? "selected" : ""}>Герой-эксклюзив</option><option value="shared" ${state.souvTier === "shared" ? "selected" : ""}>Общий основной пул</option><option value="main" ${state.souvTier === "main" ? "selected" : ""}>Есть в основном пуле</option><option value="flex" ${state.souvTier === "flex" ? "selected" : ""}>Есть в гибком пуле</option><option value="main+flex" ${state.souvTier === "main+flex" ? "selected" : ""}>Основной + гибкий</option><option value="unused" ${state.souvTier === "unused" ? "selected" : ""}>Не в пулах</option></select>
        <button class="chip ${state.souvTier === "risk" ? "active" : ""}" data-riskfilter>⚠ С подвохом (${D.souvenirs.filter(s => souvNote(s).cons.length).length})</button>
      </div>
      <div class="grid g4">${list.map(souvenirCard).join("") || `<div class="empty">Ничего не найдено.</div>`}</div>
    `;
  }
  function viewSouvenir(id) {
    const s = S[id];
    if (!s) return `<div class="empty">Сувенир не найден.</div>`;
    return `
      <div class="breadcrumb"><a href="#/souvenirs">Сувениры</a> / ${esc(sName(s))}</div>
      <div class="hero-head card" style="padding:22px">
        ${icon(s.icon, "xl")}
        <div class="info">
          <div class="pill-row"><span class="badge ${s.tier === "main" ? "gold" : s.tier === "flex" ? "purple" : "dim"}">${TIER_RU[s.tier] || s.tier}</span>${s.exclusive ? '<span class="badge green">Только для одного героя</span>' : ""}<span class="badge">${s.main.length} осн. · ${s.flex.length} гибк.</span>${souvNote(s).cons.length ? '<span class="badge red">⚠ есть подвох</span>' : ""}</div>
          <h1>${esc(sName(s))}</h1>
          <div class="small muted mono">${esc(s.id)}</div>
          <div class="pill-row" style="margin-top:10px">${paramBadges(s)}</div>
        </div>
      </div>
      <div class="grid g2" style="margin-top:16px">
        <div class="card">${sectionHead("Эффект", "из игровых файлов")}${descHtml(sDesc(s))}${Object.keys(s.values).length ? `<div style="margin-top:12px">${valueTable(s.values)}</div>` : ""}</div>
        <div class="card">${sectionHead("Аугменты сувенира", `${s.augments.length} улучшений`)}
          ${s.augments.length ? `<div class="table-wrap"><table><thead><tr><th>Улучшение</th><th>Значения по уровням</th></tr></thead><tbody>${s.augments.map(a => `<tr><td>${esc(a.name)}</td><td>${Object.entries(a.stats).map(([k, v]) => `<span class="tag" style="margin:2px">${esc(k)}: <b class="gold">${esc(v)}</b></span>`).join(" ")}</td></tr>`).join("")}</tbody></table></div>` : '<div class="muted small">У этого сувенира нет отдельных аугментов.</div>'}
        </div>
      </div>
      ${notesBlock(s)}
      ${sectionHead("Пулы героев", "Кому может выпасть")}
      <div class="grid g2">
        <div class="card"><h4>Основной пул</h4><div class="sr-hero">${s.main.map(heroChip).join("") || '<span class="muted">Нет</span>'}</div></div>
        <div class="card"><h4>Гибкий пул</h4><div class="sr-hero">${s.flex.map(heroChip).join("") || '<span class="muted">Нет</span>'}</div></div>
      </div>
    `;
  }

  /* ---------------------------------------------------------------- augments */
  function viewAugments() {
    const h = H[state.augHero] || D.heroes[0];
    const groups = {};
    (h.augments || []).forEach(a => { if (state.augSearch && !(`${a.abilityName} ${a.stats.map(x => x.label).join(" ")}`.toLowerCase().includes(state.augSearch.toLowerCase()))) return; (groups[a.abilityId] = groups[a.abilityId] || { name: a.abilityName, list: [] }).list.push(a); });
    return `
      <h1>Аугменты</h1>
      <p class="muted">Есть четыре разных слоя: аугменты способностей конкретного героя, общие сокет-аугменты предметов, трейд-оффы у NPC и Eldritch-штрафы. Ниже — все категории.</p>
      ${sectionHead("Аугменты способностей", "Выберите героя, чтобы увидеть его пул")}
      <div class="controls">
        <select id="aug-hero">${D.heroes.map(x => `<option value="${x.id}" ${x.id === h.id ? "selected" : ""}>${esc(x.name)}</option>`).join("")}</select>
        <input type="text" id="aug-search" placeholder="Поиск по способности или стате…" value="${esc(state.augSearch)}">
        <span class="badge gold">${h.augments.length} аугментов</span>
      </div>
      <div class="grid g2">
        ${Object.values(groups).map(g => `<div class="card"><h3>${esc(g.name)}</h3><div class="muted small mono">${esc(g.list[0].abilityId)}</div>${g.list.map(a => `<div class="aug-row"><div class="an">${esc(a.stats.map(s => s.label).join(" · "))}</div><div class="av">${statsChips(a.stats)}</div></div>`).join("")}</div>`).join("") || `<div class="empty">Ничего не найдено.</div>`}
      </div>
      ${sectionHead("Общие сокет-аугменты", "Не привязаны к конкретной способности героя")}
      <div class="grid g2">
        ${D.generalAugments.socket.map(a => `<div class="card"><h4>${esc(a.name)}</h4><div class="desc">${a.desc}</div><div class="pill-row" style="margin-top:10px">${Object.entries(a.values).map(([k,v]) => `<span class="badge gold">${esc(k)}: ${esc(v)}</span>`).join("")}</div></div>`).join("")}
      </div>
      <div class="note" style="margin-top:12px"><b>Item Extra Charge — на что ставить.</b> Работает только на предметах с <b>активной способностью и кулдауном</b>. На чистых пассивах (Timeless Relic, Spell Prism, Elven Tunic, Echo Sabre — у неё пассив с внутренним КД 5 с) и на toggle-предметах без нормального КД (Radiance, Armlet, Phase Boots, Power Treads) смысла нет. Лучшие цели — BKB, Refresher, Shiva's Guard, Pipe, Crimson Guard, Guardian Greaves, Boots of Bearing, Dagon, Blink, Force Staff, Hurricane Pike, Wind Waker, Cyclone, Orchid, Bloodthorn, Rod of Atos, Manta, Satanic, Glimmer Cape, Solar Crest.</div>
      <div class="note purple" style="margin-top:10px"><b>Про Echo Sabre и Harpoon.</b> Echo Sabre не входит в 16 прямых офферов героя, но доступна как компонент Harpoon (Echo Sabre + Dragon Lance, рецепт бесплатный). Это не делает её активной: Item Extra Charge на неё не сработает. Ставьте заряд на сам <b>Harpoon</b> — у него актив с КД 19 секунд.</div>
      ${sectionHead("Инструменты для сокетов", "Апгрейд, копирование и извлечение аугментов")}
      <div class="grid g3">
        ${D.generalAugments.tools.map(a => `<div class="card"><h4>${esc(a.name)}</h4><div class="desc">${a.desc}</div></div>`).join("")}
      </div>
      ${sectionHead("Трейд-оффы у NPC", "Временные баффы и штрафы на забег")}
      <div class="note" style="margin-bottom:12px">Это не сокет-аугменты, а выбор у конкретного NPC в воздушном шлюзе. Обычно даёт плюс в одном и минус в другом — например, Splashy меняет атрибуты, Keeno торгует КД на радиус, а Bashy даёт урон ценой получаемого урона.</div>
      <div class="grid g2">
        ${(() => { const by = {}; D.generalAugments.eventNpc.forEach(a => (by[a.npc] = by[a.npc] || []).push(a)); return Object.entries(by).map(([npc, list]) => `<div class="card"><h3>${esc(npc)}</h3><div class="list">${list.map(a => `<div class="list-row"><div class="grow"><div class="nm">${esc(a.name)}</div><div class="ds" style="white-space:normal">${a.desc}</div></div></div>`).join("")}</div></div>`).join(""); })()}
      </div>
      ${sectionHead("Eldritch-штрафы", "Негативные сокет-аугменты, появляются с Jester")}
      <div class="table-wrap"><table><thead><tr><th>Аугмент</th><th>Эффект</th><th>За редкость</th></tr></thead><tbody>
        ${D.generalAugments.eldritch.map(a => `<tr><td><b>${esc(a.name)}</b></td><td>${Object.entries(a.stats).map(([k,v]) => `<span class="tag" style="margin:2px">${esc(k)}: <b class="red">${esc(v)}</b></span>`).join(" ")}</td><td class="dim">${Object.entries(a.perRarity).map(([k,v]) => `${esc(k)}: ${esc(v)}`).join("; ") || "—"}</td></tr>`).join("")}
      </tbody></table></div>
    `;
  }

  /* ---------------------------------------------------------------- blessings */
  function blessMap() {
    const nodes = B.nodes;
    const xs = nodes.map(n => n.x), ys = nodes.map(n => n.y);
    const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
    const W = 1000, Hh = 520, pad = 50;
    const sx = (W - pad * 2) / Math.max(1, maxX - minX);
    const sy = (Hh - pad * 2) / Math.max(1, maxY - minY);
    const X = x => pad + (x - minX) * sx;
    const Y = y => pad + (maxY - y) * sy;
    const edges = B.edges.map(e => {
      const a = BNODE[e.a], b = BNODE[e.b];
      if (!a || !b) return "";
      return `<line class="bm-edge" x1="${X(a.x).toFixed(1)}" y1="${Y(a.y).toFixed(1)}" x2="${X(b.x).toFixed(1)}" y2="${Y(b.y).toFixed(1)}" stroke="rgb(${e.color.join(",")})"/>`;
    }).join("");
    const circles = nodes.map(n => {
      const r = 4 + Number(n.size || 4) * 1.15;
      return `<g class="bm-node ${n.start ? "start" : ""}" data-bkey="${esc(n.key)}"><circle cx="${X(n.x).toFixed(1)}" cy="${Y(n.y).toFixed(1)}" r="${r.toFixed(1)}" fill="rgb(${n.color.join(",")})" stroke="rgba(0,0,0,.5)" stroke-width="1"/><circle class="bm-node-ring" cx="${X(n.x).toFixed(1)}" cy="${Y(n.y).toFixed(1)}" r="${(r + 2).toFixed(1)}"/><title>${esc(n.name)} · ${n.cost} очк. · ${esc(n.desc)}</title></g>`;
    }).join("");
    return `<div class="map-wrap"><svg class="blessmap" viewBox="0 0 ${W} ${Hh}" role="img" aria-label="Карта благословений">${edges}${circles}</svg></div>`;
  }
  function blessDetail(key) {
    const n = BNODE[key];
    if (!n) return "";
    return `<div class="card bless-detail"><div class="pill-row"><span class="badge" style="border-color:rgb(${n.color.join(",")});color:rgb(${n.color.join(",")})">${esc(n.category)}</span>${n.start ? '<span class="badge gold">Стартовый узел</span>' : ""}</div><h3 style="margin-top:9px">${esc(n.name)}</h3><div class="desc">${esc(n.desc)}</div><div class="kv" style="margin-top:12px"><div class="k">Стоимость</div><div class="v gold">${n.cost} очк.</div><div class="k">Значение</div><div class="v">${esc(n.value)}</div><div class="k">ID</div><div class="v mono">${n.id}</div></div></div>`;
  }
  function viewBlessings() {
    const byCat = {};
    B.nodes.forEach(n => (byCat[n.category] = byCat[n.category] || []).push(n));
    Object.values(byCat).forEach(arr => arr.sort((a, b) => a.x - b.x));
    return `
      <h1>Благословения</h1>
      <p class="muted">Мета-древо за шестерёнки. Узлы покупаются навсегда и работают во всех будущих забегах; дерево можно сбросить и перераспределить очки. Стоимость узла — в очках, а не в шестерёнках; уровень пропуска стоит ${B.levelCost.base} + ${B.levelCost.perLevel} за каждый следующий уровень.</p>
      <div class="grid g3">
        <div class="stat"><b>${B.nodes.length}</b><span>узлов</span></div>
        <div class="stat"><b>${B.categories.length}</b><span>веток</span></div>
        <div class="stat"><b>${B.maxLevel}</b><span>максимальный уровень пропуска</span></div>
        <div class="stat"><b>${B.totalNodeCost}</b><span>очков на все 64 узла</span></div>
        <div class="stat"><b>${num(B.cogsToMaxLevel)}</b><span>шестерёнок до 80 уровня</span></div>
        <div class="stat"><b>${B.heroUnlocks.length}</b><span>героев за шестерёнки</span></div>
      </div>
      <div class="note red" style="margin-top:16px"><b>Все благословения сразу вкачать нельзя.</b> Максимальный уровень пропуска — <b>${B.maxLevel} очков</b>, а суммарная стоимость всех ${B.nodes.length} узлов — <b>${B.totalNodeCost} очков</b>. Даже на максимуме вы выбираете примерно 4 полные ветки из 8 (по 18 очков) или эквивалентный набор. Полная стоимость 146 очков — ${num(B.cogsForAllNodes)} шестерёнок, но этот уровень недостижим из-за лимита 80.</div>
      ${sectionHead("Сколько стоит прокачка", "Цена следующего очка растёт на 2 после каждой покупки")}
      <div class="grid g2">
        <div class="card"><h3>Формула</h3><p class="muted">Первый уровень стоит ${B.levelCost.base} шестерёнок, каждый следующий — на ${B.levelCost.perLevel} дороже. Сумма до уровня N:</p><div class="panel mono" style="font-size:13px;color:var(--gold2)">N × ${B.levelCost.base} + ${B.levelCost.perLevel} × N × (N − 1) / 2</div><p class="muted" style="margin-top:10px">Для 80 уровня: ${B.levelCost.base} + 22 + 24 + … + 178 = <b class="gold">${num(B.cogsToMaxLevel)}</b> шестерёнок.</p><p class="small dim">Бонус пати: +${B.levelCost.partyBonusPct}% к получаемым шестерёнкам за каждого дополнительного игрока. Он ускоряет фарм, но не снижает цену уровня.</p></div>
        <div class="card"><h3>Ключевые уровни</h3><div class="table-wrap"><table><thead><tr><th>Уровень</th><th>Цена уровня</th><th>Всего шестерёнок</th></tr></thead><tbody>${[1, 10, 20, 30, 40, 50, 60, 70, 80].map(n => { const total = n * B.levelCost.base + B.levelCost.perLevel * n * (n - 1) / 2; const cost = B.levelCost.base + B.levelCost.perLevel * (n - 1); return `<tr><td><b>${n}</b></td><td>${num(cost)}</td><td class="gold">${num(total)}</td></tr>`; }).join("")}</tbody></table></div></div>
      </div>
      ${sectionHead("Карта древа", "Наведите на узел; клик — подробности")}
      <div class="grid g2" style="grid-template-columns:1.6fr .9fr;align-items:start">
        <div>${blessMap()}</div>
        <div id="bless-detail">${blessDetail(state.blessSel)}</div>
      </div>
      ${sectionHead("Ветки", "По категориям")}
      <div class="grid g2">
        ${Object.entries(byCat).map(([cat, arr]) => `<div class="card bless-cat"><h3><span class="bless-dot" style="background:rgb(${arr[0].color.join(",")})"></span>${esc(cat)}</h3><div class="list">${arr.map(n => `<div class="list-row" data-bkey="${esc(n.key)}" style="cursor:pointer"><div class="grow"><div class="nm">${esc(n.name)} ${n.start ? '<span class="badge gold">старт</span>' : ""}</div><div class="ds">${esc(n.desc)}</div></div><span class="cost">${n.cost} очк.</span></div>`).join("")}</div></div>`).join("")}
      </div>
      ${sectionHead("Ветка «Везение»", "8 узлов · 18 очков · +36 Luck")}
      <div class="grid g2">
        <div class="card"><h3>Что такое Luck</h3><p class="muted">Это скрытый атрибут режима (<span class="mono">EDarkCarnivalGameModeAttribute_Luck</span>), а не отображаемый стат героя. Он участвует в роллах аугментов: по описанию ветки и поведению режима — повышает шанс получить аугменты и/или их более высокую редкость. Точной формулы «сколько процентов даёт 1 Luck» в клиентских файлах нет: в vdata есть только сам атрибут и значения узлов.</p><p class="small dim">Поэтому ветку нельзя точно перевести в «+X% к легендаркам». Можно сказать только, что 6 узлов суммарно дают +36 Luck.</p></div>
        <div class="card"><h3>Два ключевых узла</h3><p class="muted"><b>Легендарные примочки</b> (3 очка) удваивают шанс легендарной примочки. Базовый шанс в режиме — 1%, плюс небольшой рост за каждую неудачную попытку; после узла база становится 2%.</p><p class="muted"><b>Дополнительные примочки</b> (6 очков) добавляют ещё 1 базовый предмет с примочкой в каждый ролл магазина. Это не «ещё один шанс», а гарантированно дополнительный предмет с аугментом.</p></div>
      </div>
      <div class="table-wrap" style="margin-top:12px"><table><thead><tr><th>Порядок</th><th>Узел</th><th>Цена</th><th>Всего в ветке</th><th>Эффект</th></tr></thead><tbody>
        ${(() => { let cum = 0; return B.nodes.filter(n => n.category === "Везение").sort((a,b) => a.x - b.x).map((n,i) => { cum += n.cost; return `<tr><td>${i+1}</td><td><b>${esc(n.name)}</b></td><td>${n.cost}</td><td class="gold">${cum}</td><td>${n.type === "luck_increase" ? `+${n.value} Luck` : esc(n.desc)}</td></tr>`; }).join(""); })()}
      </tbody></table></div>
      <div class="note" style="margin-top:12px"><b>Порядок покупки:</b> ветка линейная. Чтобы добраться до «Легендарных примочек», нужно сначала вложить 6 очков (3 узла удачи + сам узел). До «Дополнительных примочек» — все 18 очков. 18 очков с нуля стоят <b>666 шестерёнок</b> (20 + 22 + … + 54), а при лимите 80 очков полная ветка Везения забирает 22,5% всего билда.</div>

      ${sectionHead("Разблокировка героев", `${D.heroes.filter(h => h.start).length} стартовых + ${D.heroes.filter(h => !h.start && h.unlockCost).length} за Cogs + ${D.heroes.filter(h => !h.start && !h.unlockCost).length} бесплатно`)}
      <div class="grid g3">
        <div class="card"><h3>Стартовые</h3><div class="sr-hero">${B.startHeroes.map(heroChip).join("")}</div></div>
        ${B.heroUnlocks.map(u => `<div class="card"><div class="split"><b>${esc(heroName(u.hero))}</b><span class="badge ${u.cost ? (u.chapter2 ? "purple" : "gold") : "green"}">${u.cost ? `${num(u.cost)} Cogs` : "Бесплатно"}</span></div><div class="small muted">${u.cost ? (u.chapter2 ? "Глава 2 · доступен" : "Доступен для покупки") : "Открыт без покупки"}</div><a class="badge" style="margin-top:8px" href="#/hero/${slug(u.hero)}">Открыть героя</a></div>`).join("")}
      </div>
    `;
  }

  /* ---------------------------------------------------------------- rounds */
  function viewRounds() {
    const m = D.mode;
    return `
      <h1>Забег</h1>
      <p class="muted">15 обычных раундов: три stage-блока по 3 комнаты + финал, два сайдшоу и финальный босс. После победы доступен Encore — второй этап Кольяччи (Cursed Cogliacci). На «Безумии» есть секретная арена Аганима.</p>
      <div class="grid g4">
        <div class="stat"><b>${m.players}</b><span>игрока</span></div>
        <div class="stat"><b>${m.lives}</b><span>жизни на старте</span></div>
        <div class="stat"><b>${m.starThresholds.join("/")}</b><span>порог звёзд</span></div>
        <div class="stat"><b>${num(m.lifePrice)}</b><span>цена жизни (до ${num(m.lifeMaxPrice)})</span></div>
      </div>
      ${sectionHead("Раунды", "Названия и варианты комнат")}
      <div class="table-wrap"><table><thead><tr><th>#</th><th>Раунд</th><th>Комнаты</th><th>XP</th><th>Золото</th><th>Курица</th><th>Лавка до</th><th>Примечание</th></tr></thead><tbody>
        ${m.rounds.map(r => `<tr><td>${r.n}</td><td><b>${esc(r.name)}</b>${r.secret ? ' <span class="badge purple">секрет</span>' : ""}</td><td>${r.encounters.map(esc).join("<br>")}</td><td>${num(r.xp)}</td><td>${num(r.gold)}</td><td class="gold">${r.chickenGold ? num(r.chickenGold) : "—"}</td><td>${r.shopMax ? num(r.shopMax) : "—"}</td><td>${r.boss ? '<span class="badge red">Босс становится элитой</span>' : r.noRewards ? '<span class="badge dim">Без награды за бой</span>' : ""}</td></tr>`).join("")}
      </tbody></table></div>

      ${sectionHead("Секретный босс: The Apex Mage", "Только сложность «Безумие»")}
      ${(() => { const rub = m.rubick || { spawnChancePct: 100, minAscensionLevel: 5, returnDelay: 12 };
        const hc = m.hiddenRoundChancePct || 25; const hmin = m.hiddenRoundMinAscension || 5;
        return `<div class="grid g2" style="align-items:start">
        <div class="card"><h3>Как попасть</h3><ol class="muted" style="padding-left:18px;margin:0">
          <li>Начните забег на <b>Insanity</b> (6-я сложность; в файлах — Ascension ${esc(hmin)}): скрытый раунд генерируется с шансом <b>${esc(hc)}%</b>.</li>
          <li>После первой комнаты <b>Rubick</b> появится, только если забегу выпал скрытый раунд. Если он есть — Rubick приходит гарантированно (шанс спавна <b>${esc(rub.spawnChancePct)}%</b>). Если скрытого раунда нет — маршрута в этом забеге нет.</li>
          <li>Сохраните <b>Aghanim's Scepter</b> и дойдите до Кольяччи. Через ${esc(rub.returnDelay)} комнат Rubick появится снова.</li>
          <li>Отдайте ему Scepter, встаньте вчетвером на четыре кнопки и войдите в портал.</li>
          <li>Пройдите по мостам к воротам: через 10 секунд начнётся бой.</li>
        </ol></div>`; })()}
        <div class="card"><h3>Бой</h3><p class="muted">Около <b>150 000 HP</b>, <b>65 брони</b> и <b>35% сопротивления магии</b>. Пассивка даёт 20–75% сопротивления контролям в зависимости от уровня.</p><div class="pill-row"><span class="badge gold">Crystal Attack</span><span class="badge gold">Staff Beams</span><span class="badge gold">Summon Portals</span><span class="badge gold">Shard Attack</span><span class="badge gold">Spear</span><span class="badge">Blink</span><span class="badge">Spell Swap</span></div><p class="muted" style="margin-top:10px">Главное — не стоять кучей: Crystal Attack бьёт по области и режет броню/лечение, Staff Beams оставляют опасные следы, Summon Portals грозит массовым станом. Двигайтесь и разбегайтесь перед залпами.</p></div>
      </div>
      <div class="note purple" style="margin-top:12px"><b>Награды:</b> два секретных достижения — «Reach The Apex Mage» и «Defeat The Apex Mage». Каждое даёт фразу для чат-колеса; за победу также начисляются Cogs. Цифры босса — из клиента и датамайна, на высоких уровнях сложности они могут масштабироваться.</div>

      ${sectionHead("Шестерёнки за прохождение", "Cogs — постоянная валюта, не путать с билетами")}
      <div class="grid g4">
        <div class="stat"><b>+${m.ticketsFirstForm}</b><span>за каждую форму Кольяччи</span></div>
        <div class="stat"><b>+${m.ticketsAscensionBonusPct}%</b><span>за уровень сложности выше Клоуна</span></div>
        <div class="stat"><b>+${m.ticketsPerStar}</b><span>за каждую звезду раунда</span></div>
        <div class="stat"><b>+${m.ticketsAscensionUnlock}</b><span>за первое прохождение сложности</span></div>
      </div>
      <div class="table-wrap" style="margin-top:14px"><table><thead><tr><th>Сложность</th><th>Победа (2 формы)</th><th>Повтор: 0–45★</th><th>Первый клир: 0–45★</th></tr></thead><tbody>
        ${m.difficulties.map(d => {
          const victory = (m.ticketsFirstForm + m.ticketsSecondForm) * (1 + (d.level - 1) * m.ticketsAscensionBonusPct / 100);
          return `<tr><td><b>${esc(d.name)}</b></td><td class="gold">${cogsFmt(victory)}</td><td>${cogsFmt(victory)}–${cogsFmt(victory + 45)}</td><td class="gold">${cogsFmt(victory + m.ticketsAscensionUnlock)}–${cogsFmt(victory + m.ticketsAscensionUnlock + 45)}</td></tr>`;
        }).join("")}
      </tbody></table></div>
      <div class="small dim" style="margin-top:6px">Дробные значения — точный расчёт по формуле; в клиенте итог может округляться.</div>
      <div class="note" style="margin-top:12px"><b>Как считается:</b> победа над Кольяччи — <b>${m.ticketsFirstForm}</b> шестерёнок за первую форму и ещё <b>${m.ticketsSecondForm}</b> за Encore. К этой награде применяется <b>+${m.ticketsAscensionBonusPct}% за каждый уровень сложности выше Клоуна</b>. Плюс <b>+${m.ticketsPerStar}</b> за каждую звезду (15 раундов × 3 = максимум <b>45</b>). Плюс <b>+${m.ticketsAscensionUnlock}</b> за первый клир сложности. Если не добить Encore, остаётся только первая форма: <b>${m.ticketsFirstForm} × множитель</b> (половина колонки «Победа»).</div>
      <div class="note green" style="margin-top:10px"><b>Патч 7013:</b> Valve добавил множитель <span class="mono">m_flCarnivalTicketsBonusPctPerAscensionLevel = 10%</span>. Он применяется к награде за Кольяччи (обе формы), но не к звёздам и не к +100 за первый клир. До этого награда была одинаковой на всех сложностях.</div>
      <div class="note" style="margin-top:10px"><b>Патч 7.42b (10 декабря):</b> открыты Harlequin, Puppet King и Insanity; добавлены Bex &amp; Bogg и Dawnbreaker; реролл теперь стоит <b>75 + 75 за каждого побеждённого босса</b> плюс прежний рост; Shifty возвращает предмет через <b>2</b> комнаты, а не 3; Splashy теряет меньше атрибутов (5/20 вместо 10/30); добавлены секретный Аганим и 4 новые готовые реликвии.</div>
      <div class="note" style="margin-top:10px"><b>Хотфиксы 7026–7031 (11–14 декабря):</b> из LTO сувениры урезаны 15 → <b>13</b>, а Augment Cleanser поднят 3 → <b>5</b>; Prince's Knife получил полноценный Mage Slayer, Rod of Atos и Gleipnir — урон по цели; Aghanim's Scepter у Урсы снова суммируется с CDR, а не фиксирует 30 с; Deadeye Flintlocks усилен с 25% до <b>50%</b>; закрыты абузы Devil's Will, свап Инвокера и выход за арену.</div>
      <div class="note" style="margin-top:10px"><b>7038–7041 (18 декабря):</b> секретный маршрут вынесен в отдельные поля: скрытый раунд генерируется на Insanity (<span class="mono">m_nHiddenRoundMinAscension = 5</span>) с шансом <b>25%</b> (<span class="mono">m_flHiddenRoundChance</span>), а Rubick спавнится со <b>100%</b>, если раунд выпал (раньше 25% были шансом самого Rubick); за свиток дают <b>2</b> Augment Cleanser; Squirrel Scope переработан (−50% маны Sharpshooter, +2% Spell Amp за капитана до 5 капитанов); у врагов урезан рост HP за уровень; массовые бафы аугментов, реликвий и сувениров (Dirty Claws, Heavy Dice, Phoenix Ash, Planeshifting Gauntlets, Sawed-off Barrel, Strygwyr's Tooth, Sugarsnaps, Trick Hatchets и др.).</div>
      <div class="note" style="margin-top:10px"><b>7035 (16 декабря):</b> Deadeye Flintlocks — внутренний кулдаун 4 → <b>2 с</b> и он теперь показан в описании; Phoenix Ash работает под немотой; каст респавна не блокируется немотой.</div>
      <div class="note" style="margin-top:10px"><b>7033–7034 (15 декабря):</b> Admiral's Cutlass — кд 13 → <b>10</b>; Sawed-off Barrel — кд 10 → <b>8</b>, мана 50 → 40, урон ×2; Aviator's Radio — 30% → <b>60%</b>; Planeshifting Gauntlets — +75 AS/MS и +25% к прокам; Heavy Dice получил вампиризм 50%; Slom Whistle — 75% Strength; Dragon Wings и Sunward Armor — нерф аугментов; сцептер Тролля переписан как −50% кд; у боссов появился True Sight (3500); Kez Echo Slash Strikes отключён от дропа.</div>

      ${sectionHead("Ящики и бонусная курица", "Откуда берётся 500–4 000 золота")}
      <div class="grid g3">
        <div class="card"><h3>Шанс</h3><div class="stat"><b>1 / ${m.crateChickenChanceInN}</b><span>${(100 / m.crateChickenChanceInN).toFixed(1)}% за разбитый ящик</span></div><p class="muted" style="margin-top:12px">В файле <span class="mono">dark_carnival_game_mode.vdata</span> стоит <span class="mono">m_nCrateBonusChickenChance = ${m.crateChickenChanceInN}</span>. Схема поля прямо говорит: <i>«Breaking a crate has a 1 in N chance to release a bonus chicken instead of its drop»</i>. То есть курица <b>заменяет</b> обычный дроп ящика, а не добавляется к нему.</p></div>
        <div class="card"><h3>Курица</h3><div class="stat"><b>${m.crateChickenDuration} сек</b><span>живёт после вылупления</span></div><p class="muted" style="margin-top:12px">Даёт золото всей команде. Награда растёт по раундам: 500 на Stage 1-1, 1 050 на Stage 1-3, 1 850 на Stage 2-1, 3 200 на Stage 3-1 и 4 000 в Grand Finale. Точные значения — в колонке «Курица» выше.</p></div>
        <div class="card"><h3>Ящики</h3><div class="stat"><b>${m.crateCountDefault}</b><span>ящика на старте раунда</span></div><p class="muted" style="margin-top:12px">Новый ящик появляется каждые ${m.crateRespawnDefault} секунд (значения по умолчанию из схемы; в vdata режима не переопределены). Кроме курицы, из ящиков падают зелья здоровья и маны. Шанс считается отдельно за каждый разбитый ящик.</p></div>
      </div>

      ${sectionHead("Опциональные объективы", "Один объектив на группу раундов")}
      <div class="grid g3">
        ${m.optionalObjectives.map(o => `<div class="card"><div class="split"><h3>${esc(o.name)}</h3><span class="badge ${o.linear ? "purple" : "gold"}">${o.linear ? "Линейные карты" : "Обычные карты"}</span></div><p class="muted">${esc(o.desc)}</p><div class="pill-row"><span class="badge green">≈${o.chanceIfEligible}% если подходит карта</span></div></div>`).join("")}
      </div>
      <div class="note" style="margin-top:14px"><b>Про вероятности.</b> В <span class="mono">dark_carnival_game_mode.vdata</span> нет весов для объективов — только флаг <span class="mono">m_bAllowLinearMaps</span>. На линейной карте доступны 3 типа (Защита, Спасение, Захват аванпостов), на обычной — 3 других (Сопровождение, Доставка, Кнопки). Если выбор равномерный, шанс каждого — <b>1/3 ≈ 33,3%</b> при условии, что объектив вообще появился. Общая вероятность появления объектива зависит от карты и в клиентских файлах не задана. <span class="mono">Eldritch / Defeat Elite</span> — отдельный объектив, он не входит в эти шесть.</div>
      <div class="grid g2">
        <div class="card"><h3>Когда появляются</h3><p class="muted">Группы раундов: ${m.optionalObjectiveGroups.map(g => `<b>${g.rounds.join("–")}</b>`).join(", ")}. В каждой группе — ${m.optionalObjectiveGroups[0] ? m.optionalObjectiveGroups[0].count : 1} объектив. Спавн через ${m.optionalObjectiveSpawnDelay} секунд после начала раунда.</p></div>
        <div class="card"><h3>Что это даёт</h3><p class="muted">Успешный объектив даёт награду (золото/предмет/сувенир — зависит от конкретного события) и учитывается в послематчевом достижении «Most Objectives». Провал не блокирует прохождение комнаты.</p></div>
      </div>

      ${sectionHead("Сложности", "Каждая следующая открывается после победы")}
      <div class="grid g2">
        ${m.difficulties.map(d => `<div class="card"><div class="split"><h3>${esc(d.name)}</h3><span class="badge ${d.level >= 5 ? "red" : "gold"}">${d.level}</span></div><div class="small muted">${d.modifier}</div><div class="pill-row" style="margin-top:8px"><span class="tag">${d.damageBonusPct}% к урону</span><span class="tag">${d.healthBonusPct}% к здоровью</span></div></div>`).join("")}
      </div>

      ${sectionHead("Экономика и правила", "Из dark_carnival_game_mode.vdata")}
      <div class="grid g2">
        <div class="card"><h3>Магазин</h3><div class="kv"><div class="k">Слотов</div><div class="v">${m.shopSlots}</div><div class="k">Реролл</div><div class="v">${m.rerollStart} + ${m.rerollStep} за реролл + квадратичный рост</div><div class="k">Скидка</div><div class="v">${m.discountPct}%</div><div class="k">Выбор сувенира</div><div class="v">${m.souvenirTimer} секунд</div></div></div>
        <div class="card"><h3>Смерть и жизни</h3><div class="kv"><div class="k">Возрождение</div><div class="v">${m.respawnTime} секунд</div><div class="k">Потеря HP</div><div class="v">${m.startingHealthLossPerDeath}% за смерть без возрождения, максимум ${m.maxHealthLossFromDeaths}%</div><div class="k">Цена жизни</div><div class="v">${num(m.lifePrice)} золота (максимум ${num(m.lifeMaxPrice)})</div></div></div>
        <div class="card"><h3>Звёзды</h3><div class="kv"><div class="k">Пороги</div><div class="v">${m.starThresholds.join(" / ")}</div><div class="k">Билеты</div><div class="v">${m.ticketsPerStar} за звезду, ${m.ticketsFirstForm} + ${m.ticketsSecondForm} за формы босса</div></div></div>
        <div class="card"><h3>Враги</h3><div class="kv"><div class="k">Лимит</div><div class="v">${m.maxEnemies} живых врагов</div><div class="k">Усиление сложности</div><div class="v">+${m.ascensionDamagePct}% урона и +${m.ascensionHealthPct}% HP за уровень</div></div></div>
      </div>
    `;
  }

  /* ---------------------------------------------------------------- npcs */
  function viewNpcs() {
    return `
      <h1>NPC и мини-игры</h1>
      <p class="muted">В воздушных шлюзах между комнатами встречаются торговцы и мини-игры. Часть из них даёт постоянные эффекты на забег, часть — риск/награду.</p>
      <div class="grid g2">
        ${D.npcs.map(n => `<div class="card"><div class="split"><h3>${esc(n.name)}</h3><span class="badge gold">${esc(n.role)}</span></div><div class="desc">${esc(n.text)}</div></div>`).join("")}
      </div>
      ${sectionHead("Мини-игры и достижения", "Связанные испытания")}
      <div class="grid g3">
        <div class="card"><h3>Double or Nothing</h3><p class="muted">Яйкин предлагает удвоить награду за яйцо. Победа — достижение «Выиграйте двойную ставку у Яйкина».</p></div>
        <div class="card"><h3>Big Top Brawl</h3><p class="muted">Арена на выживание. Останьтесь последним — достижение и эмотикон.</p></div>
        <div class="card"><h3>Crumpy / Smitty / Shifty</h3><p class="muted">Три способа усилить билд: случайный сувенир, тюнинг аугментов под одну способность и «выращивание» аугментов на предмете за 3 комнаты.</p></div>
      </div>
    `;
  }

  /* ---------------------------------------------------------------- about */
  /* ---------------------------------------------------------------- tools */
  function cogsToLevel(n) {
    const base = B.levelCost.base, per = B.levelCost.perLevel;
    return n * base + per * n * (n - 1) / 2;
  }
  function trackerPct(cat) {
    const total = trackTotal(cat);
    return total ? Math.round(trackDone(cat) / total * 100) : 0;
  }
  function trackerMeter(cat) {
    const done = trackDone(cat), total = trackTotal(cat);
    return `<div class="progress"><span data-track-meter="${cat}" style="width:${total ? done / total * 100 : 0}%"></span></div>
      <div class="small muted" style="margin-top:5px"><span data-track-done="${cat}">${done}</span> / ${total} · <span data-track-pct="${cat}">${trackerPct(cat)}</span>%</div>`;
  }
  function trackerCard(cat, label) {
    const done = trackDone(cat), total = trackTotal(cat);
    return `<button class="card hover track-cat ${state.trackerCat === cat ? "active" : ""}" data-trackcat="${cat}">
      <div class="split"><b>${label}</b><span class="badge ${done === total ? "green" : "gold"}" data-track-badge="${cat}">${done}/${total}</span></div>
      ${trackerMeter(cat)}
    </button>`;
  }
  function updateTrackerUI() {
    ["souvenirs", "antiques", "achievements", "heroes"].forEach(cat => {
      const done = trackDone(cat), total = trackTotal(cat), pct = total ? Math.round(done / total * 100) : 0;
      $$(`[data-track-done="${cat}"]`).forEach(el => el.textContent = done);
      $$(`[data-track-pct="${cat}"]`).forEach(el => el.textContent = pct);
      $$(`[data-track-badge="${cat}"]`).forEach(el => {
        el.textContent = `${done}/${total}`;
        el.className = "badge " + (done === total ? "green" : "gold");
      });
      const meter = $(`[data-track-meter="${cat}"]`);
      if (meter) meter.style.width = (total ? done / total * 100 : 0) + "%";
    });
  }
  function viewTracker() {
    const cat = state.trackerCat;
    const q = state.trackerSearch.trim().toLowerCase();
    let rows = "";
    if (cat === "souvenirs") {
      rows = D.souvenirs.filter(s => !q || `${s.name} ${s.nameRu} ${s.desc} ${s.descRu}`.toLowerCase().includes(q)).map(s => `
        <label class="track-row ${TRACKER.souvenirs[s.id] ? "done" : ""}">
          <input type="checkbox" class="track-check" data-cat="souvenirs" data-id="${esc(s.id)}" ${TRACKER.souvenirs[s.id] ? "checked" : ""}>
          ${icon(s.icon, "sm")}
          <div class="grow"><div class="nm">${esc(sName(s))}</div><div class="ds">${TIER_RU[s.tier] || s.tier}${s.exclusive ? " · только этот герой" : ""}</div></div>
        </label>`).join("");
    } else if (cat === "antiques") {
      rows = D.antiques.filter(a => !q || `${a.name} ${a.desc}`.toLowerCase().includes(q)).map(a => `
        <label class="track-row ${TRACKER.antiques[a.id] ? "done" : ""}">
          <input type="checkbox" class="track-check" data-cat="antiques" data-id="${esc(a.id)}" ${TRACKER.antiques[a.id] ? "checked" : ""}>
          ${icon(a.icon, "sm")}
          <div class="grow"><div class="nm">${esc(a.name)}</div><div class="ds">${CAT_RU[a.category] || a.category} · ${num(a.totalCost)} золота${a.achievementSingle ? " · для достижения" : ""}</div></div>
        </label>`).join("");
    } else if (cat === "achievements") {
      rows = D.achievements.filter(a => !q || `${a.name} ${a.condition} ${a.reward}`.toLowerCase().includes(q)).map(a => `
        <label class="track-row ${TRACKER.achievements[a.key] ? "done" : ""}">
          <input type="checkbox" class="track-check" data-cat="achievements" data-id="${esc(a.key)}" ${TRACKER.achievements[a.key] ? "checked" : ""}>
          <div class="grow"><div class="nm">${esc(a.name)}</div><div class="ds">${esc(a.condition)}</div><div class="small gold" style="margin-top:2px">${esc(a.reward)}</div></div>
        </label>`).join("");
    } else {
      rows = D.heroes.filter(h => !q || `${h.name} ${h.roles.join(" ")}`.toLowerCase().includes(q)).map(h => `
        <label class="track-row ${TRACKER.heroes[h.id] ? "done" : ""}">
          <input type="checkbox" class="track-check" data-cat="heroes" data-id="${esc(h.id)}" ${TRACKER.heroes[h.id] ? "checked" : ""}>
          ${portrait(h)}
          <div class="grow"><div class="nm">${esc(h.name)}</div><div class="ds">${esc(h.roles.map(r => ROLE_RU[r] || r).join(" · "))}${h.start ? " · стартовый" : h.unlockCost ? " · 100 Cogs" : " · бесплатный"}</div></div>
        </label>`).join("");
    }
    return `
      <div class="grid g4">
        ${trackerCard("souvenirs", "Сувениры")}
        ${trackerCard("antiques", "Реликвии")}
        ${trackerCard("achievements", "Достижения")}
        ${trackerCard("heroes", "Герои")}
      </div>
      <div class="note" style="margin-top:14px">Прогресс сохраняется в этом браузере через <span class="mono">localStorage</span>. Отметки не синхронизируются между устройствами.</div>
      <div class="controls" style="margin-top:16px">
        <div class="chips">
          <button class="chip ${cat === "souvenirs" ? "active" : ""}" data-trackcat="souvenirs">Сувениры</button>
          <button class="chip ${cat === "antiques" ? "active" : ""}" data-trackcat="antiques">Реликвии</button>
          <button class="chip ${cat === "achievements" ? "active" : ""}" data-trackcat="achievements">Достижения</button>
          <button class="chip ${cat === "heroes" ? "active" : ""}" data-trackcat="heroes">Герои</button>
        </div>
        <input type="text" id="track-search" placeholder="Поиск в коллекции…" value="${esc(state.trackerSearch)}">
        <button class="chip" data-trackreset="${cat}">Сбросить категорию</button>
        <button class="chip" data-trackreset="all">Сбросить всё</button>
      </div>
      <div class="grid g2">
        ${rows ? rows : `<div class="empty">Ничего не найдено.</div>`}
      </div>
    `;
  }
  function calcPerRun(c) {
    const diff = D.mode.difficulties.find(x => x.level === Number(c.difficulty)) || D.mode.difficulties[0];
    const victory = (D.mode.ticketsFirstForm + D.mode.ticketsSecondForm) * (1 + (diff.level - 1) * D.mode.ticketsAscensionBonusPct / 100);
    const stars = Number(c.stars || 0) * D.mode.ticketsPerStar;
    const first = c.firstClear ? D.mode.ticketsAscensionUnlock : 0;
    const party = 1 + 0.05 * (Number(c.party || 1) - 1);
    return { diff, victory, stars, first, party, total: (victory + stars + first) * party };
  }
  function calcResults() {
    const c = state.calc;
    const level = Math.max(0, Math.min(B.maxLevel, Number(c.level) || 0));
    const cogs = Math.max(0, Number(c.cogs) || 0);
    const per = calcPerRun(c);
    const nextCost = level >= B.maxLevel ? 0 : B.levelCost.base + B.levelCost.perLevel * level;
    const rem = target => Math.max(0, cogsToLevel(Math.min(target, B.maxLevel)) - cogsToLevel(level));
    const runs = cost => {
      const need = Math.max(0, cost - cogs);
      return per.total > 0 ? Math.ceil(need / per.total) : "—";
    };
    const nextTarget = Math.min(level + 1, B.maxLevel);
    return `
      <div class="grid g3">
        <div class="stat"><b>${level >= B.maxLevel ? "MAX" : num(nextCost)}</b><span>цена следующего очка</span></div>
        <div class="stat"><b>${cogsFmt(per.total)}</b><span>Cogs за один забег</span></div>
        <div class="stat"><b>${num(cogs)}</b><span>шестерёнок сейчас</span></div>
      </div>
      <div class="table-wrap" style="margin-top:14px"><table><thead><tr><th>Цель</th><th>Нужно Cogs</th><th>Забегов</th></tr></thead><tbody>
        <tr><td>Следующее очко (уровень ${nextTarget})</td><td class="gold">${nextCost ? num(nextCost) : "—"}</td><td>${nextCost ? runs(nextCost) : "MAX"}</td></tr>
        <tr><td>Уровень 40</td><td class="gold">${num(rem(40))}</td><td>${runs(rem(40))}</td></tr>
        <tr><td>Уровень 80</td><td class="gold">${num(rem(80))}</td><td>${runs(rem(80))}</td></tr>
        <tr><td>Новый герой (100 Cogs)</td><td class="gold">${num(Math.max(0, 100 - cogs))}</td><td>${runs(100)}</td></tr>
      </tbody></table></div>
      <div class="panel" style="margin-top:14px">
        <div class="small muted">Разбивка забега</div>
        <div class="pill-row" style="margin-top:6px">
          <span class="badge gold">Победа: ${cogsFmt(per.victory)}</span>
          <span class="badge">Звёзды: ${cogsFmt(per.stars)}</span>
          ${c.firstClear ? `<span class="badge green">Первый клир: +${D.mode.ticketsAscensionUnlock}</span>` : ""}
          <span class="badge purple">Пати: +${Math.round((per.party - 1) * 100)}%</span>
        </div>
      </div>`;
  }
  function viewCalc() {
    const c = state.calc;
    return `
      <div class="grid g2" style="align-items:start">
        <div class="card">
          <h3>Параметры</h3>
          <div class="calc-field"><label>Текущий уровень</label><input type="number" id="calc-level" min="0" max="${B.maxLevel}" value="${esc(c.level)}"></div>
          <div class="calc-field"><label>Шестерёнок сейчас</label><input type="number" id="calc-cogs" min="0" value="${esc(c.cogs)}"></div>
          <div class="calc-field"><label>Сложность</label><select id="calc-difficulty">${D.mode.difficulties.map(d => `<option value="${d.level}" ${Number(c.difficulty) === d.level ? "selected" : ""}>${esc(d.name)}</option>`).join("")}</select></div>
          <div class="calc-field"><label>Игроков в пати</label><select id="calc-party">${[1,2,3,4].map(n => `<option value="${n}" ${Number(c.party) === n ? "selected" : ""}>${n}</option>`).join("")}</select></div>
          <div class="calc-field"><label>Звёзд за забег</label><input type="number" id="calc-stars" min="0" max="45" value="${esc(c.stars)}"></div>
          <label class="track-row" style="margin-top:12px"><input type="checkbox" id="calc-firstclear" class="track-check" ${c.firstClear ? "checked" : ""}><div class="grow"><div class="nm">Первый клир этой сложности</div><div class="ds">+${D.mode.ticketsAscensionUnlock} Cogs один раз</div></div></label>
          <div class="small dim" style="margin-top:12px">Цена очка: ${B.levelCost.base} + ${B.levelCost.perLevel} за каждый следующий уровень. Максимум — ${B.maxLevel} очков.</div>
        </div>
        <div id="calc-results">${calcResults()}</div>
      </div>`;
  }
  /* ---------------------------------------------------------------- shop */
  function shopCostOf(type, x) {
    return type === "antique" ? Number(x.totalCost || 0) : Number(x.cost || 0);
  }
  function shopTargetPool(type, heroId, maxCost) {
    const cap = maxCost == null ? Infinity : maxCost;
    if (type === "souvenir") return D.souvenirs.filter(s => (s.main.includes(heroId) || s.flex.includes(heroId)) && Number(s.cost || 0) <= cap);
    if (type === "antique") return D.antiques.filter(a => a.heroes.includes(heroId) && Number(a.totalCost || 0) <= cap);
    return (H[heroId] ? H[heroId].items : []).filter(i => Number(i.cost || 0) <= cap);
  }
  function shopPick() {
    const c = state.shop;
    const hero = H[c.hero] || D.heroes[0];
    const round = D.mode.rounds.find(r => r.n === Number(c.round)) || D.mode.rounds[0];
    const maxCost = Number(round.shopMax) || 0;
    const all = shopTargetPool(c.targetType, hero.id, Infinity);
    let target = all.find(x => x.id === c.target) || all[0] || null;
    if (target) c.target = target.id;
    const pool = maxCost > 0 ? all.filter(x => shopCostOf(c.targetType, x) <= maxCost) : [];
    return {
      c, hero, round, maxCost, all, pool, target,
      slots: D.mode.shopSlots,
      available: !!(target && pool.some(x => x.id === target.id))
    };
  }
  function shopRerollCost(k, discount, bosses) {
    const m = D.mode, n = Math.max(0, k - 1);
    const base = m.rerollStart + (m.rerollBossStep || 75) * (Number(bosses) || 0) + m.rerollStep * n + m.rerollQuadratic * n * n;
    return Math.max(0, Math.ceil(base * (1 - (Number(discount) || 0) / 100)));
  }
  function shopEarliestRound(type, target) {
    const cost = shopCostOf(type, target);
    const r = D.mode.rounds.find(x => Number(x.shopMax || 0) >= cost && Number(x.shopMax || 0) > 0);
    return r ? r.n : null;
  }
  function shopResults() {
    const { c, hero, round, maxCost, all, pool, target, slots, available } = shopPick();
    if (!target) return `<div class="empty">Для выбранного героя нет целей этого типа.</div>`;
    const P = pool.length;
    const locked = Math.max(0, Math.min(slots - 1, Number(c.locked) || 0));
    const n = Math.max(0, Math.min(50, Number(c.rerolls) || 0));
    const free = Math.max(0, Math.min(n, Number(c.free) || 0));
    const disc = Math.max(0, Math.min(90, Number(c.discount) || 0));
    const bosses = Math.max(0, Math.min(4, Number(c.bosses) || 0));
    const drawsPer = Math.max(0, slots - locked);
    const pOne = P > 0 ? 1 / P : 0;
    const chance = k => (available && P > 0) ? 1 - Math.pow(1 - pOne, slots + Math.max(0, k) * drawsPer) : 0;
    const costAt = k => k <= free ? 0 : shopRerollCost(k - free, disc, bosses);
    let expected = 0, notSeen = 1 - chance(0);
    for (let k = 1; k <= 50; k++) {
      expected += notSeen * costAt(k);
      notSeen *= Math.pow(1 - pOne, drawsPer);
    }
    let cum = 0;
    const rows = [];
    for (let k = 0; k <= Math.max(10, n); k++) {
      const cost = k === 0 ? 0 : costAt(k);
      cum += cost;
      rows.push({ k, cost, cum, chance: chance(k) });
    }
    const need = pct => { for (let k = 0; k <= 100; k++) if (chance(k) * 100 >= pct) return k; return null; };
    const targetCost = shopCostOf(c.targetType, target);
    const earliest = shopEarliestRound(c.targetType, target);
    const typeName = c.targetType === "antique" ? "реликвия" : "предмет";
    const p0 = chance(0) * 100, pn = chance(n) * 100;
    const fmtPct = x => x >= 99.95 ? "100%" : x.toFixed(1) + "%";
    const poolCosts = {};
    pool.forEach(x => { const k = shopCostOf(c.targetType, x); poolCosts[k] = (poolCosts[k] || 0) + 1; });
    return `
      <div class="panel">
        <div class="split"><div class="row">${icon(target.icon || "")}<div><div style="font-weight:700">${esc(target.name)}</div><div class="small muted">${typeName} · ${num(targetCost)} золота · ${esc(hero.name)}</div></div></div><span class="badge ${available ? "green" : "red"}">${available ? "доступен" : "ещё не продаётся"}</span></div>
      </div>
      ${c.targetType === "antique" ? `<div class="note red" style="margin-top:12px"><b>Осторожно с готовыми реликвиями.</b> В <span class="mono">dark_carnival_game_mode.vdata</span> стоит <span class="mono">m_nShopMaxRelicOffers = 0</span> и вес антиквариата <span class="mono">×0.1</span>. Похоже, готовые реликвии либо не продаются в обычных слотах, либо продаются намного реже предметов. Расчёт ниже — верхняя оценка при равномерном пуле.</div>` : ""}
      ${!available ? `<div class="note red" style="margin-top:12px"><b>На этом раунде цели нет.</b> ${maxCost > 0 ? `Лавка продаёт предметы не дороже ${num(maxCost)} золота, а ${esc(target.name)} стоит ${num(targetCost)}.` : "В этом раунде магазина нет."} ${earliest ? `Цель появляется с раунда <b>${earliest}</b>.` : ""}</div>` : ""}
      <div class="grid g2" style="margin-top:12px">
        <div class="stat"><b>${P}</b><span>целей в пуле на этом раунде</span></div>
        <div class="stat"><b>${fmtPct(p0)}</b><span>шанс увидеть в одном магазине</span></div>
        <div class="stat"><b>${fmtPct(pn)}</b><span>шанс за ${n} реролл(ов)</span></div>
        <div class="stat"><b>${available ? num(Math.round(expected)) : "—"}</b><span>среднее золото до первого попадания</span></div>
      </div>
      <div class="pill-row" style="margin-top:12px">
        ${Object.entries(poolCosts).sort((a,b) => Number(a[0]) - Number(b[0])).map(([k,v]) => `<span class="badge">${num(k)}g: ${v}</span>`).join("")}
      </div>
      <div class="table-wrap" style="margin-top:14px"><table><thead><tr><th>Реролл</th><th>Цена</th><th>Всего золота</th><th>Шанс после</th></tr></thead><tbody>
        ${rows.map(r => `<tr class="${r.k === n ? "shop-current" : ""}"><td>${r.k === 0 ? "стартовый магазин" : r.k + (r.k <= free ? " · бесплатный" : "")}</td><td class="gold">${r.cost ? num(r.cost) : "0"}</td><td>${num(r.cum)}</td><td>${fmtPct(r.chance * 100)}</td></tr>`).join("")}
      </tbody></table></div>
      <div class="panel" style="margin-top:14px">
        <div class="small muted">Сколько рероллов нужно для шанса</div>
        <div class="pill-row" style="margin-top:8px">
          ${[50, 75, 90, 99].map(p => `<span class="badge gold">${p}% → ${need(p) == null ? ">100" : need(p)}</span>`).join("")}
        </div>
      </div>
      <div class="small dim" style="margin-top:12px">
        Модель: каждый слот магазина выбирается равномерно из пула выбранного типа; заблокированные слоты не рероллятся; бесплатные рероллы не повышают цену. Формула цены: ${D.mode.rerollStart} + ${D.mode.rerollBossStep || 75}×боссы + ${D.mode.rerollStep}×(k−1) + ${D.mode.rerollQuadratic}×(k−1)², со скидкой ${disc}%. В vdata есть дополнительные веса (антиквариат ×0.1, недоступное по золоту ×0.04, уже виденное ×0.5), но без точного алгоритма и золота игрока они здесь не применяются — это оценка, а не гарантия.
      </div>`;
  }
  function shopCalcUI() {
    const { c, hero, round, all, target, maxCost } = shopPick();
    const type = c.targetType === "antique" ? "antique" : "item";
    return `
      <div class="grid g2" style="align-items:start">
        <div class="card">
          <h3>Параметры</h3>
          <div class="calc-field wide"><label>Герой</label><select id="shop-hero">${D.heroes.map(h => `<option value="${h.id}" ${h.id === hero.id ? "selected" : ""}>${esc(h.name)}</option>`).join("")}</select></div>
          <div class="calc-field wide"><label>Раунд</label><select id="shop-round">${D.mode.rounds.map(r => `<option value="${r.n}" ${r.n === round.n ? "selected" : ""}>${esc(r.name)}${r.shopMax ? ` · ${num(r.shopMax)}g` : " · без лавки"}</option>`).join("")}</select></div>
          <div class="calc-field wide"><label>Что ищем</label><select id="shop-type"><option value="item" ${type === "item" ? "selected" : ""}>Обычный предмет</option><option value="antique" ${type === "antique" ? "selected" : ""}>Готовая реликвия</option></select></div>
          <div class="calc-field wide"><label>Цель</label><select id="shop-target">${all.map(x => { const cost = shopCostOf(type, x); const ok = maxCost > 0 && cost <= maxCost; return `<option value="${esc(x.id)}" ${x.id === (target && target.id) ? "selected" : ""}>${esc(x.name)} · ${num(cost)}g${ok ? "" : " · позже"}</option>`; }).join("")}</select></div>
          <div class="calc-field"><label>Рероллов</label><input type="number" id="shop-rerolls" min="0" max="50" value="${esc(c.rerolls)}"></div>
          <div class="calc-field"><label>Боссов пройдено</label><input type="number" id="shop-bosses" min="0" max="4" value="${esc(c.bosses)}"></div>
          <div class="calc-field"><label>Залочено слотов</label><input type="number" id="shop-locked" min="0" max="${Math.max(0, D.mode.shopSlots - 1)}" value="${esc(c.locked)}"></div>
          <div class="calc-field"><label>Бесплатных рероллов</label><input type="number" id="shop-free" min="0" max="6" value="${esc(c.free)}"></div>
          <div class="calc-field"><label>Скидка на реролл, %</label><input type="number" id="shop-discount" min="0" max="90" value="${esc(c.discount)}"></div>
          <div class="pill-row" style="margin-top:12px">
            <button class="chip" data-shopfree="2">Shopkeeper's Favor: 2</button>
            <button class="chip" data-shopfree="1">Благословение: 1</button>
            <button class="chip" data-shopfree="0">Сбросить</button>
          </div>
          <div class="small dim" style="margin-top:12px">Слотов в магазине: ${D.mode.shopSlots}. База реролла — ${D.mode.rerollStart}, плюс ${D.mode.rerollBossStep || 75} за каждого побеждённого босса, плюс ${D.mode.rerollStep} и квадратичный рост ${D.mode.rerollQuadratic} за каждый следующий реролл.</div>
        </div>
        <div id="shop-results">${shopResults()}</div>
      </div>`;
  }
  function viewSouvenirOdds() {
    const hero = H[state.shop.hero] || D.heroes[0];
    const exclusive = D.souvenirs.filter(s => s.main.includes(hero.id) && s.exclusive);
    const sharedMain = D.souvenirs.filter(s => s.main.includes(hero.id) && !s.exclusive);
    const flex = D.souvenirs.filter(s => s.flex.includes(hero.id));
    const pool = [...new Map([...exclusive, ...sharedMain, ...flex].map(s => [s.id, s])).values()];
    let target = pool.find(s => s.id === state.shop.souvenirTarget) || pool[0];
    if (target) state.shop.souvenirTarget = target.id;
    if (!target) return `<div class="empty">У этого героя нет сувениров.</div>`;
    const buckets = [
      { key: "exclusive", label: "Герой-эксклюзив", list: exclusive },
      { key: "shared", label: "Общий основной", list: sharedMain },
      { key: "flex", label: "Гибкий пул", list: flex }
    ];
    const hits = buckets.filter(b => b.list.some(s => s.id === target.id));
    const pDoor = 1 - hits.reduce((acc, b) => acc * (1 - 1 / Math.max(1, b.list.length)), 1);
    const ltoW = (D.mode.shopWeights && D.mode.shopWeights.ltoTypeWeights) || { Item: 65, Souvenir: 15, AugmentTool: 5, Shard: 15 };
    const ltoSum = Object.values(ltoW).reduce((a, b) => a + Number(b || 0), 0) || 100;
    const pLtoType = Number(ltoW.Souvenir || 0) / ltoSum;
    const pLto = pLtoType * (1 / Math.max(1, pool.length));
    const pCrumpy = (1 / 3) * (1 / Math.max(1, pool.length));
    const pShops = n => 1 - Math.pow(1 - pLto, n);
    const fmt = x => x >= 0.9995 ? "100%" : (x * 100).toFixed(2) + "%";
    return `
      <div class="grid g2" style="align-items:start">
        <div class="card">
          <h3>Параметры</h3>
          <div class="calc-field wide"><label>Герой</label><select id="shop-hero">${D.heroes.map(h => `<option value="${h.id}" ${h.id === hero.id ? "selected" : ""}>${esc(h.name)}</option>`).join("")}</select></div>
          <div class="calc-field wide"><label>Цель</label><select id="souv-odds-target">${pool.map(s => `<option value="${esc(s.id)}" ${s.id === target.id ? "selected" : ""}>${esc(sName(s))}${s.exclusive ? " · эксклюзив" : ""}</option>`).join("")}</select></div>
          <div class="small dim" style="margin-top:12px">Сувениры не продаются в обычных слотах магазина. Их источники — Door Prize, LTO-слот и Crumpy после боссов. Рероллы магазина на них не влияют.</div>
        </div>
        <div>
          <div class="panel">
            <div class="split"><div class="row">${icon(target.icon)}<div><div style="font-weight:700">${esc(sName(target))}</div><div class="small muted">${esc(TIER_RU[target.tier] || target.tier)}</div></div></div><span class="badge green">${pool.length} сувениров</span></div>
          </div>
          <div class="grid g2" style="margin-top:12px">
            <div class="stat"><b>${exclusive.length}</b><span>герой-эксклюзивов</span></div>
            <div class="stat"><b>${sharedMain.length}</b><span>общих main</span></div>
            <div class="stat"><b>${flex.length}</b><span>в гибком пуле</span></div>
            <div class="stat"><b>${fmt(pDoor)}</b><span>шанс в Door Prize</span></div>
          </div>
          <div class="table-wrap" style="margin-top:14px"><table><thead><tr><th>Источник</th><th>Шанс</th><th>Что это</th></tr></thead><tbody>
            <tr><td><b>Door Prize</b></td><td class="gold">${fmt(pDoor)}</td><td class="small">Одна карта из каждой корзины: эксклюзивы — ${exclusive.length}, общие main — ${sharedMain.length}, flex — ${flex.length}. Цель в: ${hits.map(b => b.label).join(", ") || "—"}.</td></tr>
            <tr><td><b>LTO в магазине</b></td><td class="gold">${fmt(pLto)}</td><td class="small">${(pLtoType * 100).toFixed(0)}% тип «сувенир» по карте весов (${Object.entries(ltoW).map(([k, v]) => `${k} ${v}`).join(" / ")}) × 1/${pool.length}. В vdata есть и поле 40% — точный приоритет не раскрыт.</td></tr>
            <tr><td><b>Crumpy после босса</b></td><td class="gold">${fmt(pCrumpy)}</td><td class="small">1 из 3 вариантов (сувенир / аугмент / обмен) × 1/${pool.length}.</td></tr>
            <tr><td><b>LTO за 5 магазинов</b></td><td class="gold">${fmt(pShops(5))}</td><td class="small">Если LTO обновляется каждый магазин.</td></tr>
            <tr><td><b>LTO за 10 магазинов</b></td><td class="gold">${fmt(pShops(10))}</td><td class="small">Верхняя оценка при тех же допущениях.</td></tr>
          </tbody></table></div>
          <div class="note" style="margin-top:12px"><b>Важно.</b> Door Prize даёт три карты: одну из герой-эксклюзивов, одну из общих main и одну из flex. Если цель есть в нескольких корзинах, шансы складываются. Точная процедура выбора карт в клиенте не раскрыта, поэтому это оценка.</div>
        </div>
      </div>`;
  }
  function viewShop() {
    const view = state.shop.shopView || "shop";
    return `
      <div class="chips" style="margin:16px 0">
        <button class="chip ${view === "shop" ? "active" : ""}" data-shopview="shop">Предметы и рероллы</button>
        <button class="chip ${view === "souvenir" ? "active" : ""}" data-shopview="souvenir">Сувениры (Door Prize)</button>
      </div>
      <p class="muted" style="margin-bottom:14px">Обычные слоты магазина крутятся за золото и рероллы. Сувениры приходят из отдельного выбора — Door Prize, LTO и Crumpy; на них рероллы не действуют.</p>
      ${view === "souvenir" ? viewSouvenirOdds() : shopCalcUI()}`;
  }

  /* ---------------------------------------------------------------- synergy */
  const STAT_FAMILIES = [
    { id: "levels", label: "Доп. уровни", re: /additional_levels|bonus_levels/i },
    { id: "cooldown", label: "Перезарядка", re: /cooldown|restore_time/i },
    { id: "mana_cost", label: "Стоимость маны", re: /manacost|mana_cost|AbilityManaCost/i },
    { id: "mana_regen", label: "Реген маны", re: /mana_regen/i },
    { id: "health_regen", label: "Реген здоровья", re: /health_regen|hp_regen/i },
    { id: "mana", label: "Мана", re: /max_mana|bonus_mana$|^mana$/i },
    { id: "health", label: "Здоровье", re: /health|max_hp|bonus_hp/i },
    { id: "damage", label: "Урон", re: /damage|dmg/i },
    { id: "attack_speed", label: "Скорость атаки", re: /attack_speed/i },
    { id: "move_speed", label: "Скорость передвижения", re: /move_?speed|movespeed/i },
    { id: "attack_range", label: "Дальность атаки", re: /attack_range|range_bonus/i },
    { id: "cast_range", label: "Дальность каста", re: /cast_range|castrange/i },
    { id: "radius", label: "Радиус / AoE", re: /radius|aoe|area/i },
    { id: "duration", label: "Длительность", re: /duration/i },
    { id: "armor", label: "Броня", re: /armor/i },
    { id: "evasion", label: "Уклонение", re: /evasion/i },
    { id: "crit", label: "Крит", re: /crit/i },
    { id: "lifesteal", label: "Вампиризм", re: /lifesteal/i },
    { id: "spell_amp", label: "Маг. усиление", re: /spell_amp|spell_amplification|spell_damage/i },
    { id: "status_resist", label: "Сопр. статусам", re: /status_resist/i },
    { id: "stats", label: "Атрибуты", re: /strength|agility|intellect|all_stats|primary_stat/i },
    { id: "charges", label: "Заряды", re: /charge/i }
  ];
  function statFamily(key) {
    for (const f of STAT_FAMILIES) if (f.re.test(key)) return f;
    return { id: "other:" + key, label: statLabel(key) };
  }
  function addFamily(map, key, value) {
    const fam = statFamily(key);
    if (!map.has(fam.id)) map.set(fam.id, { label: fam.label, entries: [] });
    const arr = map.get(fam.id).entries;
    if (!arr.some(e => e.key === key && e.value === String(value))) arr.push({ key, value: String(value) });
  }
  function itemFamilies(item, kind) {
    const map = new Map();
    Object.entries(item.values || {}).forEach(([k, v]) => addFamily(map, k, v));
    if (kind === "souvenir") (item.augments || []).forEach(g => Object.entries(g.stats || {}).forEach(([k, v]) => addFamily(map, k, v)));
    return map;
  }
  function familyValues(entries, max) {
    return entries.slice(0, max || 3).map(e => `${statLabel(e.key)}: ${e.value}`).join(" · ");
  }
  function synHeroItems(hero) {
    return [
      ...D.souvenirs.filter(s => s.main.includes(hero.id) || s.flex.includes(hero.id)).map(s => ({ kind: "souvenir", type: "Сувенир", id: s.id, name: sName(s), icon: s.icon, item: s })),
      ...D.antiques.filter(a => a.heroes.includes(hero.id)).map(a => ({ kind: "antique", type: "Реликвия", id: a.id, name: a.name, icon: a.icon, item: a }))
    ];
  }
  function relicOption(c) {
    const ant = A[c.id];
    const src = ant ? ant.icon : (D.icons[c.id] ? "assets/items/" + D.icons[c.id] : "");
    const sub = ant && ant.alternatives.length ? `<div class="syn-sub">${ant.alternatives.map(g => g.map(x => x.name).join(" / ")).join(" + ")}</div>` : "";
    return `<div class="syn-opt ${ant ? "antique" : ""}">${icon(src, "sm")}<div style="min-width:0"><div class="nm">${esc(c.name)}</div><div class="pr">${num(c.cost)}g</div>${sub}</div></div>`;
  }
  function relicCard(a) {
    const focus = state.syn.focus === a.id;
    const dim = state.syn.focus && !focus;
    const groups = a.alternatives.map(grp => `<div class="syn-group"><span class="syn-or">${a.alternatives.length > 1 ? "или" : "нужно"}</span><div class="syn-opts">${grp.map(relicOption).join("")}</div></div>`).join("");
    return `<div class="card syn-card ${focus ? "focus" : ""} ${dim ? "dim" : ""}">
      <button class="syn-final" data-synrelic="${esc(a.id)}">
        ${icon(a.icon)}
        <div style="min-width:0"><div class="nm">${esc(a.name)}</div><div class="ds">${CAT_RU[a.category] || a.category} · ${num(a.totalCost)}g${a.achievement ? " · достижение" : ""}</div></div>
        <span class="badge ${focus ? "gold" : "dim"}">${focus ? "фокус" : "показать"}</span>
      </button>
      <div class="syn-recipe">${groups}</div>
    </div>`;
  }
  function synRelics(hero) {
    let finals = D.antiques.filter(a => a.category === "final" && a.heroes.includes(hero.id));
    if (!finals.length) finals = D.antiques.filter(a => a.category === "final");
    finals = finals.slice().sort((a, b) => a.totalCost - b.totalCost || a.name.localeCompare(b.name));
    const usage = new Map();
    finals.forEach(f => f.alternatives.flat().forEach(c => {
      if (!usage.has(c.id)) usage.set(c.id, { name: c.name, cost: c.cost, icon: A[c.id] ? A[c.id].icon : (D.icons[c.id] ? "assets/items/" + D.icons[c.id] : ""), finals: [] });
      const u = usage.get(c.id);
      if (!u.finals.includes(f.name)) u.finals.push(f.name);
    }));
    const shared = [...usage.values()].filter(u => u.finals.length >= 2).sort((a, b) => b.finals.length - a.finals.length || a.name.localeCompare(b.name));
    return `
      <div class="grid g2" style="align-items:start">
        <div class="card"><h3>Как читать</h3><p class="muted">Слева — финальная реликвия, ниже — компоненты. «Или» означает выбор одного из вариантов; «+» между группами — нужны все группы. Мелким текстом под компонентом показаны предметы, из которых он сам крафтится.</p><div class="small dim">Финалов у героя: ${finals.length}. Рецепты взяты из <span class="mono">npc_items_custom.txt</span> и <span class="mono">npc_items_relics.txt</span>.</div></div>
        <div class="card"><h3>Общие компоненты</h3><p class="muted">Предметы, которые нужны сразу нескольким финальным реликвиям героя. Их стоит покупать заранее — они не пропадут.</p><div class="syn-shared">${shared.length ? shared.map(u => `<div class="syn-shared-row">${icon(u.icon, "sm")}<div class="grow"><div class="nm">${esc(u.name)} <span class="badge gold">×${u.finals.length}</span></div><div class="ds">${u.finals.map(esc).join(" · ")}</div></div><span class="cost">${num(u.cost)}g</span></div>`).join("") : '<div class="small dim">Общих компонентов нет.</div>'}</div></div>
      </div>
      <div class="syn-grid" style="margin-top:14px">${finals.map(relicCard).join("")}</div>`;
  }
  function synStats(hero) {
    const items = synHeroItems(hero);
    const groups = new Map();
    items.forEach(it => {
      itemFamilies(it.item, it.kind).forEach((fam, id) => {
        if (!groups.has(id)) groups.set(id, { label: fam.label, items: [] });
        groups.get(id).items.push({ ...it, entries: fam.entries });
      });
    });
    const rows = [...groups.entries()].filter(([, g]) => g.items.length >= 2).sort((a, b) => b[1].items.length - a[1].items.length || a[1].label.localeCompare(b[1].label));
    return `
      <div class="note" style="margin-bottom:14px"><b>Что это.</b> Пересечения по семействам статов между сувенирами и реликвиями героя. Например, если и сувенир, и реликвия дают скорость атаки, они попадут в одну группу. Это карта «что проверить», а не гарантия, что бонусы складываются: часть ключей — разные параметры.</div>
      <div class="grid g2">${rows.map(([id, g]) => `<div class="card fam-card"><div class="split"><h3>${esc(g.label)}</h3><span class="badge gold">${g.items.length} источников</span></div><div class="list">${g.items.slice(0, 10).map(it => `<div class="list-row">${icon(it.icon, "sm")}<div class="grow"><div class="nm">${esc(it.name)} <span class="badge dim">${it.type}</span></div><div class="ds">${esc(familyValues(it.entries, 3))}</div></div></div>`).join("")}</div>${g.items.length > 10 ? `<div class="small dim" style="margin-top:6px">и ещё ${g.items.length - 10}</div>` : ""}</div>`).join("") || '<div class="empty">Пересечений не найдено.</div>'}</div>`;
  }
  function synAbilities(hero) {
    const augs = D.abilityAugments[hero.id] || [];
    const byAbility = {};
    augs.forEach(a => {
      const key = a.abilityName;
      if (!byAbility[key]) byAbility[key] = { name: key, id: a.abilityId, fams: new Map(), stats: [] };
      const g = byAbility[key];
      a.stats.forEach(st => {
        addFamily(g.fams, st.key, st.value);
        if (!g.stats.some(x => x.key === st.key && x.value === st.value)) g.stats.push({ key: st.key, value: st.value });
      });
    });
    const souvenirs = D.souvenirs.filter(s => s.main.includes(hero.id) || s.flex.includes(hero.id));
    const souvFams = souvenirs.map(s => ({ s, fams: itemFamilies(s, "souvenir") }));
    const list = Object.values(byAbility).map(g => {
      const famIds = new Set(g.fams.keys());
      const matches = souvFams.map(x => ({
        s: x.s,
        shared: [...x.fams.keys()].filter(id => famIds.has(id)).map(id => x.fams.get(id).label)
      })).filter(x => x.shared.length).sort((a, b) => b.shared.length - a.shared.length || a.s.name.localeCompare(b.s.name));
      return { ...g, matches };
    }).sort((a, b) => b.matches.length - a.matches.length || a.name.localeCompare(b.name));
    return `
      <div class="note" style="margin-bottom:14px"><b>Что это.</b> Для каждой способности собраны статы, которые могут менять её аугменты, и сувениры героя, которые трогают те же семейства статов. Совпадение — повод проверить связку в игре, а не доказанный множитель.</div>
      <div class="grid g2">${list.map(g => `<div class="card"><div class="split"><h3>${esc(g.name)}</h3><span class="badge ${g.matches.length ? "green" : "dim"}">${g.matches.length} сувениров</span></div><div class="pill-row" style="margin:4px 0 8px">${[...new Set([...g.fams.values()].map(f => f.label))].map(l => `<span class="tag">${esc(l)}</span>`).join("")}</div><div class="small muted">Аугменты: ${esc(g.stats.map(s => statLabel(s.key)).filter((x, i, arr) => arr.indexOf(x) === i).join(" · "))}</div>${g.matches.length ? `<div class="list" style="margin-top:8px">${g.matches.slice(0, 8).map(m => `<a class="list-row" href="#/souvenir/${slug(m.s.id)}">${icon(m.s.icon, "sm")}<div class="grow"><div class="nm">${esc(sName(m.s))}</div><div class="ds">${esc(m.shared.join(" · "))}</div></div></a>`).join("")}</div>` : '<div class="small dim" style="margin-top:8px">Сувениров с пересечением нет.</div>'}</div>`).join("") || '<div class="empty">Для этого героя нет аугментов способностей.</div>'}</div>`;
  }
  function viewSyn() {
    const hero = H[state.syn.hero] || D.heroes[0];
    const mode = state.syn.mode || "relics";
    return `
      <h1>Синергии</h1>
      <p class="muted">Инструмент для уже играющих: рецепты реликвий, пересечения статов и связки сувениров со способностями. Выберите героя и режим.</p>
      <div class="chips" style="margin:16px 0">
        <button class="chip ${mode === "relics" ? "active" : ""}" data-synmode="relics">Древо реликвий</button>
        <button class="chip ${mode === "stats" ? "active" : ""}" data-synmode="stats">Пересечения статов</button>
        <button class="chip ${mode === "abilities" ? "active" : ""}" data-synmode="abilities">Способности и сувениры</button>
      </div>
      <div class="controls">
        <select id="syn-hero">${D.heroes.map(h => `<option value="${h.id}" ${h.id === hero.id ? "selected" : ""}>${esc(h.name)}</option>`).join("")}</select>
        <span class="badge gold">${esc(hero.name)}</span>
      </div>
      ${mode === "stats" ? synStats(hero) : mode === "abilities" ? synAbilities(hero) : synRelics(hero)}`;
  }

  function viewTools() {
    return `
      <h1>Инструменты</h1>
      <p class="muted">Трекер коллекции, калькулятор шестерёнок, шансы магазина, карта синергий и список абузов. Всё считается локально в браузере.</p>
      <div class="chips" style="margin:16px 0">
        <button class="chip ${state.toolsTab === "collection" ? "active" : ""}" data-toolstab="collection">Коллекция</button>
        <button class="chip ${state.toolsTab === "calc" ? "active" : ""}" data-toolstab="calc">Калькулятор Cogs</button>
        <button class="chip ${state.toolsTab === "shop" ? "active" : ""}" data-toolstab="shop">Магазин и рероллы</button>
        <button class="chip ${state.toolsTab === "synergy" ? "active" : ""}" data-toolstab="synergy">Синергии</button>
        <button class="chip ${state.toolsTab === "exploits" ? "active" : ""}" data-toolstab="exploits">Абузы</button>
      </div>
      ${state.toolsTab === "calc" ? viewCalc() : state.toolsTab === "shop" ? viewShop() : state.toolsTab === "synergy" ? viewSyn() : state.toolsTab === "exploits" ? viewExploits() : viewTracker()}
    `;
  }

  function viewExploits() {
    const E = window.EXPLOITS || { build: D.meta.build, updated: D.meta.generated, items: [] };
    const active = E.items.filter(x => x.status === "works");
    const likely = E.items.filter(x => x.status === "likely");
    const closed = E.items.filter(x => x.status === "fixed");
    const statusLabel = st => st === "works" ? "Работает" : st === "likely" ? "Возможно закрыт" : "Закрыто";
    const statusClass = st => st === "works" ? "green" : st === "likely" ? "gold" : "red";
    const statusMeta = x => x.status === "works" ? "билд " + esc(x.build || E.build)
      : x.status === "likely" ? "не подтверждено · билд " + esc(x.build || E.build)
      : "фикс: " + esc(x.fixedIn || "—");
    const card = x => `
      <div class="card">
        <div class="split"><h3>${esc(x.title)}</h3><span class="badge ${statusClass(x.status)}">${statusLabel(x.status)}</span></div>
        <div class="pill-row" style="margin:8px 0">
          <span class="badge purple">${esc(x.kind)}</span>
          <span class="badge dim">с ${esc(x.since)}</span>
          <span class="badge dim">${statusMeta(x)}</span>
        </div>
        <p class="muted" style="margin:8px 0">${esc(x.summary)}</p>
        <div class="small" style="margin-top:6px"><b>Что даёт:</b> ${esc(x.effect)}</div>
        <div class="small" style="margin-top:6px"><b>Риск:</b> ${esc(x.risk)}</div>
        ${(x.matches || []).length ? `<div class="small dim" style="margin-top:6px">Матчи: ${x.matches.map(m => `<span class="mono">${esc(m)}</span>`).join(", ")}</div>` : ""}
        ${(x.sources || []).length ? `<div class="small dim" style="margin-top:6px">Источники: ${x.sources.map(s => `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.label)}</a>`).join(" · ")}</div>` : ""}
      </div>`;
    return `
      <p class="muted">Список собран по публичным репортам Valve и файлам сборки. Проверено на build <b>${esc(E.build)}</b>, ${esc(E.updated)}. Это не пошаговые инструкции: часть механик описана по данным игры и может быть закрыта хотфиксом в любой момент.</p>
      ${sectionHead("Работают сейчас", active.length + " шт.")}
      ${active.length ? `<div class="grid g2">${active.map(card).join("")}</div>` : '<div class="empty">Открытых абузов нет.</div>'}
      ${likely.length ? sectionHead("Не подтверждено", likely.length + " шт.") + `<div class="grid g2">${likely.map(card).join("")}</div>` : ""}
      ${sectionHead("Уже закрыто", closed.length + " шт.")}
      <div class="grid g2">${closed.map(card).join("")}</div>
      <div class="note red" style="margin-top:14px"><b>Осторожно.</b> Абузы из первого блока — баги, а не механики. Даже если фикса ещё нет, за них возможны откат прогресса и санкции; побочный эффект вроде AFK-кика прилетает всей пати. Блок «Не подтверждено» — механики, которые могли закрыть хотфиксом, но официального подтверждения нет: проверяй в игре.</div>
    `;
  }

  function viewAbout() {
    const c = D.meta.counts;
    return `
      <h1>О данных</h1>
      <p class="muted">Вики собрана локально из установленной Dota 2 (build ${esc(D.meta.build)}, патч ${esc(D.meta.patch)}) и зеркала GameTracking-Dota2. Никаких внешних API в рантайме: страница работает офлайн.</p>
      <div class="grid g3">
        <div class="stat"><b>${c.heroes}</b><span>героев</span></div>
        <div class="stat"><b>${c.antiques}</b><span>реликвий</span></div>
        <div class="stat"><b>${c.souvenirs}</b><span>сувениров</span></div>
        <div class="stat"><b>${c.abilityAugments}</b><span>аугментов способностей</span></div>
        <div class="stat"><b>${c.souvenirAugments}</b><span>аугментов сувениров</span></div>
        <div class="stat"><b>${c.blessings}</b><span>благословений</span></div>
      </div>
      ${sectionHead("Источники", "Файлы, из которых собраны данные")}
      <div class="table-wrap"><table><thead><tr><th>Файл</th><th>Что взято</th></tr></thead><tbody>
        <tr><td class="mono">scripts/dark_carnival_game_mode_achievements.vdata</td><td>достижения, условия, ID</td></tr>
        <tr><td class="mono">scripts/dark_carnival_game_mode_encounters.vdata</td><td>комнаты, боссы, секретная арена</td></tr>
        <tr><td class="mono">scripts/events/dark_carnival.eventdef</td><td>точные награды за достижения</td></tr>
        <tr><td class="mono">scripts/dark_carnival_game_mode_item_pool.vdata</td><td>пулы предметов, реликвий и сувениров по героям</td></tr>
        <tr><td class="mono">scripts/events/dark_carnival/blessings.vdata</td><td>мета-древо, цены, герои за шестерёнки</td></tr>
        <tr><td class="mono">scripts/dark_carnival_game_mode.vdata</td><td>раунды, экономика, сложности, веса магазина</td></tr>
        <tr><td class="mono">dota_addons/dark_carnival/scripts/npc/npc_items_custom.txt</td><td>реликвии и рецепты</td></tr>
        <tr><td class="mono">dota_addons/dark_carnival/scripts/npc/npc_items_relics.txt</td><td>сувениры и их эффекты</td></tr>
        <tr><td class="mono">dota_addons/dark_carnival/scripts/npc/npc_items_affixes.txt</td><td>аугменты способностей</td></tr>
        <tr><td class="mono">dota_addons/dark_carnival/scripts/npc/npc_items_souvenir_affixes.txt</td><td>аугменты сувениров</td></tr>
        <tr><td class="mono">dota_addons/dark_carnival/resource/addon_english.txt</td><td>названия и описания новых предметов</td></tr>
        <tr><td class="mono">resource/localization/dark_carnival_game_mode_*.txt</td><td>русские и английские тексты</td></tr>
      </tbody></table></div>
      ${sectionHead("Ограничения", "Что стоит знать")}
      <div class="note red"><b>Секрет Аганима.</b> Арена появляется только на Insanity и только если забегу выпал скрытый раунд (Insanity 5+, шанс 25%). Если скрытый раунд выпал, Rubick после первой комнаты приходит гарантированно (100%), а не с шансом 25%. Точные цифры босса могут масштабироваться сложностью; в вики указаны базовые значения из клиента и датамайна.</div>
      <div class="note"><b>Переводы.</b> Русская локализация неполная: если строки нет, используется английская. Названия предметов и способностей оставлены как в игре.</div>
      <div class="note purple"><b>Иконки.</b> Иконки извлечены из локального VPK и сконвертированы в PNG. Khanda использует иконку <span class="mono">angels_demise</span> из своего <span class="mono">AbilityTextureName</span>.</div>
      <div class="note"><b>Luck.</b> Точная формула атрибута <span class="mono">EDarkCarnivalGameModeAttribute_Luck</span> в клиентских файлах не раскрыта. Известны только значения узлов (+36 Luck суммарно) и отдельные механики: удвоение шанса легендарной примочки и дополнительный предмет с аугментом.</div>
      <div class="note"><b>Два сувенира</b> (<span class="mono">monkeys_paw</span>, <span class="mono">riftshadow_crystal</span>) есть в определениях, но не входят ни в один пул героев; они помечены как «Не в пулах».</div>
      <p class="small dim" style="margin-top:20px">Сгенерировано: ${esc(D.meta.generated)}. Если Valve выпустит хотфикс — данные нужно перегенерировать из новой сборки.</p>
    `;
  }

  /* ---------------------------------------------------------------- router */
  function route(opts) {
    const active = document.activeElement;
    const activeId = active && active.id;
    const selStart = active && typeof active.selectionStart === "number" ? active.selectionStart : null;
    const raw = (location.hash || "#/overview").replace(/^#\/?/, "");
    const [view, ...rest] = raw.split("/");
    state.view = view || "overview";
    state.id = rest.length ? decodeURIComponent(rest.join("/")) : null;
    let html = "";
    switch (state.view) {
      case "overview": html = viewOverview(); break;
      case "achievements": html = viewAchievements(); break;
      case "heroes": html = viewHeroes(); break;
      case "hero": html = viewHero(state.id); break;
      case "antiques": html = viewAntiques(); break;
      case "antique": html = viewAntique(state.id); break;
      case "souvenirs": html = viewSouvenirs(); break;
      case "souvenir": html = viewSouvenir(state.id); break;
      case "augments": html = viewAugments(); break;
      case "blessings": html = viewBlessings(); break;
      case "rounds": html = viewRounds(); break;
      case "npcs": html = viewNpcs(); break;
      case "tools": html = viewTools(); break;
      case "about": html = viewAbout(); break;
      default: html = `<div class="empty">Страница не найдена. <a href="#/overview">На главную</a></div>`;
    }
    $("#view").innerHTML = html;
    renderNav();
    bindView();
    if (activeId) {
      const el = document.getElementById(activeId);
      if (el) {
        el.focus({ preventScroll: true });
        if (selStart != null && typeof el.setSelectionRange === "function") {
          try { el.setSelectionRange(selStart, selStart); } catch (e) {}
        }
      }
    }
    if (!opts || !opts.keepScroll) window.scrollTo({ top: 0, behavior: "instant" in window ? "instant" : "auto" });
    $("#sidebar").classList.remove("open");
  }

  /* ---------------------------------------------------------------- bindings */
  function bindView() {
    const v = state.view;
    if (v === "achievements") {
      $$("[data-achfilter]").forEach(el => el.onclick = () => { state.achFilter = el.dataset.achfilter; route({keepScroll:true}); });
      const inp = $("#ach-search"); if (inp) inp.oninput = e => { state.achSearch = e.target.value; route({keepScroll:true}); };
    }
    if (v === "heroes") {
      const bind = (id, key) => { const el = $(id); if (el) el.oninput = el.onchange = e => { state[key] = e.target.value; route({keepScroll:true}); }; };
      bind("#hero-search", "heroSearch"); bind("#hero-attr", "heroAttr"); bind("#hero-status", "heroStatus"); bind("#hero-role", "heroRole");
    }
    if (v === "antiques") {
      const bind = (id, key) => { const el = $(id); if (el) el.oninput = el.onchange = e => { state[key] = e.target.value; route({keepScroll:true}); }; };
      bind("#ant-search", "antSearch"); bind("#ant-hero", "antHero"); bind("#ant-cat", "antCat");
    }
    if (v === "souvenirs") {
      const bind = (id, key) => { const el = $(id); if (el) el.oninput = el.onchange = e => { state[key] = e.target.value; route({keepScroll:true}); }; };
      bind("#souv-search", "souvSearch"); bind("#souv-hero", "souvHero"); bind("#souv-tier", "souvTier");
      const risk = $("[data-riskfilter]");
      if (risk) risk.onclick = () => { state.souvTier = state.souvTier === "risk" ? "" : "risk"; route({ keepScroll: true }); };
    }
    if (v === "augments") {
      const sel = $("#aug-hero"); if (sel) sel.onchange = e => { state.augHero = e.target.value; route({keepScroll:true}); };
      const inp = $("#aug-search"); if (inp) inp.oninput = e => { state.augSearch = e.target.value; route({keepScroll:true}); };
    }
    if (v === "blessings") {
      $$("[data-bkey]").forEach(el => el.onclick = () => {
        state.blessSel = el.dataset.bkey;
        const box = $("#bless-detail"); if (box) box.innerHTML = blessDetail(state.blessSel);
        $$("[data-bkey]").forEach(x => x.classList.toggle("active", x.dataset.bkey === state.blessSel));
      });
    }
    if (v === "tools") {
      $$("[data-toolstab]").forEach(el => el.onclick = () => { state.toolsTab = el.dataset.toolstab; route({ keepScroll: true }); });
      $$("[data-trackcat]").forEach(el => el.onclick = () => { state.trackerCat = el.dataset.trackcat; state.trackerSearch = ""; route({ keepScroll: true }); });
      const search = $("#track-search");
      if (search) search.oninput = e => { state.trackerSearch = e.target.value; route({ keepScroll: true }); };
      $$(".track-check[data-cat]").forEach(el => el.onchange = () => {
        const cat = el.dataset.cat, id = el.dataset.id;
        if (el.checked) TRACKER[cat][id] = true; else delete TRACKER[cat][id];
        saveTracker();
        const row = el.closest(".track-row");
        if (row) row.classList.toggle("done", el.checked);
        updateTrackerUI();
      });
      $$("[data-trackreset]").forEach(el => el.onclick = () => {
        const cat = el.dataset.trackreset;
        if (cat === "all") {
          ["souvenirs", "antiques", "achievements", "heroes"].forEach(c => TRACKER[c] = {});
        } else {
          TRACKER[cat] = {};
        }
        saveTracker();
        route({ keepScroll: true });
      });
      const bindCalc = (id, key, prop = "value") => {
        const el = $(id);
        if (!el) return;
        const ev = el.tagName === "SELECT" ? "onchange" : "oninput";
        el[ev] = () => {
          state.calc[key] = prop === "checked" ? el.checked : el.value;
          saveCalc();
          const box = $("#calc-results"); if (box) box.innerHTML = calcResults();
        };
      };
      bindCalc("#calc-level", "level");
      bindCalc("#calc-cogs", "cogs");
      bindCalc("#calc-difficulty", "difficulty");
      bindCalc("#calc-party", "party");
      bindCalc("#calc-stars", "stars");
      bindCalc("#calc-firstclear", "firstClear", "checked");
      const bindShopSelect = (id, key, resetTarget) => {
        const el = $(id);
        if (!el) return;
        el.onchange = () => {
          state.shop[key] = el.value;
          if (resetTarget) state.shop.target = "";
          route({ keepScroll: true });
        };
      };
      bindShopSelect("#shop-hero", "hero", true);
      bindShopSelect("#shop-type", "targetType", true);
      bindShopSelect("#shop-round", "round", false);
      bindShopSelect("#shop-target", "target", false);
      const bindShopNum = (id, key) => {
        const el = $(id);
        if (!el) return;
        el.oninput = () => {
          state.shop[key] = el.value;
          const box = $("#shop-results"); if (box) box.innerHTML = shopResults();
        };
      };
      bindShopNum("#shop-rerolls", "rerolls");
      bindShopNum("#shop-bosses", "bosses");
      bindShopNum("#shop-locked", "locked");
      bindShopNum("#shop-free", "free");
      bindShopNum("#shop-discount", "discount");
      $$("[data-shopfree]").forEach(el => el.onclick = () => {
        state.shop.free = el.dataset.shopfree;
        route({ keepScroll: true });
      });
      $$("[data-shopview]").forEach(el => el.onclick = () => {
        state.shop.shopView = el.dataset.shopview;
        route({ keepScroll: true });
      });
      const souvOddsTarget = $("#souv-odds-target");
      if (souvOddsTarget) souvOddsTarget.onchange = () => {
        state.shop.souvenirTarget = souvOddsTarget.value;
        route({ keepScroll: true });
      };
      $$("[data-synmode]").forEach(el => el.onclick = () => {
        state.syn.mode = el.dataset.synmode;
        state.syn.focus = "";
        route({ keepScroll: true });
      });
      const synHero = $("#syn-hero");
      if (synHero) synHero.onchange = () => {
        state.syn.hero = synHero.value;
        state.syn.focus = "";
        route({ keepScroll: true });
      };
      $$("[data-synrelic]").forEach(el => el.onclick = () => {
        state.syn.focus = state.syn.focus === el.dataset.synrelic ? "" : el.dataset.synrelic;
        route({ keepScroll: true });
      });
    }
  }

  /* ---------------------------------------------------------------- global events */
  function init() {
    buildSearch();
    renderNav();
    $("#search").addEventListener("input", e => doSearch(e.target.value));
    $("#search").addEventListener("focus", e => { if (e.target.value.trim().length >= 2) doSearch(e.target.value); });
    document.addEventListener("click", e => {
      if (!e.target.closest(".search-wrap")) $("#search-results").classList.remove("show");
      const sr = e.target.closest(".sr-item");
      if (sr && sr.dataset.url) { location.hash = sr.dataset.url; $("#search-results").classList.remove("show"); $("#search").value = ""; }
    });
    $("#menu-btn").onclick = () => $("#sidebar").classList.toggle("open");
    $("#scroll-top").onclick = () => window.scrollTo({ top: 0, behavior: "smooth" });
    window.addEventListener("scroll", () => $("#scroll-top").classList.toggle("show", window.scrollY > 500));
    window.addEventListener("hashchange", route);
    route();
  }
  document.addEventListener("DOMContentLoaded", init);
})();



