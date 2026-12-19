/* ──────────────────────────────────────────────
   옷차림 캘린더 — 날짜별로 그날 입은 옷차림(메모+사진) 기록
   - 저장: localStorage
   - 날짜당 여러 기록 가능
   - 저장 시 '기본 지역' 기준으로 그날 날씨를 자동 조회해 함께 기록
   - 사진은 선택 (없어도 모든 기능 사용 가능)
   ────────────────────────────────────────────── */
(function () {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const STORE_KEY = "ootd-calendar";       // { "2026-12-04": [ {id, memo, photo, weather...}, ... ] }
  const REGION_KEY = "ootd-calendar-region"; // 기본 지역 인덱스
  const MAX_WIDTH = 600;
  const JPEG_QUALITY = 0.8;

  // 시/도 대표 좌표 (OOTD/날씨 탭과 동일)
  const REGIONS = [
    { name: "서울특별시",     lat: 37.5663, lon: 126.9779 },
    { name: "부산광역시",     lat: 35.1799, lon: 129.0752 },
    { name: "대구광역시",     lat: 35.8714, lon: 128.6014 },
    { name: "인천광역시",     lat: 37.4563, lon: 126.7052 },
    { name: "광주광역시",     lat: 35.1595, lon: 126.8526 },
    { name: "대전광역시",     lat: 36.3504, lon: 127.3845 },
    { name: "울산광역시",     lat: 35.5384, lon: 129.3114 },
    { name: "세종특별자치시", lat: 36.4801, lon: 127.2890 },
    { name: "경기도",         lat: 37.2752, lon: 127.0095 },
    { name: "강원특별자치도", lat: 37.8813, lon: 127.7300 },
    { name: "충청북도",       lat: 36.6358, lon: 127.4914 },
    { name: "충청남도",       lat: 36.6588, lon: 126.6728 },
    { name: "전북특별자치도", lat: 35.8203, lon: 127.1088 },
    { name: "전라남도",       lat: 34.8161, lon: 126.4630 },
    { name: "경상북도",       lat: 36.5760, lon: 128.5056 },
    { name: "경상남도",       lat: 35.2383, lon: 128.6924 },
    { name: "제주특별자치도", lat: 33.4890, lon: 126.4983 },
  ];

  const WMO = {
    0: ["☀️", "맑음"], 1: ["🌤️", "대체로 맑음"], 2: ["⛅", "구름 조금"], 3: ["☁️", "흐림"],
    45: ["🌫️", "안개"], 48: ["🌫️", "서리 안개"],
    51: ["🌦️", "약한 이슬비"], 53: ["🌦️", "이슬비"], 55: ["🌧️", "강한 이슬비"],
    56: ["🌧️", "약한 어는 이슬비"], 57: ["🌧️", "어는 이슬비"],
    61: ["🌦️", "약한 비"], 63: ["🌧️", "비"], 65: ["🌧️", "강한 비"],
    66: ["🌧️", "약한 어는 비"], 67: ["🌧️", "어는 비"],
    71: ["🌨️", "약한 눈"], 73: ["🌨️", "눈"], 75: ["❄️", "강한 눈"], 77: ["🌨️", "싸락눈"],
    80: ["🌦️", "약한 소나기"], 81: ["🌧️", "소나기"], 82: ["⛈️", "강한 소나기"],
    85: ["🌨️", "약한 눈 소나기"], 86: ["❄️", "강한 눈 소나기"],
    95: ["⛈️", "뇌우"], 96: ["⛈️", "뇌우(우박)"], 99: ["⛈️", "강한 뇌우(우박)"],
  };
  function wmo(code) { return WMO[code] || ["❓", "알 수 없음"]; }

  const WEEKDAY = ["일", "월", "화", "수", "목", "금", "토"];

  // 현재 달력이 보여주는 주의 시작일(일요일), 모달에서 선택된 날짜
  let viewYear = null;     // 현재 보고 있는 연도
  let viewMonth = null;    // 현재 보고 있는 월 (0~11)
  let selectedDate = null; // "YYYY-MM-DD"
  let modalOpen = false;

  /* ---------- 저장소 ---------- */
  function loadAll() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      const obj = raw ? JSON.parse(raw) : {};
      return obj && typeof obj === "object" ? obj : {};
    } catch {
      return {};
    }
  }
  function saveAll(obj) {
    localStorage.setItem(STORE_KEY, JSON.stringify(obj));
  }
  function entriesOf(dateStr) {
    const all = loadAll();
    return Array.isArray(all[dateStr]) ? all[dateStr] : [];
  }

  /* ---------- 내 옷장 연동 (읽기 전용) ---------- */
  const CLOSET_KEY = "my-closet";
  const CLOSET_CATS = {
    outer: "🧥", top: "👕", bottom: "👖", shoes: "👟", acc: "🧢",
  };
  function loadCloset() {
    try {
      const raw = localStorage.getItem(CLOSET_KEY);
      const list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list : [];
    } catch {
      return [];
    }
  }
  // 옷장 옷 id 배열 → 실제 옷 객체 배열 (삭제된 옷은 제외)
  function itemsByIds(ids) {
    if (!Array.isArray(ids) || !ids.length) return [];
    const closet = loadCloset();
    return ids
      .map((id) => closet.find((c) => String(c.id) === String(id)))
      .filter(Boolean);
  }
  function catIcon(cat) { return CLOSET_CATS[cat] || "👚"; }

  /* ---------- 유틸 ---------- */
  function esc(str) {
    return String(str == null ? "" : str).replace(/[&<>"']/g, (c) => (
      { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]
    ));
  }
  function pad2(n) { return String(n).padStart(2, "0"); }
  function dateKey(y, m, d) { return `${y}-${pad2(m + 1)}-${pad2(d)}`; }
  function todayKey() {
    const d = new Date();
    return dateKey(d.getFullYear(), d.getMonth(), d.getDate());
  }
  // "2026-12-04" → "12월 4일 (금)"
  function prettyDate(dateStr) {
    const [y, m, d] = dateStr.split("-").map(Number);
    const wd = WEEKDAY[new Date(y, m - 1, d).getDay()];
    return `${m}월 ${d}일 (${wd})`;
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

  /* ---------- 날짜별 날씨 조회 (OOTD와 동일: forecast → archive 폴백) ---------- */
  async function fetchDailyWeather(region, date) {
    const common = `latitude=${region.lat}&longitude=${region.lon}` +
      `&daily=weather_code,temperature_2m_max,temperature_2m_min` +
      `&timezone=Asia/Seoul&start_date=${date}&end_date=${date}`;

    const tryUrl = async (base) => {
      try {
        const res = await fetch(`${base}?${common}`);
        if (!res.ok) return null;
        const data = await res.json();
        const d = data.daily;
        if (!d || !d.time || d.time.length === 0) return null;
        if (d.temperature_2m_max[0] == null) return null;
        return { code: d.weather_code[0], max: d.temperature_2m_max[0], min: d.temperature_2m_min[0] };
      } catch { return null; }
    };

    let r = await tryUrl("https://api.open-meteo.com/v1/forecast");
    if (!r) r = await tryUrl("https://archive-api.open-meteo.com/v1/archive");
    return r;
  }

  /* ---------- 기본 지역 ---------- */
  function fillRegionSelect() {
    const sel = $("cal-region");
    if (!sel) return;
    sel.innerHTML = '<option value="" disabled>지역을 선택하세요</option>';
    REGIONS.forEach((r, i) => {
      const opt = document.createElement("option");
      opt.value = String(i);
      opt.textContent = r.name;
      sel.appendChild(opt);
    });

    // 저장된 기본 지역 → 없으면 날씨 탭에서 마지막 본 지역을 초기값으로
    let idx = localStorage.getItem(REGION_KEY);
    if (idx == null || REGIONS[Number(idx)] == null) {
      const guessed = guessRegionFromWeatherTab();
      if (guessed != null) {
        idx = String(guessed);
        localStorage.setItem(REGION_KEY, idx);
      }
    }
    if (idx != null && REGIONS[Number(idx)]) sel.value = idx;

    sel.addEventListener("change", () => {
      localStorage.setItem(REGION_KEY, sel.value);
    });
  }

  // 날씨 탭에서 마지막으로 조회한 지역 이름과 일치하는 REGIONS 인덱스 추정
  function guessRegionFromWeatherTab() {
    const data = window.getLastWeather ? window.getLastWeather() : null;
    // app.js는 지역 이름을 result-city에 그려둠 → 그걸로 매칭
    const cityEl = $("result-city");
    const name = cityEl ? cityEl.textContent.trim() : "";
    if (name) {
      const i = REGIONS.findIndex((r) => name.includes(r.name) || r.name.includes(name));
      if (i >= 0) return i;
    }
    return null;
  }

  function currentRegion() {
    const sel = $("cal-region");
    const v = sel ? sel.value : "";
    if (v === "" || REGIONS[Number(v)] == null) return null;
    return REGIONS[Number(v)];
  }

  /* ---------- 달력 그리기 ---------- */
  function renderCalendar() {
    const grid = $("cal-grid");
    const title = $("cal-title");
    if (!grid) return;

    // 2주 범위 제목: "2026년 12월 6일 ~ 12월 19일"
    // (범위가 두 해에 걸치면 끝 날짜에만 바뀐 연도를 표기)
    // 월 범위 제목: "2026년 12월"
    title.textContent = `${viewYear}년 ${viewMonth + 1}월`;

    // 요일 머리글을 그리드와 동일한 7칸 소스로 매번 다시 그린다 (일~토)
    const head = $("cal-weekdays");
    if (head) {
      const names = ["일", "월", "화", "수", "목", "금", "토"];
      head.innerHTML = names
        .map((n, i) => {
          const cls = i === 0 ? "cal-wd cal-wd--sun" : i === 6 ? "cal-wd cal-wd--sat" : "cal-wd";
          return `<span class="${cls}">${n}</span>`;
        })
        .join("");
    }

    const all = loadAll();
    const today = todayKey();

    grid.innerHTML = "";

    // 그 달 1일의 요일만큼 앞쪽 빈 칸을 채운다
    const firstDow = new Date(viewYear, viewMonth, 1).getDay(); // 0=일
    for (let i = 0; i < firstDow; i++) {
      const blank = document.createElement("div");
      blank.className = "cal-cell cal-blank";
      grid.appendChild(blank);
    }

    // 그 달의 날짜 수만큼 칸을 그린다
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    for (let dnum = 1; dnum <= daysInMonth; dnum++) {
      const cur = new Date(viewYear, viewMonth, dnum);
      const y = cur.getFullYear();
      const m = cur.getMonth();
      const d = cur.getDate();
      const key = dateKey(y, m, d);
      const list = Array.isArray(all[key]) ? all[key] : [];
      const dow = cur.getDay();

      const cell = document.createElement("button");
      cell.type = "button";
      cell.className = "cal-cell";
      if (key === today) cell.classList.add("today");
      if (dow === 0) cell.classList.add("cal-cell--sun");
      if (dow === 6) cell.classList.add("cal-cell--sat");
      cell.dataset.date = key;

      // 저장된 날씨 아이콘 (기록에 담긴 실제 값만 사용)
      const withWeather = list.find((e) => e.weather);
      const weatherIcon = withWeather ? withWeather.weather.split(" ")[0] : "";

      // 저장된 최고/최저 기온 (실제 기록값만)
      const withTemp = list.find((e) => e.tmax != null && e.tmin != null);

      // 상단 줄: 날짜 숫자 + (있으면) 날씨 아이콘
      const topRow =
        `<span class="cal-cell-top">` +
        `<span class="cal-daynum">${d}</span>` +
        (weatherIcon ? `<span class="cal-wicon">${weatherIcon}</span>` : "") +
        `</span>`;

      // 사진 썸네일은 셀 전체 배경으로 (있을 때만)
      const withPhoto = list.length ? list.find((e) => e.photo) : null;
      const thumb = withPhoto
        ? `<span class="cal-thumb" style="background-image:url('${withPhoto.photo}')"></span>`
        : "";

      // 본문: 사진 없는 기록은 메모 아이콘 / 기록 없는 날은 '+' 아이콘
      let body;
      if (list.length) {
        body = withPhoto ? "" : `<span class="cal-memo-mark">📝</span>`;
        cell.classList.add("has-record");
      } else {
        body = `<span class="cal-add" aria-hidden="true">+</span>`;
      }

      // 여러 기록이면 개수 배지
      const countBadge = list.length > 1 ? `<span class="cal-count">${list.length}</span>` : "";

      // 하단 줄: 최고/최저 기온 + 착용감(입은 느낌, 있으면 작게)
      const tempPart = withTemp
        ? `<span class="cal-temp"><b>${Math.round(withTemp.tmax)}°</b><span class="cal-temp-min">${Math.round(withTemp.tmin)}°</span></span>`
        : "";
      const withFeel = list.find((e) => e.memo);
      const feelPart = withFeel
        ? `<span class="cal-feel">${esc(withFeel.memo)}</span>`
        : "";
      const bottomRow = (tempPart || feelPart)
        ? `<span class="cal-bottom">${tempPart}${feelPart}</span>`
        : "";

      cell.innerHTML = thumb + topRow + `<span class="cal-cell-body">${body}</span>` + bottomRow + countBadge;
      cell.addEventListener("click", () => openModal(key));
      grid.appendChild(cell);
    }
  }

  function gotoMonth(delta) {
    viewMonth += delta;
    if (viewMonth < 0) { viewMonth = 11; viewYear--; }
    else if (viewMonth > 11) { viewMonth = 0; viewYear++; }
    renderCalendar();
  }

  /* ---------- 옷 선택기 (폼 입력 상태) ---------- */
  let selectedItemIds = [];   // 폼에서 현재 선택된 옷장 옷 id

  // 옷장 옷 목록을 체크 가능한 칩으로 렌더
  function renderItemPicker() {
    const wrap = $("cal-item-picker");
    const emptyEl = $("cal-item-empty");
    if (!wrap) return;
    const closet = loadCloset();

    if (!closet.length) {
      wrap.innerHTML = "";
      if (emptyEl) emptyEl.hidden = false;
      return;
    }
    if (emptyEl) emptyEl.hidden = true;

    wrap.innerHTML = closet.map((it) => {
      const on = selectedItemIds.some((id) => String(id) === String(it.id));
      return `<button type="button" class="cal-item-chip ${on ? "on" : ""}" data-id="${esc(it.id)}">
        <span class="cal-item-chip-ico">${catIcon(it.category)}</span>${esc(it.name)}
      </button>`;
    }).join("");
  }

  /* ---------- 모달 ---------- */
  function openModal(dateStr) {
    selectedDate = dateStr;
    $("cal-modal-title").textContent = `${prettyDate(dateStr)} 옷차림`;
    $("cal-edit-id").value = "";
    $("cal-form").reset();
    $("cal-preview").hidden = true;
    pendingPhoto = null;
    droppedFile = null;
    selectedItemIds = [];
    renderItemPicker();
    $("cal-submit").textContent = "기록 추가";
    const msg = $("cal-form-msg");
    msg.textContent = "";
    msg.classList.remove("error");

    renderEntries();
    showDayWeather(dateStr);

    $("cal-modal").hidden = false;
    document.body.style.overflow = "hidden";
    modalOpen = true;
  }
  function closeModal() {
    $("cal-modal").hidden = true;
    document.body.style.overflow = "";
    modalOpen = false;
    selectedDate = null;
  }

  // 그날 기록 상세 카드 렌더 (사진·설명·날씨/기온·의류·수정/삭제)
  function renderEntries() {
    const wrap = $("cal-entries");
    const empty = $("cal-entries-empty");
    const list = entriesOf(selectedDate);

    if (!list.length) {
      wrap.innerHTML = "";
      empty.hidden = false;
      return;
    }
    empty.hidden = true;

    wrap.innerHTML = list.map((e) => {
      // 사진
      const photo = e.photo
        ? `<img class="cal-detail-img" src="${e.photo}" alt="${esc(e.memo || "옷차림")}">`
        : `<span class="cal-detail-noimg">📝</span>`;

      // 제목: 설명(선택)이 있으면 설명, 없으면 기본 문구
      const title = esc(e.memo || "옷차림 기록");
      // 설명은 제목으로 이미 쓰므로 별도 줄은 표시하지 않음
      const desc = "";

      // 당시 날씨/기온 (저장된 실제 값만)
      let weatherRow = "";
      if (e.weather || (e.tmax != null && e.tmin != null)) {
        const w = e.weather ? esc(e.weather) : "";
        const t = (e.tmax != null && e.tmin != null)
          ? `최고 ${Math.round(e.tmax)}° · 최저 ${Math.round(e.tmin)}°` : "";
        weatherRow = `<p class="cal-detail-weather">${w}${w && t ? " · " : ""}${t}</p>`;
      }

      // 착용한 의류 (저장된 id로 옷장에서 조회, 삭제된 옷은 자동 제외)
      const items = itemsByIds(e.itemIds);
      const itemsRow = items.length
        ? `<ul class="cal-detail-items">` + items.map((it) =>
            `<li class="cal-detail-item"><span class="cal-detail-item-ico">${catIcon(it.category)}</span>${esc(it.name)}</li>`
          ).join("") + `</ul>`
        : "";

      return `
        <article class="cal-detail" data-id="${esc(e.id)}">
          <div class="cal-detail-photo">${photo}</div>
          <div class="cal-detail-body">
            <div class="cal-detail-head">
              <h4 class="cal-detail-title">${title}</h4>
              <span class="cal-detail-actions">
                <button class="cal-entry-edit" type="button" data-id="${esc(e.id)}" title="수정">✏️</button>
                <button class="cal-entry-del" type="button" data-id="${esc(e.id)}" title="삭제">🗑️</button>
              </span>
            </div>
            ${desc}
            ${weatherRow}
            ${itemsRow}
          </div>
        </article>`;
    }).join("");
  }

  // 그날 날씨 박스 (기본 지역 기준)
  async function showDayWeather(dateStr) {
    const box = $("cal-weather-box");
    box.hidden = true;
    // 이전 날짜의 값이 남지 않도록 초기화
    box.dataset.weather = "";
    box.dataset.tmax = "";
    box.dataset.tmin = "";
    const region = currentRegion();
    if (!region) return;

    // 미래 날짜는 과거 날씨가 없음 → 스킵
    if (dateStr > todayKey()) return;

    try {
      const w = await fetchDailyWeather(region, dateStr);
      if (!w) return;
      const [icon, desc] = wmo(w.code);
      $("cal-weather-icon").textContent = icon;
      $("cal-weather-desc").textContent = `${region.name} · ${desc}`;
      $("cal-weather-temp").textContent = `최고 ${Math.round(w.max)}° · 최저 ${Math.round(w.min)}°`;
      box.hidden = false;
      // 폼 제출 시 사용하려고 임시 저장
      box.dataset.weather = `${icon} ${desc}`;
      box.dataset.tmax = Math.round(w.max);
      box.dataset.tmin = Math.round(w.min);
    } catch {
      // 날씨 조회 실패해도 기록은 가능
    }
  }

  /* ---------- 사진 미리보기 ---------- */
  let pendingPhoto = null;
  let droppedFile = null;  // input.files 할당이 막힌 브라우저용 대체 보관
  function setupPreview() {
    const input = $("cal-photo");
    const preview = $("cal-preview");

    function showFile(file) {
      pendingPhoto = null;
      preview.src = URL.createObjectURL(file);
      preview.hidden = false;
    }

    input.addEventListener("change", () => {
      droppedFile = null; // 파일 선택창으로 고른 경우 대체 보관 해제
      const file = input.files && input.files[0];
      if (!file) {
        if (!pendingPhoto) preview.hidden = true;
        return;
      }
      showFile(file);
    });

    // 드래그 앤 드롭으로도 사진 선택 가능
    const drop = $("cal-drop");
    if (drop) {
      ["dragenter", "dragover"].forEach((ev) =>
        drop.addEventListener(ev, (e) => {
          e.preventDefault();
          drop.classList.add("dragover");
        })
      );
      ["dragleave", "dragend", "drop"].forEach((ev) =>
        drop.addEventListener(ev, (e) => {
          e.preventDefault();
          if (ev !== "drop") drop.classList.remove("dragover");
        })
      );
      drop.addEventListener("drop", (e) => {
        drop.classList.remove("dragover");
        const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
        if (!file) return;
        if (!file.type.startsWith("image/")) {
          $("cal-form-msg").textContent = "이미지 파일만 올릴 수 있어요.";
          $("cal-form-msg").classList.add("error");
          return;
        }
        // 드롭한 파일을 파일 입력에 넣어 저장 로직이 그대로 쓰이게 한다
        let assigned = false;
        try {
          const dt = new DataTransfer();
          dt.items.add(file);
          input.files = dt.files;
          assigned = input.files && input.files.length === 1;
        } catch (_) {
          assigned = false;
        }
        // 할당이 막힌 브라우저에서는 대체 변수에 보관해 저장 때 사용
        droppedFile = assigned ? null : file;
        showFile(file);
      });
    }
  }

  /* ---------- 기록 추가/수정 ---------- */
  function setupForm() {
    const form = $("cal-form");
    const msg = $("cal-form-msg");
    const submitBtn = $("cal-submit");

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!selectedDate) return;
      const memo = $("cal-memo").value.trim();

      submitBtn.disabled = true;
      msg.classList.remove("error");

      try {
        const file = ($("cal-photo").files && $("cal-photo").files[0]) || droppedFile;
        let photo = pendingPhoto;
        if (file) {
          msg.textContent = "사진을 처리하는 중...";
          photo = await fileToResizedDataUrl(file);
        }

        const all = loadAll();
        if (!Array.isArray(all[selectedDate])) all[selectedDate] = [];
        const list = all[selectedDate];
        const box = $("cal-weather-box");
        const hasWeather = !box.hidden;
        const weather = hasWeather ? (box.dataset.weather || "") : "";
        // 최고/최저 기온 (없으면 null)
        const tmax = hasWeather && box.dataset.tmax !== "" ? Number(box.dataset.tmax) : null;
        const tmin = hasWeather && box.dataset.tmin !== "" ? Number(box.dataset.tmin) : null;

        const itemIds = selectedItemIds.slice();

        // 사진과 착용감(입은 느낌)은 필수
        if (!photo) {
          msg.textContent = "사진을 올려 주세요.";
          msg.classList.add("error");
          submitBtn.disabled = false;
          return;
        }
        if (!memo) {
          msg.textContent = "입어보니 어땠는지 선택해 주세요.";
          msg.classList.add("error");
          submitBtn.disabled = false;
          return;
        }

        const editId = $("cal-edit-id").value;
        if (editId) {
          const idx = list.findIndex((x) => String(x.id) === String(editId));
          if (idx >= 0) {
            list[idx] = { ...list[idx], memo, photo: photo || null, itemIds };
          }
        } else {
          list.push({
            id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
            memo,             // 설명 (선택)
            itemIds,          // 연결한 옷장 옷 id 배열
            photo: photo || null,
            weather,          // 저장 시점의 그날 날씨 요약 (아이콘+설명)
            tmax,             // 그날 최고 기온
            tmin,             // 그날 최저 기온
            createdAt: Date.now(),
          });
        }
        saveAll(all);

        // 폼 초기화 + 목록/달력 갱신 (모달은 열어두어 계속 추가 가능)
        form.reset();
        $("cal-edit-id").value = "";
        $("cal-preview").hidden = true;
        pendingPhoto = null;
        droppedFile = null;
        selectedItemIds = [];
        renderItemPicker();
        $("cal-submit").textContent = "기록 추가";
        renderEntries();
        renderCalendar();
        msg.textContent = editId ? "수정되었어요!" : "기록되었어요!";
        setTimeout(() => { msg.textContent = ""; }, 1200);
      } catch (err) {
        const quota = err && err.name === "QuotaExceededError";
        msg.textContent = quota
          ? "저장 공간이 가득 찼어요. 사진 없는 기록으로 남기거나 오래된 기록을 지워 주세요."
          : `저장하지 못했어요: ${err.message}`;
        msg.classList.add("error");
      } finally {
        submitBtn.disabled = false;
      }
    });
  }

  /* ---------- 기록 수정/삭제 (이벤트 위임) ---------- */
  function setupEntryActions() {
    $("cal-entries").addEventListener("click", (e) => {
      const editBtn = e.target.closest(".cal-entry-edit");
      if (editBtn) {
        const entry = entriesOf(selectedDate).find((x) => String(x.id) === String(editBtn.dataset.id));
        if (!entry) return;
        $("cal-edit-id").value = entry.id;
        $("cal-memo").value = entry.memo || "";
        selectedItemIds = Array.isArray(entry.itemIds) ? entry.itemIds.slice() : [];
        renderItemPicker();
        pendingPhoto = entry.photo || null;
        droppedFile = null;
        const pv = $("cal-preview");
        if (entry.photo) { pv.src = entry.photo; pv.hidden = false; }
        else pv.hidden = true;
        $("cal-submit").textContent = "수정 저장";
        $("cal-memo").focus();
        // 폼이 보이도록 모달 상단으로 스크롤
        $("cal-form").scrollIntoView({ behavior: "smooth", block: "nearest" });
        return;
      }
      const delBtn = e.target.closest(".cal-entry-del");
      if (delBtn) {
        if (!confirm("이 기록을 삭제할까요?")) return;
        const all = loadAll();
        const list = Array.isArray(all[selectedDate]) ? all[selectedDate] : [];
        all[selectedDate] = list.filter((x) => String(x.id) !== String(delBtn.dataset.id));
        if (all[selectedDate].length === 0) delete all[selectedDate];
        saveAll(all);
        // 수정 중이던 항목을 지웠으면 폼 초기화
        if ($("cal-edit-id").value === delBtn.dataset.id) {
          $("cal-form").reset();
          $("cal-edit-id").value = "";
          $("cal-preview").hidden = true;
          pendingPhoto = null;
          droppedFile = null;
          selectedItemIds = [];
          renderItemPicker();
          $("cal-submit").textContent = "기록 추가";
        }
        renderEntries();
        renderCalendar();
      }
    });
  }

  /* ---------- 주 이동/모달 이벤트 ---------- */
  function setupToolbar() {
    $("cal-prev").addEventListener("click", () => gotoMonth(-1));
    $("cal-next").addEventListener("click", () => gotoMonth(1));
    $("cal-today").addEventListener("click", () => {
      const now = new Date();
      viewYear = now.getFullYear();
      viewMonth = now.getMonth();
      renderCalendar();
    });

    const saveBtn = $("cal-save");
    if (saveBtn) saveBtn.addEventListener("click", () => saveCalendarImage());
    const shareBtn = $("cal-share");
    if (shareBtn) shareBtn.addEventListener("click", () => shareCalendarImage());
  }

  // 캘린더(요일 머리글 + 날짜 그리드)를 이미지로 캡처해 Blob으로 반환
  async function captureCalendar() {
    if (typeof html2canvas !== "function") {
      throw new Error("이미지 생성 도구를 불러오지 못했어요. 인터넷 연결을 확인해 주세요.");
    }
    const target = document.querySelector(".cal-scroll-inner");
    if (!target) throw new Error("달력 화면을 찾지 못했어요.");
    const canvas = await html2canvas(target, {
      backgroundColor: "#ffffff",
      scale: 2,                 // 선명하게
      useCORS: true,
      windowWidth: target.scrollWidth,
    });
    return await new Promise((resolve) =>
      canvas.toBlob((b) => resolve(b), "image/png")
    );
  }

  function calendarFileName() {
    return `코디기록_${viewYear}-${pad2(viewMonth + 1)}.png`;
  }

  // 💾 이미지 저장 (다운로드)
  async function saveCalendarImage() {
    const btn = $("cal-save");
    const old = btn ? btn.textContent : "";
    try {
      if (btn) { btn.disabled = true; btn.textContent = "저장 중..."; }
      const blob = await captureCalendar();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = calendarFileName();
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    } catch (err) {
      alert(err.message || "이미지를 저장하지 못했어요.");
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = old; }
    }
  }

  // 🔗 공유 (navigator.share로 이미지 파일 공유, 미지원 시 다운로드로 대체)
  async function shareCalendarImage() {
    const btn = $("cal-share");
    const old = btn ? btn.textContent : "";
    try {
      if (btn) { btn.disabled = true; btn.textContent = "준비 중..."; }
      const blob = await captureCalendar();
      const file = new File([blob], calendarFileName(), { type: "image/png" });
      const shareData = {
        files: [file],
        title: "나의 코디 기록",
        text: `${viewYear}년 ${viewMonth + 1}월 코디 기록`,
      };
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share(shareData);
      } else {
        // 파일 공유 미지원: 다운로드로 대체
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = calendarFileName();
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 2000);
        alert("이 브라우저는 바로 공유를 지원하지 않아 이미지를 저장했어요. 저장된 사진을 SNS에 올려 주세요.");
      }
    } catch (err) {
      // 사용자가 공유를 취소한 경우(AbortError)는 조용히 넘어감
      if (err && err.name !== "AbortError") alert(err.message || "공유하지 못했어요.");
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = old; }
    }
  }

  function setupModal() {
    const modal = $("cal-modal");
    $("cal-close").addEventListener("click", closeModal);
    modal.querySelector(".ootd-modal-backdrop").addEventListener("click", closeModal);
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && modalOpen) closeModal();
    });
  }

  // 옷 선택기 (칩 토글)
  function setupItemPicker() {
    const wrap = $("cal-item-picker");
    if (!wrap) return;
    wrap.addEventListener("click", (e) => {
      const chip = e.target.closest(".cal-item-chip");
      if (!chip) return;
      const id = chip.dataset.id;
      if (selectedItemIds.some((x) => String(x) === String(id))) {
        selectedItemIds = selectedItemIds.filter((x) => String(x) !== String(id));
      } else {
        selectedItemIds.push(id);
      }
      renderItemPicker();
    });
  }

  /* ---------- 초기화 ---------- */
  function init() {
    const now = new Date();
    viewYear = now.getFullYear();
    viewMonth = now.getMonth();

    fillRegionSelect();
    setupToolbar();
    setupModal();
    setupPreview();
    setupForm();
    setupEntryActions();
    setupItemPicker();
    renderCalendar();

    // 캘린더 탭이 활성화될 때, 기본 지역이 비어 있으면 날씨 탭 지역으로 채움
    document.addEventListener("maintab:activated", (e) => {
      if (e.detail && e.detail.name === "calendar") {
        const sel = $("cal-region");
        if (sel && (sel.value === "" || REGIONS[Number(sel.value)] == null)) {
          const guessed = guessRegionFromWeatherTab();
          if (guessed != null) {
            sel.value = String(guessed);
            localStorage.setItem(REGION_KEY, String(guessed));
          }
        }
        renderCalendar();
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
