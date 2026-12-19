/* ──────────────────────────────────────────────
   내 옷장 — 옷 등록/관리 + 내 옷으로 코디 추천
   - 저장: localStorage (사진은 리사이즈 후 base64)
   - 사진·메모는 선택 입력
   ────────────────────────────────────────────── */
(function () {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const STORE_KEY = "my-closet";
  const MAX_WIDTH = 600;      // 사진 리사이즈 기준 가로폭(px)
  const JPEG_QUALITY = 0.8;

  // 종류 정의 (순서 = 목록 표시 순서)
  const CATEGORIES = [
    { key: "outer",  icon: "🧥", label: "겉옷" },
    { key: "top",    icon: "👕", label: "상의" },
    { key: "bottom", icon: "👖", label: "하의" },
    { key: "shoes",  icon: "👟", label: "신발" },
    { key: "acc",    icon: "🧢", label: "액세서리" },
  ];
  const CAT_MAP = Object.fromEntries(CATEGORIES.map((c) => [c.key, c]));

  // 따뜻함 1~5 → 라벨
  const WARMTH_LABELS = { 1: "매우 얇음", 2: "얇음", 3: "보통", 4: "두꺼움", 5: "매우 두꺼움" };

  // 현재 종류 필터
  let catFilter = "all";
  // 검색어 (이름·색상·메모 대상, 소문자 비교)
  let searchQuery = "";

  /* ---------- 저장소 ---------- */
  function loadItems() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      const list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list : [];
    } catch {
      return [];
    }
  }
  function saveItems(list) {
    localStorage.setItem(STORE_KEY, JSON.stringify(list));
  }

  /* ---------- HTML 이스케이프 ---------- */
  function esc(str) {
    return String(str == null ? "" : str).replace(/[&<>"']/g, (c) => (
      { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]
    ));
  }

  /* ---------- 사진 리사이즈 → base64 ---------- */
  function fileToResizedDataUrl(file) {
    return new Promise((resolve, reject) => {
      if (!file || !file.type.startsWith("image/")) {
        reject(new Error("이미지 파일만 올릴 수 있어요"));
        return;
      }
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("사진을 읽지 못했어요"));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error("사진을 불러오지 못했어요"));
        img.onload = () => {
          const scale = Math.min(1, MAX_WIDTH / img.width);
          const w = Math.round(img.width * scale);
          const h = Math.round(img.height * scale);
          const canvas = document.createElement("canvas");
          canvas.width = w;
          canvas.height = h;
          canvas.getContext("2d").drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL("image/jpeg", JPEG_QUALITY));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  /* ---------- 목록 렌더 (종류별 그룹) ---------- */
  function render() {
    const groupsEl = $("closet-groups");
    const emptyEl = $("closet-empty");
    const countEl = $("closet-count");
    if (!groupsEl) return;

    const items = loadItems();
    if (countEl) countEl.textContent = String(items.length);

    // 등록된 옷이 하나도 없으면 안내만 노출
    if (items.length === 0) {
      if (emptyEl) emptyEl.hidden = false;
      groupsEl.innerHTML = "";
      return;
    }
    if (emptyEl) emptyEl.hidden = true;

    // 필터 적용 (종류 → 검색어 순)
    let shown = catFilter === "all" ? items : items.filter((it) => it.category === catFilter);
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      shown = shown.filter((it) =>
        [it.name, it.colorName, it.memo]
          .some((v) => String(v || "").toLowerCase().includes(q))
      );
    }

    // 종류별로 묶기 (CATEGORIES 순서 유지)
    let html = "";
    for (const cat of CATEGORIES) {
      const group = shown.filter((it) => it.category === cat.key);
      if (group.length === 0) continue;
      html += `
        <section class="closet-group">
          <h3 class="closet-group-title">${cat.icon} ${cat.label} <span class="closet-group-count">${group.length}</span></h3>
          <ul class="closet-item-grid">
            ${group.map(itemCardHTML).join("")}
          </ul>
        </section>`;
    }

    // 필터/검색 결과가 비었을 때
    if (!html) {
      html = q
        ? `<p class="ootd-empty">‘${esc(searchQuery.trim())}’에 맞는 옷을 찾지 못했어요.</p>`
        : `<p class="ootd-empty">이 종류에 등록된 옷이 없어요.</p>`;
    }
    groupsEl.innerHTML = html;
  }

  // 옷 카드 하나의 HTML
  function itemCardHTML(it) {
    const cat = CAT_MAP[it.category] || { icon: "👚", label: "" };
    const warmth = Number(it.warmth) || 3;
    const warmthLabel = WARMTH_LABELS[warmth] || "보통";
    const dots = Array.from({ length: 5 }, (_, i) =>
      `<span class="warmth-dot ${i < warmth ? "on" : ""}"></span>`
    ).join("");

    const thumb = it.photo
      ? `<img class="closet-thumb-img" src="${it.photo}" alt="${esc(it.name)}">`
      : `<span class="closet-thumb-icon" style="background:${esc(it.color || "#e9edf7")}">${cat.icon}</span>`;

    const colorName = it.colorName ? esc(it.colorName) : "";
    const idEsc = esc(it.id);

    return `
      <li class="closet-item" data-id="${idEsc}">
        <div class="closet-thumb">
          ${thumb}
          <div class="closet-item-menu">
            <button class="closet-more" type="button" data-id="${idEsc}" title="더보기" aria-label="더보기" aria-haspopup="true" aria-expanded="false">⋯</button>
            <div class="closet-menu" role="menu" hidden>
              <button class="closet-edit" type="button" role="menuitem" data-id="${idEsc}">✏️ 수정</button>
              <button class="closet-del" type="button" role="menuitem" data-id="${idEsc}">🗑️ 삭제</button>
            </div>
          </div>
        </div>
        <div class="closet-item-body">
          <p class="closet-item-name">${esc(it.name)}</p>
          <div class="closet-item-meta">
            ${colorName ? `<span class="closet-color-chip"><span class="closet-color-swatch" style="background:${esc(it.color || "#ccc")}"></span>${colorName}</span>` : ""}
          </div>
          <div class="closet-warmth-row">
            <span class="closet-warmth-label">보온성</span>
            <span class="closet-warmth" title="따뜻함: ${warmthLabel}">${dots}</span>
          </div>
          ${it.memo ? `<p class="closet-item-memo">${esc(it.memo)}</p>` : ""}
        </div>
      </li>`;
  }

  /* ---------- 카드 버튼 (더보기 → 수정·삭제, 이벤트 위임) ---------- */
  // 열려 있는 ⋯ 메뉴를 모두 닫는다
  function closeAllItemMenus(except) {
    document.querySelectorAll(".closet-item-menu.open").forEach((m) => {
      if (m === except) return;
      m.classList.remove("open");
      const menu = m.querySelector(".closet-menu");
      const more = m.querySelector(".closet-more");
      if (menu) menu.hidden = true;
      if (more) more.setAttribute("aria-expanded", "false");
    });
  }

  function setupItemActions() {
    const groupsEl = $("closet-groups");
    if (!groupsEl) return;
    groupsEl.addEventListener("click", (e) => {
      // ⋯ 더보기: 해당 카드의 메뉴 토글
      const moreBtn = e.target.closest(".closet-more");
      if (moreBtn) {
        const wrap = moreBtn.closest(".closet-item-menu");
        const menu = wrap && wrap.querySelector(".closet-menu");
        const willOpen = !(wrap && wrap.classList.contains("open"));
        closeAllItemMenus(willOpen ? wrap : null);
        if (wrap && menu) {
          wrap.classList.toggle("open", willOpen);
          menu.hidden = !willOpen;
          moreBtn.setAttribute("aria-expanded", willOpen ? "true" : "false");
        }
        return;
      }

      const editBtn = e.target.closest(".closet-edit");
      if (editBtn) {
        closeAllItemMenus();
        openModal(editBtn.dataset.id);
        return;
      }
      const delBtn = e.target.closest(".closet-del");
      if (delBtn) {
        closeAllItemMenus();
        if (!confirm("이 옷을 삭제할까요?")) return;
        const items = loadItems().filter((it) => String(it.id) !== String(delBtn.dataset.id));
        saveItems(items);
        render();
      }
    });

    // 카드 바깥(또는 다른 곳)을 클릭하면 열린 메뉴 닫기
    document.addEventListener("click", (e) => {
      if (!e.target.closest(".closet-item-menu")) closeAllItemMenus();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeAllItemMenus();
    });
  }

  /* ---------- 종류 필터 + 검색 ---------- */
  function setupFilters() {
    document.querySelectorAll(".closet-filter-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".closet-filter-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        catFilter = btn.dataset.cat;
        render();
      });
    });

    const searchInput = $("closet-search");
    if (searchInput) {
      searchInput.addEventListener("input", () => {
        searchQuery = searchInput.value;
        render();
      });
    }
  }

  /* ---------- 모달 (추가·수정) ---------- */
  let modalOpen = false;
  function openModal(editId) {
    const modal = $("closet-modal");
    const form = $("closet-form");
    const title = $("closet-modal-title");
    form.reset();
    droppedFile = null;
    $("closet-preview").hidden = true;
    $("closet-form-msg").textContent = "";
    $("closet-form-msg").classList.remove("error");

    if (editId) {
      const item = loadItems().find((it) => String(it.id) === String(editId));
      if (item) {
        title.textContent = "옷 수정";
        $("closet-edit-id").value = item.id;
        $("closet-category").value = item.category;
        $("closet-name").value = item.name || "";
        $("closet-color").value = item.color || "#333333";
        $("closet-color-name").value = item.colorName || "";
        $("closet-memo").value = item.memo || "";
        setWarmth(item.warmth || 3);
        // 수정 시 기존 사진은 모달 내 임시 보관 (새 사진 안 올리면 유지)
        pendingPhoto = item.photo || null;
        if (item.photo) {
          const pv = $("closet-preview");
          pv.src = item.photo;
          pv.hidden = false;
        }
      }
    } else {
      title.textContent = "옷 추가";
      $("closet-edit-id").value = "";
      setWarmth(3);
      pendingPhoto = null;
    }

    modal.hidden = false;
    document.body.style.overflow = "hidden";
    modalOpen = true;
  }
  function closeModal() {
    $("closet-modal").hidden = true;
    document.body.style.overflow = "";
    modalOpen = false;
  }

  function setupModal() {
    const modal = $("closet-modal");
    $("closet-open").addEventListener("click", () => openModal());
    $("closet-close").addEventListener("click", closeModal);
    modal.querySelector(".ootd-modal-backdrop").addEventListener("click", closeModal);
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && modalOpen) closeModal();
    });
  }

  /* ---------- 따뜻함 슬라이더 라벨 ---------- */
  // 따뜻함 값(1~5)을 설정하고 단계 버튼·라벨을 갱신한다
  function setWarmth(value) {
    const v = Math.min(5, Math.max(1, Number(value) || 3));
    const hidden = $("closet-warmth");
    if (hidden) hidden.value = String(v);
    document.querySelectorAll(".warmth-step").forEach((btn) => {
      const n = Number(btn.dataset.warmth);
      const on = n === v;
      btn.classList.toggle("active", on);
      btn.setAttribute("aria-checked", on ? "true" : "false");
      // 선택된 버튼은 "숫자 · 라벨"(예: 3 · 보통), 나머지는 숫자만
      const numEl = btn.querySelector(".warmth-step-num");
      if (numEl) numEl.textContent = on ? `${n} · ${btn.dataset.label}` : String(n);
    });
    updateWarmthLabel();
  }

  function updateWarmthLabel() {
    const v = Number($("closet-warmth").value) || 3;
    $("closet-warmth-label").textContent = WARMTH_LABELS[v] || "보통";
  }

  // 따뜻함 단계 버튼(1~5) 클릭/키보드 조작 연결
  function setupWarmthSteps() {
    const wrap = $("closet-warmth-steps");
    if (!wrap) return;
    wrap.addEventListener("click", (e) => {
      const btn = e.target.closest(".warmth-step");
      if (btn) setWarmth(btn.dataset.warmth);
    });
    wrap.addEventListener("keydown", (e) => {
      const cur = Number($("closet-warmth").value) || 3;
      if (e.key === "ArrowRight" || e.key === "ArrowUp") { e.preventDefault(); setWarmth(cur + 1); }
      else if (e.key === "ArrowLeft" || e.key === "ArrowDown") { e.preventDefault(); setWarmth(cur - 1); }
    });
  }

  /* ---------- 사진 미리보기 ---------- */
  let pendingPhoto = null;   // 수정 시 기존 사진 유지용
  let droppedFile = null;    // input.files 할당이 막힌 브라우저용 대체 보관
  function setupPreview() {
    const input = $("closet-photo");
    const preview = $("closet-preview");

    function showFile(file) {
      pendingPhoto = null; // 새 파일을 올리면 새 사진 사용
      preview.src = URL.createObjectURL(file);
      preview.hidden = false;
    }

    input.addEventListener("change", () => {
      droppedFile = null;
      const file = input.files && input.files[0];
      if (!file) {
        // 파일 선택을 취소해도 기존(수정) 사진 미리보기는 그대로
        if (!pendingPhoto) preview.hidden = true;
        return;
      }
      showFile(file);
    });

    // 드래그 앤 드롭으로도 사진 선택 가능
    const drop = $("closet-drop");
    if (drop) {
      ["dragenter", "dragover"].forEach((ev) =>
        drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add("dragover"); })
      );
      ["dragleave", "dragend", "drop"].forEach((ev) =>
        drop.addEventListener(ev, (e) => { e.preventDefault(); if (ev !== "drop") drop.classList.remove("dragover"); })
      );
      drop.addEventListener("drop", (e) => {
        drop.classList.remove("dragover");
        const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
        if (!file) return;
        if (!file.type.startsWith("image/")) {
          const msg = $("closet-form-msg");
          if (msg) { msg.textContent = "이미지 파일만 올릴 수 있어요."; msg.classList.add("error"); }
          return;
        }
        let assigned = false;
        try {
          const dt = new DataTransfer();
          dt.items.add(file);
          input.files = dt.files;
          assigned = input.files && input.files.length === 1;
        } catch (_) { assigned = false; }
        droppedFile = assigned ? null : file;
        showFile(file);
      });
    }
  }

  /* ---------- 폼 저장 ---------- */
  function setupForm() {
    const form = $("closet-form");
    const msg = $("closet-form-msg");
    const submitBtn = $("closet-submit");

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const name = $("closet-name").value.trim();
      if (!name) {
        msg.textContent = "세부 항목을 입력해 주세요.";
        msg.classList.add("error");
        return;
      }

      // 사진은 필수 (새 파일 또는 수정 시 기존 사진 중 하나는 있어야 함)
      const file = ($("closet-photo").files && $("closet-photo").files[0]) || droppedFile;
      if (!file && !pendingPhoto) {
        msg.textContent = "사진을 추가해 주세요. (필수)";
        msg.classList.add("error");
        return;
      }

      submitBtn.disabled = true;
      msg.classList.remove("error");

      try {
        let photo = pendingPhoto; // 수정 시 기존 사진 유지(새 파일 없을 때)
        if (file) {
          msg.textContent = "사진을 처리하는 중...";
          photo = await fileToResizedDataUrl(file);
        }

        const items = loadItems();
        const editId = $("closet-edit-id").value;
        const record = {
          category: $("closet-category").value,
          name,
          color: $("closet-color").value,
          colorName: $("closet-color-name").value.trim(),
          warmth: Number($("closet-warmth").value) || 3,
          memo: $("closet-memo").value.trim(),
          photo: photo || null,
        };

        if (editId) {
          const idx = items.findIndex((it) => String(it.id) === String(editId));
          if (idx >= 0) items[idx] = { ...items[idx], ...record };
        } else {
          record.id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
          record.createdAt = Date.now();
          items.push(record);
        }

        saveItems(items);
        render();
        msg.textContent = "저장되었어요!";
        setTimeout(() => { msg.textContent = ""; closeModal(); }, 700);
      } catch (err) {
        const quota = err && err.name === "QuotaExceededError";
        msg.textContent = quota
          ? "저장 공간이 가득 찼어요. 사진 없는 항목으로 등록하거나 오래된 옷을 지워 주세요."
          : `저장하지 못했어요: ${err.message}`;
        msg.classList.add("error");
      } finally {
        submitBtn.disabled = false;
      }
    });
  }

  /* ──────────────────────────────────────────────
     내 옷으로 코디하기 — 현재 날씨 + 옷 따뜻함으로 추천
     ────────────────────────────────────────────── */

  // 체감기온(°C) → 종류별 권장 따뜻함(1~5). null = 그 종류는 생략 권장
  function warmthTargets(feels) {
    if (feels <= 4)  return { outer: 5, top: 4, bottom: 4, shoes: 4, acc: 4 };
    if (feels <= 9)  return { outer: 4, top: 3, bottom: 4, shoes: 3, acc: 3 };
    if (feels <= 16) return { outer: 3, top: 3, bottom: 3, shoes: 3, acc: 2 };
    if (feels <= 22) return { outer: 2, top: 2, bottom: 3, shoes: 3, acc: 1 };
    if (feels <= 27) return { outer: null, top: 2, bottom: 2, shoes: 2, acc: 1 };
    return { outer: null, top: 1, bottom: 1, shoes: 1, acc: 1 };
  }

  // 목표 따뜻함에 가장 가까운 옷 하나 고르기
  function pickClosest(items, targetWarmth) {
    if (!items.length) return null;
    return items.slice().sort((a, b) =>
      Math.abs((Number(a.warmth) || 3) - targetWarmth) - Math.abs((Number(b.warmth) || 3) - targetWarmth)
    )[0];
  }

  // 현재 날씨(app.js의 lastData)로 코디 제안
  function recommendCoord() {
    const resultEl = $("mycoord-result");
    if (!resultEl) return;

    const items = loadItems();
    // 1) 옷이 없을 때: 등록 안내
    if (items.length === 0) {
      resultEl.hidden = false;
      resultEl.innerHTML = `
        <div class="mycoord-guide">
          <p class="mycoord-guide-title">아직 등록한 옷이 없어요 👕</p>
          <p class="mycoord-guide-desc">먼저 <b>내 옷장</b> 탭에서 옷을 등록해 주세요. 종류·색상·따뜻함만 입력하면 되고, 사진은 선택이에요.</p>
          <button class="btn-mycoord-go" type="button" id="mycoord-go-closet">내 옷장으로 가기</button>
        </div>`;
      const go = $("mycoord-go-closet");
      if (go) go.addEventListener("click", () => {
        if (window.switchMainTab) window.switchMainTab("closet");
      });
      return;
    }

    // 2) 현재 날씨 확인 (app.js가 window.getLastWeather로 노출)
    const data = window.getLastWeather ? window.getLastWeather() : null;
    if (!data || !data.current) {
      resultEl.hidden = false;
      resultEl.innerHTML = `<p class="mycoord-hint">먼저 위에서 지역을 선택해 현재 날씨를 불러와 주세요.</p>`;
      return;
    }

    const feels = data.current.apparent_temperature;
    const targets = warmthTargets(feels);

    // 종류별로 목표 따뜻함에 맞는 옷 선택
    const picks = [];
    const missing = [];
    for (const cat of CATEGORIES) {
      const target = targets[cat.key];
      if (target == null) continue; // 이 날씨엔 생략 권장 (예: 더울 때 겉옷)
      const catItems = items.filter((it) => it.category === cat.key);
      if (catItems.length === 0) {
        missing.push(cat);
        continue;
      }
      const chosen = pickClosest(catItems, target);
      picks.push({ cat, item: chosen, target });
    }

    const feelsRound = Math.round(feels);
    let html = `
      <div class="mycoord-head">
        <span class="mycoord-badge">체감 ${feelsRound}°C 기준</span>
        <span class="mycoord-sub">내 옷장에서 고른 코디예요</span>
      </div>`;

    if (picks.length === 0) {
      html += `<p class="mycoord-hint">이 날씨에 맞춰 추천할 옷이 옷장에 없어요. 옷을 더 등록해 보세요.</p>`;
    } else {
      html += `<ul class="mycoord-list">` + picks.map(({ cat, item, target }) => {
        const warmth = Number(item.warmth) || 3;
        const gap = warmth - target;
        let note = "";
        if (gap >= 2) note = `<span class="mycoord-note warn">조금 두꺼울 수 있어요</span>`;
        else if (gap <= -2) note = `<span class="mycoord-note warn">조금 얇을 수 있어요</span>`;
        else note = `<span class="mycoord-note ok">딱 좋아요</span>`;

        const thumb = item.photo
          ? `<img class="mycoord-thumb-img" src="${item.photo}" alt="${esc(item.name)}">`
          : `<span class="mycoord-thumb-icon" style="background:${esc(item.color || "#e9edf7")}">${cat.icon}</span>`;

        return `
          <li class="mycoord-item">
            <span class="mycoord-thumb">${thumb}</span>
            <span class="mycoord-item-text">
              <span class="mycoord-cat">${cat.icon} ${cat.label}</span>
              <span class="mycoord-name">${esc(item.name)}</span>
            </span>
            ${note}
          </li>`;
      }).join("") + `</ul>`;
    }

    // 없는 종류 안내
    if (missing.length) {
      html += `<p class="mycoord-missing">💡 ${missing.map((c) => c.label).join(", ")}는 아직 등록된 옷이 없어요. 옷장에 추가하면 더 완성된 코디를 추천해 드려요.</p>`;
    }

    resultEl.hidden = false;
    resultEl.innerHTML = html;
  }

  function setupCoordButton() {
    const btn = $("mycoord-btn");
    if (btn) btn.addEventListener("click", recommendCoord);
  }

  // 날씨가 새로 로드되면(지역 변경 등) 이미 열려 있는 코디 추천을 다시 계산
  window.refreshCoordIfOpen = function () {
    const resultEl = $("mycoord-result");
    if (resultEl && !resultEl.hidden) recommendCoord();
  };

  /* ---------- 초기화 ---------- */
  function init() {
    setupFilters();
    setupModal();
    setupPreview();
    setupWarmthSteps();
    setupForm();
    setupItemActions();
    setupCoordButton();
    render();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
