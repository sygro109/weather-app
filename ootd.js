/* ──────────────────────────────────────────────
   OOTD 게시판 (프로토타입)
   - 저장: localStorage (백엔드 연동 전 임시)
   - 사진: 리사이즈 후 base64로 저장 (용량 절약)
   - 나중에 저장 부분만 AWS(S3 + DynamoDB + API)로 교체 예정
   ────────────────────────────────────────────── */
(function () {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const STORE_KEY = "ootd-posts";
  const MAX_WIDTH = 800;      // 사진 리사이즈 기준 가로폭(px)
  const JPEG_QUALITY = 0.8;

  // 시/도 대표 좌표 (날씨 탭 app.js의 PROVINCES와 동일)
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

  // WMO 코드 → [아이콘, 설명]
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

  // 날짜별 조회한 날씨를 임시 보관 (게시 시 사용)
  let fetchedWeather = null;

  /* ---------- 탭 전환 ---------- */
  function setupTabs() {
    const tabWeather = $("tab-weather");
    const tabOotd = $("tab-ootd");
    const panelWeather = $("panel-weather");
    const panelOotd = $("panel-ootd");

    const subtitle = document.querySelector(".header .subtitle");
    const weatherSubtitle = subtitle ? subtitle.textContent : "";

    function activate(tab) {
      const isOotd = tab === "ootd";
      tabOotd.classList.toggle("active", isOotd);
      tabWeather.classList.toggle("active", !isOotd);
      tabOotd.setAttribute("aria-selected", String(isOotd));
      tabWeather.setAttribute("aria-selected", String(!isOotd));
      panelOotd.hidden = !isOotd;
      panelWeather.hidden = isOotd;

      // 헤더 문구만 탭에 맞게 (배경은 날씨 탭과 동일하게 유지)
      if (subtitle) {
        subtitle.textContent = isOotd
          ? "날씨에 맞춰 입은 착장을 공유하고 둘러보세요"
          : weatherSubtitle;
      }
    }

    tabWeather.addEventListener("click", () => activate("weather"));
    tabOotd.addEventListener("click", () => activate("ootd"));
  }

  /* ---------- 저장소 ---------- */
  function loadPosts() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  function savePosts(posts) {
    localStorage.setItem(STORE_KEY, JSON.stringify(posts));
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

  /* ---------- HTML 이스케이프 (사용자 입력 안전 처리) ---------- */
  function esc(str) {
    return String(str).replace(/[&<>"']/g, (c) => (
      { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]
    ));
  }

  /* ---------- 날짜 표시 ---------- */
  function formatDate(ts) {
    const d = new Date(ts);
    return `${d.getMonth() + 1}월 ${d.getDate()}일 ` +
      `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  }

  // "2026-11-20" → "11월 20일"
  function formatPostDate(dateStr) {
    const parts = String(dateStr).split("-");
    if (parts.length !== 3) return dateStr || "";
    return `${Number(parts[1])}월 ${Number(parts[2])}일`;
  }

  /* ---------- 목록 렌더 ---------- */
  function render() {
    const posts = loadPosts();
    const list = $("ootd-list");
    const empty = $("ootd-empty");
    const count = $("ootd-count");

    count.textContent = posts.length ? `(${posts.length})` : "";

    if (posts.length === 0) {
      empty.hidden = false;
      list.innerHTML = "";
      return;
    }
    empty.hidden = true;

    // 최신 글이 위로
    list.innerHTML = posts
      .slice()
      .reverse()
      .map((p) => `
        <article class="ootd-card" data-id="${p.id}">
          <img class="ootd-card-img" src="${p.photo}" alt="착장 사진">
          <div class="ootd-card-body">
            <div class="ootd-card-weather">
              <span class="ootd-weather-tag">${esc(p.weather)}</span>
              <span class="ootd-temp-tag">${esc(String(p.tempMax))}° / ${esc(String(p.tempMin))}°</span>
            </div>
            ${p.region ? `<p class="ootd-card-meta">${esc(p.region)} · ${esc(formatPostDate(p.date))}</p>` : ""}
            <p class="ootd-card-review">${esc(p.review)}</p>
            <div class="ootd-card-foot">
              <span class="ootd-card-date">${formatDate(p.createdAt)} 작성</span>
              <button class="ootd-del" type="button" data-id="${p.id}">삭제</button>
            </div>
          </div>
        </article>
      `)
      .join("");
  }

  /* ---------- 삭제 (이벤트 위임) ---------- */
  function setupDelete() {
    $("ootd-list").addEventListener("click", (e) => {
      const btn = e.target.closest(".ootd-del");
      if (!btn) return;
      const id = btn.dataset.id;
      if (!confirm("이 게시글을 삭제할까요?")) return;
      const posts = loadPosts().filter((p) => String(p.id) !== String(id));
      savePosts(posts);
      render();
    });
  }

  /* ---------- 지역 드롭다운 + 날짜 ---------- */
  function todayStr() {
    const d = new Date();
    const off = d.getTimezoneOffset() * 60000;
    return new Date(d - off).toISOString().slice(0, 10);
  }

  function setupRegionAndDate() {
    const regionSel = $("ootd-region");
    REGIONS.forEach((r, i) => {
      const opt = document.createElement("option");
      opt.value = String(i);
      opt.textContent = r.name;
      regionSel.appendChild(opt);
    });
    // 날짜는 오늘까지만 선택 가능 (미래 차단)
    const dateInput = $("ootd-date");
    dateInput.max = todayStr();

    regionSel.addEventListener("change", tryFetchWeather);
    dateInput.addEventListener("change", tryFetchWeather);
  }

  /* ---------- 과거/오늘 날씨 조회 ---------- */
  // 최근 날짜는 forecast API, 데이터가 없으면 archive API로 폴백
  async function fetchDailyWeather(region, date) {
    const common = `latitude=${region.lat}&longitude=${region.lon}` +
      `&daily=weather_code,temperature_2m_max,temperature_2m_min` +
      `&timezone=Asia/Seoul&start_date=${date}&end_date=${date}`;

    const tryUrl = async (base) => {
      const res = await fetch(`${base}?${common}`);
      if (!res.ok) return null;
      const data = await res.json();
      const d = data.daily;
      if (!d || !d.time || d.time.length === 0) return null;
      if (d.temperature_2m_max[0] == null) return null;
      return {
        code: d.weather_code[0],
        max: d.temperature_2m_max[0],
        min: d.temperature_2m_min[0],
      };
    };

    // 1차: forecast (최근 며칠 ~ 오늘 커버)
    let r = await tryUrl("https://api.open-meteo.com/v1/forecast");
    // 2차: archive (오래된 과거)
    if (!r) r = await tryUrl("https://archive-api.open-meteo.com/v1/archive");
    return r;
  }

  async function tryFetchWeather() {
    const box = $("ootd-weather-box");
    const regionIdx = $("ootd-region").value;
    const date = $("ootd-date").value;
    fetchedWeather = null;
    box.hidden = true;

    if (regionIdx === "" || !date) return;

    const region = REGIONS[Number(regionIdx)];
    const msg = $("ootd-form-msg");
    msg.classList.remove("error");
    msg.textContent = "그날 날씨를 불러오는 중...";

    try {
      const w = await fetchDailyWeather(region, date);
      if (!w) {
        msg.textContent = "그날 날씨 데이터를 찾지 못했어요. 다른 날짜를 골라 주세요.";
        msg.classList.add("error");
        return;
      }
      const [icon, desc] = wmo(w.code);
      fetchedWeather = {
        regionName: region.name,
        date,
        code: w.code,
        icon,
        desc,
        max: Math.round(w.max),
        min: Math.round(w.min),
      };
      $("ootd-weather-icon").textContent = icon;
      $("ootd-weather-desc").textContent = desc;
      $("ootd-weather-temp").textContent = `최고 ${fetchedWeather.max}° · 최저 ${fetchedWeather.min}°`;
      box.hidden = false;
      msg.textContent = "";
    } catch (err) {
      msg.textContent = `날씨를 불러오지 못했어요: ${err.message}`;
      msg.classList.add("error");
    }
  }

  /* ---------- 사진 미리보기 ---------- */
  function setupPreview() {
    const input = $("ootd-photo");
    const preview = $("ootd-preview");
    input.addEventListener("change", () => {
      const file = input.files && input.files[0];
      if (!file) {
        preview.hidden = true;
        return;
      }
      const url = URL.createObjectURL(file);
      preview.src = url;
      preview.hidden = false;
    });
  }

  /* ---------- 글 작성 ---------- */
  function setupForm() {
    const form = $("ootd-form");
    const msg = $("ootd-form-msg");
    const submitBtn = $("ootd-submit");

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const review = $("ootd-review").value.trim();
      const file = $("ootd-photo").files && $("ootd-photo").files[0];

      if (!fetchedWeather) {
        msg.textContent = "지역과 날짜를 골라 그날 날씨를 먼저 불러와 주세요.";
        msg.classList.add("error");
        return;
      }
      if (!review || !file) {
        msg.textContent = "사진과 후기를 모두 채워 주세요.";
        msg.classList.add("error");
        return;
      }

      submitBtn.disabled = true;
      msg.classList.remove("error");
      msg.textContent = "사진을 처리하는 중...";

      try {
        const photo = await fileToResizedDataUrl(file);
        const posts = loadPosts();
        posts.push({
          id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
          region: fetchedWeather.regionName,
          date: fetchedWeather.date,
          weather: `${fetchedWeather.icon} ${fetchedWeather.desc}`,
          tempMax: fetchedWeather.max,
          tempMin: fetchedWeather.min,
          review,
          photo,
          createdAt: Date.now(),
        });
        savePosts(posts);
        render();

        form.reset();
        $("ootd-preview").hidden = true;
        $("ootd-weather-box").hidden = true;
        fetchedWeather = null;
        $("ootd-date").max = todayStr();
        msg.textContent = "게시되었어요!";
        setTimeout(() => { msg.textContent = ""; }, 2000);
      } catch (err) {
        // localStorage 용량 초과 등
        const quota = err && err.name === "QuotaExceededError";
        msg.textContent = quota
          ? "저장 공간이 가득 찼어요. 오래된 글을 지워 주세요."
          : `게시하지 못했어요: ${err.message}`;
        msg.classList.add("error");
      } finally {
        submitBtn.disabled = false;
      }
    });
  }

  function init() {
    setupTabs();
    setupRegionAndDate();
    setupPreview();
    setupForm();
    setupDelete();
    render();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
