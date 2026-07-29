/* ===================== 灵感boom · 交互逻辑 ===================== */
(function () {
  "use strict";

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  /* ---------- 本地存储 ---------- */
  const KEY = "linganboom_v1";
  let DB = load();
  function load() {
    try {
      const d = JSON.parse(localStorage.getItem(KEY));
      if (d && d.inspirations) return d;
    } catch (e) {}
    return { inspirations: [], materials: [], creations: [] };
  }
  function save() { localStorage.setItem(KEY, JSON.stringify(DB)); }

  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const now = () => new Date();
  const fmt = (d) => {
    d = new Date(d);
    const p = (n) => String(n).padStart(2, "0");
    return `${d.getMonth() + 1}月${d.getDate()}日 ${p(d.getHours())}:${p(d.getMinutes())}`;
  };
  const ymd = (d) => { d = new Date(d); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

  /* ---------- 提示 ---------- */
  let toastTimer;
  function toast(msg) {
    const t = $("#toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove("show"), 1800);
  }

  /* ---------- 封面 boom 动效 ---------- */
  $("#boomMark").addEventListener("click", () => {
    const sparks = $$(".spark");
    sparks.forEach((s) => { s.style.animation = "none"; void s.offsetWidth; s.style.animation = ""; });
    toast("💥 灵感砰地炸开啦！");
  });
  $("#enterBtn").addEventListener("click", () => {
    $("#cover").classList.add("hidden");
    $("#app").classList.remove("hidden");
    renderAll();
  });

  /* ---------- 顶部时间显示 ---------- */
  function tickClock() {
    const d = now();
    const p = (n) => String(n).padStart(2, "0");
    const t = `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
    $("#clockTime").textContent = t;
    $("#clockBig").textContent = t;
    $("#clockDate").textContent = `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日 ${"日一二三四五六"[d.getDay()]}曜日`;
    $("#calDate").textContent = `${d.getMonth() + 1}/${d.getDate()}`;
  }
  setInterval(tickClock, 1000); tickClock();

  /* ---------- 弹层 ---------- */
  function openModal(id) { $("#" + id).classList.remove("hidden"); }
  function closeModal(id) { $("#" + id).classList.add("hidden"); }
  $$("[data-close]").forEach((b) => b.addEventListener("click", () => closeModal(b.dataset.close)));
  $$(".modal-mask").forEach((m) => m.addEventListener("click", (e) => { if (e.target === m) m.classList.add("hidden"); }));
  $("#calBtn").addEventListener("click", () => { openModal("calModal"); renderCalendar(); });
  $("#clockBtn").addEventListener("click", () => { openModal("timeModal"); });

  /* ---------- 日历 ---------- */
  let calY, calM;
  function renderCalendar() {
    const d = now();
    calY = calY ?? d.getFullYear();
    calM = calM ?? d.getMonth();
    $("#calMonthLabel").textContent = `${calY}年 ${calM + 1}月`;
    const grid = $("#calGrid"); grid.innerHTML = "";
    const first = new Date(calY, calM, 1).getDay();
    const days = new Date(calY, calM + 1, 0).getDate();
    const prevDays = new Date(calY, calM, 0).getDate();
    const today = ymd(d);
    const inspDays = new Set(DB.inspirations.map((i) => ymd(i.time)));

    for (let i = first - 1; i >= 0; i--) {
      const el = document.createElement("div"); el.className = "day muted"; el.textContent = prevDays - i; grid.appendChild(el);
    }
    for (let day = 1; day <= days; day++) {
      const el = document.createElement("div"); el.className = "day"; el.textContent = day;
      const key = `${calY}-${String(calM + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      if (key === today) el.classList.add("today");
      if (inspDays.has(key)) { el.classList.add("has"); el.addEventListener("click", () => showDay(key)); }
      grid.appendChild(el);
    }
    const tail = (first + days) % 7;
    for (let i = 1; i <= (tail ? 7 - tail : 0); i++) {
      const el = document.createElement("div"); el.className = "day muted"; el.textContent = i; grid.appendChild(el);
    }
    $("#calEvents").innerHTML = '<div style="color:var(--ink-soft);font-size:13px">💡 点亮的日期，都是有灵感炸开的好日子～</div>';
  }
  function showDay(key) {
    const list = DB.inspirations.filter((i) => ymd(i.time) === key);
    const box = $("#calEvents");
    if (!list.length) { box.innerHTML = `<div class="ev">这一天还没有记录灵感哦</div>`; return; }
    box.innerHTML = `<div style="margin-bottom:6px">📌 ${key} 的灵感（${list.length}条）</div>` +
      list.map((i) => `<div class="ev">${i.tag} ${i.text.slice(0, 30)}${i.text.length > 30 ? "…" : ""}</div>`).join("");
  }
  $("#calPrev").addEventListener("click", () => { calM--; if (calM < 0) { calM = 11; calY--; } renderCalendar(); });
  $("#calNext").addEventListener("click", () => { calM++; if (calM > 11) { calM = 0; calY++; } renderCalendar(); });

  /* ---------- 番茄计时 ---------- */
  let timer = { total: 25 * 60, left: 25 * 60, id: null, min: 25 };
  function timerRender() {
    const m = Math.floor(timer.left / 60), s = timer.left % 60;
    $("#timerDisplay").textContent = `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }
  $("#timerStart").addEventListener("click", () => {
    if (timer.id) { clearInterval(timer.id); timer.id = null; $("#timerStart").textContent = "开始"; return; }
    $("#timerStart").textContent = "暂停";
    timer.id = setInterval(() => {
      timer.left--;
      timerRender();
      if (timer.left <= 0) { clearInterval(timer.id); timer.id = null; $("#timerStart").textContent = "开始"; toast("🍅 专注完成，灵感该爆发啦！"); timer.left = timer.total; timerRender(); }
    }, 1000);
  });
  $("#timerReset").addEventListener("click", () => { clearInterval(timer.id); timer.id = null; $("#timerStart").textContent = "开始"; timer.left = timer.total; timerRender(); });
  $$(".mode-btn").forEach((b) => b.addEventListener("click", () => {
    $$(".mode-btn").forEach((x) => x.classList.remove("on")); b.classList.add("on");
    clearInterval(timer.id); timer.id = null; $("#timerStart").textContent = "开始";
    timer.min = +b.dataset.min; timer.total = timer.min * 60; timer.left = timer.total; timerRender();
  }));

  /* ===================== 左侧任务栏切换 ===================== */
  const panels = {
    inspire: renderInspire,
    sew: renderSew,
    create: renderCreate,
    result: renderResult,
  };
  $$(".nav-item").forEach((b) => b.addEventListener("click", () => {
    $$(".nav-item").forEach((x) => x.classList.remove("active"));
    b.classList.add("active");
    panels[b.dataset.tab]();
    $("#content").scrollTop = 0;
  }));

  const TAGS = ["🌟闪现", "🤔困惑", "😊开心", "💭梦境", "🔥热血", "🌙安静"];

  function renderAll() { panels[$(".nav-item.active").dataset.tab](); }

  /* ---------- 灵感台 ---------- */
  let selTag = TAGS[0];
  function renderInspire() {
    const c = $("#content");
    const list = [...DB.inspirations].sort((a, b) => new Date(b.time) - new Date(a.time));
    c.innerHTML = `
      <div class="panel">
        <div class="panel-head">
          <h2 class="panel-title">💡 灵感台</h2>
          <p class="panel-desc">灵感说来就来，砰地一下赶紧记下来！</p>
        </div>
        <div class="input-card">
          <textarea id="inspText" rows="3" placeholder="此刻冒出的灵感是……（写下来就不会跑掉啦）"></textarea>
          <div class="tag-row" id="tagRow">
            ${TAGS.map((t) => `<span class="tag-pick ${t === selTag ? "on" : ""}" data-tag="${t}">${t}</span>`).join("")}
          </div>
          <button class="primary-btn" id="inspAdd">✨ 收下这个灵感</button>
        </div>
        <div class="card-list" id="inspList">
          ${list.length ? list.map(ideaCard).join("") : emptyBox("💡", "还没有灵感炸开哦，快去捕捉第一个吧！")}
        </div>
      </div>`;
    $$("#tagRow .tag-pick").forEach((t) => t.addEventListener("click", () => {
      $$("#tagRow .tag-pick").forEach((x) => x.classList.remove("on")); t.classList.add("on"); selTag = t.dataset.tag;
    }));
    $("#inspAdd").addEventListener("click", () => {
      const v = $("#inspText").value.trim();
      if (!v) { toast("先写点什么吧～"); return; }
      DB.inspirations.push({ id: uid(), text: v, tag: selTag, time: now().toISOString() });
      save(); renderInspire(); toast("💥 灵感已收下！");
    });
    bindIdeaActions();
  }

  function ideaCard(i) {
    return `<div class="idea-card" data-id="${i.id}">
      <div class="idea-text">${escapeHtml(i.text)}</div>
      <div class="idea-meta">
        <span class="idea-tag">${i.tag}</span>
        <span class="idea-time">${fmt(i.time)}</span>
      </div>
      <div class="card-actions">
        <button class="mini-btn" data-act="sew">🧵 缝资料</button>
        <button class="mini-btn" data-act="create">🎨 去创作</button>
        <button class="mini-btn danger" data-act="del">🗑 删掉</button>
      </div>
    </div>`;
  }
  function bindIdeaActions() {
    $$(".idea-card").forEach((card) => {
      const id = card.dataset.id;
      card.querySelectorAll("[data-act]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const act = btn.dataset.act;
          if (act === "del") {
            DB.inspirations = DB.inspirations.filter((x) => x.id !== id);
            DB.materials = DB.materials.filter((x) => x.inspirationId !== id);
            DB.creations = DB.creations.filter((x) => x.inspirationId !== id);
            save(); renderInspire(); toast("灵感已收走～");
          } else if (act === "sew") {
            $$(".nav-item").forEach((x) => x.classList.remove("active"));
            $('.nav-item[data-tab="sew"]').classList.add("active"); renderSew(id);
          } else if (act === "create") {
            $$(".nav-item").forEach((x) => x.classList.remove("active"));
            $('.nav-item[data-tab="create"]').classList.add("active"); renderCreate(id);
          }
        });
      });
    });
  }

  /* ---------- 缝纫台（资料库） ---------- */
  function renderSew(presetId) {
    const c = $("#content");
    const inspOpts = DB.inspirations;
    const list = [...DB.materials].sort((a, b) => new Date(b.time) - new Date(a.time));
    c.innerHTML = `
      <div class="panel">
        <div class="panel-head">
          <h2 class="panel-title">🧵 缝纫台</h2>
          <p class="panel-desc">把和灵感有关的素材缝在一起，攒成厚实的布料～</p>
        </div>
        <div class="input-card">
          <select id="sewInsp" style="width:100%;border:2px solid #ffe1ec;border-radius:14px;padding:10px;font-family:inherit;font-size:14px;background:#fffafd;color:var(--ink);margin-bottom:10px">
            ${inspOpts.length ? inspOpts.map((i) => `<option value="${i.id}" ${i.id === presetId ? "selected" : ""}>${i.tag} ${i.text.slice(0, 18)}${i.text.length > 18 ? "…" : ""}</option>`).join("") : `<option value="">（先去灵感台记一个灵感吧）</option>`}
          </select>
          <input id="sewTitle" placeholder="素材标题，如：配色参考 / 一句好词" style="margin-bottom:10px" />
          <textarea id="sewText" rows="3" placeholder="链接、笔记、灵感来源……随手缝进来"></textarea>
          <button class="primary-btn" id="sewAdd" style="margin-top:10px">🧵 缝上一块</button>
        </div>
        <div class="card-list">
          ${list.length ? list.map(materialCard).join("") : emptyBox("🧵", "布料还空空如也，缝点素材进来吧！")}
        </div>
      </div>`;
    $("#sewAdd").addEventListener("click", () => {
      const inspId = $("#sewInsp").value;
      if (!inspId) { toast("先去灵感台记个灵感～"); return; }
      const title = $("#sewTitle").value.trim();
      const text = $("#sewText").value.trim();
      if (!title && !text) { toast("写点素材内容吧～"); return; }
      DB.materials.push({ id: uid(), inspirationId: inspId, title: title || "未命名素材", text, time: now().toISOString() });
      save(); renderSew(); toast("🧵 缝好啦！");
    });
    $$(".material-card [data-act='del']").forEach((b) => b.addEventListener("click", () => {
      DB.materials = DB.materials.filter((x) => x.id !== b.dataset.id); save(); renderSew(); toast("抽掉了一块布料～");
    }));
  }
  function materialCard(m) {
    const insp = DB.inspirations.find((i) => i.id === m.inspirationId);
    return `<div class="idea-card material-card" data-id="${m.id}" style="border-left-color:var(--lav)">
      <div class="idea-tag" style="display:inline-block;margin-bottom:6px">📎 ${insp ? insp.tag : "灵感已删"}</div>
      <div class="idea-text"><b>${escapeHtml(m.title)}</b>${m.text ? "<br>" + escapeHtml(m.text) : ""}</div>
      <div class="idea-meta"><span class="idea-time">${fmt(m.time)}</span>
        <button class="mini-btn danger" data-act="del" data-id="${m.id}">🗑</button></div>
    </div>`;
  }

  /* ---------- 创建台（继续创作） ---------- */
  function renderCreate(presetId) {
    const c = $("#content");
    const inspOpts = DB.inspirations;
    const list = [...DB.creations].sort((a, b) => new Date(b.time) - new Date(a.time));
    c.innerHTML = `
      <div class="panel">
        <div class="panel-head">
          <h2 class="panel-title">🎨 创建台</h2>
          <p class="panel-desc">灵感落地啦，在这里把想法一针一线做出来！</p>
        </div>
        <div class="input-card">
          <select id="crInsp" style="width:100%;border:2px solid #ffe1ec;border-radius:14px;padding:10px;font-family:inherit;font-size:14px;background:#fffafd;color:var(--ink);margin-bottom:10px">
            ${inspOpts.length ? inspOpts.map((i) => `<option value="${i.id}" ${i.id === presetId ? "selected" : ""}>${i.tag} ${i.text.slice(0, 18)}${i.text.length > 18 ? "…" : ""}</option>`).join("") : `<option value="">（先去灵感台记一个灵感吧）</option>`}
          </select>
          <input id="crTitle" placeholder="作品名称，如：可爱风登录页" style="margin-bottom:10px" />
          <textarea id="crText" rows="4" placeholder="创作思路、草稿、进度……边做边记"></textarea>
          <button class="primary-btn" id="crAdd" style="margin-top:10px">🎨 开始创作</button>
        </div>
        <div class="card-list">
          ${list.length ? list.map(creationCard).join("") : emptyBox("🎨", "还没有进行中的作品，开一个新坑吧！")}
        </div>
      </div>`;
    $("#crAdd").addEventListener("click", () => {
      const inspId = $("#crInsp").value;
      if (!inspId) { toast("先去灵感台记个灵感～"); return; }
      const title = $("#crTitle").value.trim();
      const text = $("#crText").value.trim();
      if (!title && !text) { toast("给作品起个名或写点思路吧～"); return; }
      DB.creations.push({ id: uid(), inspirationId: inspId, title: title || "未命名作品", text, done: false, time: now().toISOString() });
      save(); renderCreate(); toast("🎨 开搞！");
    });
    bindCreationActions();
  }
  function creationCard(cr) {
    const insp = DB.inspirations.find((i) => i.id === cr.inspirationId);
    return `<div class="idea-card" data-id="${cr.id}" style="border-left-color:${cr.done ? "var(--mint)" : "var(--peach)"}">
      <div class="idea-tag" style="display:inline-block;margin-bottom:6px;background:${cr.done ? "#e0f9f1" : "#fff3e6"};color:${cr.done ? "#2fa982" : "#c97a2e"}">${cr.done ? "✅ 已完成" : "✏️ 进行中"}</div>
      <div class="idea-text"><b>${escapeHtml(cr.title)}</b>${cr.text ? "<br>" + escapeHtml(cr.text) : ""}
        ${insp ? `<br><span style="font-size:12px;color:var(--ink-soft)">来自：${insp.tag} ${escapeHtml(insp.text.slice(0, 16))}</span>` : ""}</div>
      <div class="card-actions">
        ${cr.done ? "" : `<button class="mini-btn ok" data-act="done" data-id="${cr.id}">🏆 完成它</button>`}
        <button class="mini-btn danger" data-act="del" data-id="${cr.id}">🗑 删掉</button>
      </div>
      <div class="idea-time" style="margin-top:6px">${fmt(cr.time)}</div>
    </div>`;
  }
  function bindCreationActions() {
    $$(".idea-card [data-act]").forEach((b) => b.addEventListener("click", () => {
      const id = b.dataset.id, act = b.dataset.act;
      if (act === "done") { const cr = DB.creations.find((x) => x.id === id); if (cr) cr.done = true; save(); renderCreate(); toast("🏆 收进成果台啦！"); }
      if (act === "del") { DB.creations = DB.creations.filter((x) => x.id !== id); save(); renderCreate(); toast("作品已删～"); }
    }));
  }

  /* ---------- 成果台 ---------- */
  function renderResult() {
    const c = $("#content");
    const done = [...DB.creations].filter((x) => x.done).sort((a, b) => new Date(b.time) - new Date(a.time));
    const stats = [
      { num: DB.inspirations.length, lab: "💡 灵感" },
      { num: DB.materials.length, lab: "🧵 素材" },
      { num: DB.creations.filter((x) => !x.done).length, lab: "🎨 创作中" },
      { num: done.length, lab: "🏆 成果" },
    ];
    c.innerHTML = `
      <div class="panel">
        <div class="panel-head">
          <h2 class="panel-title">🏆 成果台</h2>
          <p class="panel-desc">看，这些都是你“砰”出来的小成就！</p>
        </div>
        <div class="stat-row">
          ${stats.map((s) => `<div class="stat"><div class="num">${s.num}</div><div class="lab">${s.lab}</div></div>`).join("")}
        </div>
        <div class="gallery">
          ${done.length ? done.map(galleryCard).join("") : emptyBox("🏆", "还没有完成的作品，去创建台冲一波吧！")}
        </div>
      </div>`;
    $$(".gallery .idea-card [data-act='del']").forEach((b) => b.addEventListener("click", () => {
      DB.creations = DB.creations.filter((x) => x.id !== b.dataset.id); save(); renderResult(); toast("成果已移除～");
    }));
  }
  function galleryCard(cr) {
    return `<div class="idea-card" data-id="${cr.id}">
      <div style="font-size:30px">🎉</div>
      <div class="idea-text" style="margin:6px 0"><b>${escapeHtml(cr.title)}</b></div>
      <div class="idea-time">${fmt(cr.time)}</div>
      <button class="mini-btn danger" data-act="del" data-id="${cr.id}" style="margin-top:8px">🗑 移除</button>
    </div>`;
  }

  /* ---------- 工具 ---------- */
  function emptyBox(emoji, text) {
    return `<div class="empty"><span class="big">${emoji}</span>${text}</div>`;
  }
  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
  }

  /* 初始面板 */
  renderInspire();

  /* ===================== 注册 Service Worker（可“安装到桌面”） ===================== */
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("sw.js").catch(() => { /* file:// 或非 HTTPS 环境静默跳过 */ });
    });
  }
})();
