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
  const LIKED_KEY = "ootd-liked";   // 이 기기에서 좋아요 누른 글 id 목록

  /* ---------- AWS 백엔드 ----------
     Lambda(Function URL) → DynamoDB(글) + S3(사진)
     글 목록은 메모리 캐시(postsCache)에 두고, 조회/작성/삭제만 API로 처리 */
  const API_URL = "https://qkfx4h7amvnmkmabwqj2yge2ri0phjec.lambda-url.ap-southeast-2.on.aws/";
  let postsCache = [];   // 서버에서 받아온 글 목록 캐시

  // 서버 응답(photoUrl 등)을 화면 코드가 쓰는 형태(photo, weather 등)로 변환
  function normalizePost(p) {
    return {
      id: p.id,
      author: p.author || "익명",
      region: p.region || "",
      date: p.date || "",
      weather: p.weather || (p.weatherIcon ? `${p.weatherIcon} ${p.weatherDesc || ""}`.trim() : ""),
      tempMax: p.tempMax,
      tempMin: p.tempMin,
      review: p.review || "",
      photo: p.photo || p.photoUrl || "",   // S3 URL 또는 base64
      likes: Number(p.likes) || 0,
      createdAt: p.createdAt || 0,
    };
  }

  // 서버에서 글 목록 새로고침 → 캐시 갱신 → 화면 다시 그림
  async function refreshPosts() {
    try {
      const res = await fetch(API_URL, { method: "GET" });
      if (!res.ok) throw new Error(`서버 응답 오류 (${res.status})`);
      const data = await res.json();
      postsCache = Array.isArray(data) ? data.map(normalizePost) : [];
    } catch (err) {
      console.error("글 목록 불러오기 실패:", err);
      // 실패해도 화면은 유지 (캐시 그대로)
    }
    fillRegionFilter();
    render();
    openSharedPostFromUrl();   // 공유 링크(?post=ID)로 들어왔으면 해당 글 바로 열기
  }

  // 공유 링크 처리: URL에 ?post=ID 가 있으면 OOTD 탭을 열고 해당 글 상세를 띄운다
  let sharedPostHandled = false;
  function openSharedPostFromUrl() {
    if (sharedPostHandled) return;         // 최초 1회만
    const params = new URLSearchParams(location.search);
    const postId = params.get("post");
    if (!postId) return;
    const post = postsCache.find((p) => String(p.id) === String(postId));
    if (!post) return;                      // 아직 목록에 없으면 다음 로드 때
    sharedPostHandled = true;
    if (typeof window.switchMainTab === "function") window.switchMainTab("ootd");
    openPostView(postId);                   // 해당 글 상세 모달 열기
  }

  const MAX_WIDTH = 800;      // 사진 리사이즈 기준 가로폭(px)
  const JPEG_QUALITY = 0.8;

  // 화면 필터 상태
  let sortMode = "latest";    // latest | popular
  let regionFilter = "";      // "" = 전체 지역

  /* ---------- 좋아요 (기기당 localStorage) ---------- */
  function loadLiked() {
    try {
      const raw = localStorage.getItem(LIKED_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      return new Set(Array.isArray(arr) ? arr.map(String) : []);
    } catch { return new Set(); }
  }
  let likedSet = loadLiked();
  function saveLiked() {
    try { localStorage.setItem(LIKED_KEY, JSON.stringify([...likedSet])); } catch {}
  }
  function hasLiked(id) { return likedSet.has(String(id)); }
  // 글의 likes 수를 ±1 하고 기기 기록을 토글
  function toggleLike(id) {
    // 좋아요 수는 이 기기 캐시에서 ±1 (서버 반영은 과제 범위 밖 — 기기별 표시)
    const post = postsCache.find((p) => String(p.id) === String(id));
    if (!post) return;
    if (hasLiked(id)) {
      post.likes = Math.max(0, (Number(post.likes) || 0) - 1);
      likedSet.delete(String(id));
    } else {
      post.likes = (Number(post.likes) || 0) + 1;
      likedSet.add(String(id));
    }
    saveLiked();
    render();
  }

  /* ---------- 게시글 공유 (기기 기본 공유 → 실패 시 링크 복사) ---------- */
  async function sharePost(id) {
    const post = postsCache.find((p) => String(p.id) === String(id));
    if (!post) return;
    const text = `[오늘 뭐 입지?] ${post.region} ${post.weather || ""}\n"${post.review}"`;
    // 글 ID를 붙인 링크 → 이 링크로 들어오면 OOTD 탭에서 해당 글로 바로 이동
    const url = `${location.origin}${location.pathname}?tab=ootd&post=${encodeURIComponent(id)}`;
    const shareData = { title: "오늘 뭐 입지? OOTD", text, url };

    // 1) 기기 기본 공유 시트 (모바일·지원 브라우저) — 인스타/카톡 등으로 바로 보내기
    if (navigator.share) {
      try {
        await navigator.share(shareData);
        return;
      } catch (err) {
        if (err && err.name === "AbortError") return; // 사용자가 취소한 경우
        // 그 외 실패는 아래 복사로 폴백
      }
    }
    // 2) 미지원 환경(일부 데스크톱): 클립보드에 내용+링크 복사
    try {
      await navigator.clipboard.writeText(`${text}\n${url}`);
      alert("공유 내용을 복사했어요. 원하는 앱에 붙여넣어 공유하세요!");
    } catch {
      alert("이 브라우저에서는 공유를 지원하지 않아요. 주소창의 링크를 복사해 공유해 주세요.");
    }
  }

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
  // 4개 탭(오늘의 추천 / 오늘의 코디 / 내 옷장 / 옷차림 캘린더)을 모두 처리.
  // 전역 window.switchMainTab 로 노출해 다른 스크립트(closet.js, calendar.js)도 사용.
  function setupTabs() {
    const tabs = {
      weather:  { btn: $("tab-weather"),  panel: $("panel-weather") },
      ootd:     { btn: $("tab-ootd"),     panel: $("panel-ootd") },
      closet:   { btn: $("tab-closet"),   panel: $("panel-closet") },
      calendar: { btn: $("tab-calendar"), panel: $("panel-calendar") },
    };

    const subtitle = document.querySelector(".subtitle");
    const weatherSubtitle = subtitle ? subtitle.textContent : "";
    const SUBTITLES = {
      weather: weatherSubtitle,
      ootd: "날씨에 맞춰 입은 착장을 공유하고 둘러보세요",
      closet: "내 옷을 등록하고 날씨에 맞는 코디를 추천받으세요",
      calendar: "날짜별로 그날 입은 옷차림을 기록해 보세요",
    };

    function activate(name) {
      Object.entries(tabs).forEach(([key, t]) => {
        if (!t.btn || !t.panel) return;
        const on = key === name;
        t.btn.classList.toggle("active", on);
        t.btn.setAttribute("aria-selected", String(on));
        t.panel.hidden = !on;
      });
      if (subtitle && SUBTITLES[name] != null) subtitle.textContent = SUBTITLES[name];
      // 다른 스크립트가 탭 활성화를 감지할 수 있게 이벤트 발생
      document.dispatchEvent(new CustomEvent("maintab:activated", { detail: { name } }));
    }

    Object.entries(tabs).forEach(([key, t]) => {
      if (t.btn) t.btn.addEventListener("click", () => activate(key));
    });

    // 다른 스크립트에서 탭 전환이 필요할 때 사용
    window.switchMainTab = activate;
  }

  /* ---------- 저장소 (AWS 기반, 조회는 메모리 캐시) ---------- */
  // 화면 코드는 이 함수로 글 목록을 읽는다 (서버에서 받아온 캐시 반환)
  function loadPosts() {
    return postsCache.slice();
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

  // "서울특별시" → "서울", "경기도" → "경기" 등 핀 뱃지용 짧은 이름
  function shortRegion(name) {
    if (!name) return "";
    return String(name)
      .replace(/특별자치시$|특별자치도$|특별시$|광역시$|자치도$|도$/u, "")
      .trim() || name;
  }

  /* ---------- 목록 렌더 (필터·정렬 적용) ---------- */
  function render() {
    const all = loadPosts();
    const list = $("ootd-list");
    const empty = $("ootd-empty");
    const count = $("ootd-count");

    count.textContent = String(all.length);

    // 1) 지역 필터
    let posts = regionFilter ? all.filter((p) => p.region === regionFilter) : all.slice();

    // 2) 정렬: 인기순(좋아요 내림차순, 동률이면 최신) / 최신순
    if (sortMode === "popular") {
      posts.sort((a, b) => {
        const la = Number(a.likes) || 0, lb = Number(b.likes) || 0;
        if (lb !== la) return lb - la;
        return (b.createdAt || 0) - (a.createdAt || 0);
      });
    } else {
      posts.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    }

    if (posts.length === 0) {
      empty.hidden = false;
      empty.textContent = all.length
        ? "이 조건에 맞는 게시글이 없어요."
        : "아직 게시글이 없어요. 첫 착장을 공유해 보세요!";
      list.innerHTML = "";
      return;
    }
    empty.hidden = true;

    list.innerHTML = posts
      .map((p) => {
        const likes = Number(p.likes) || 0;
        const liked = hasLiked(p.id);
        const author = esc(p.author || "익명");
        // 지역을 짧게 (서울특별시 → 서울, 경기도 → 경기)
        const regionShort = shortRegion(p.region);
        return `
        <article class="ootd-card" data-id="${p.id}">
          <div class="ootd-card-photo">
            <img class="ootd-card-img" src="${p.photo}" alt="착장 사진">
            ${regionShort ? `<span class="ootd-pin">📍 ${esc(regionShort)}</span>` : ""}
          </div>
          <div class="ootd-card-body">
            <div class="ootd-card-author-row">
              <span class="ootd-avatar" aria-hidden="true">🧑</span>
              <div class="ootd-author-text">
                <span class="ootd-card-author">${author}</span>
                <span class="ootd-card-date">${esc(formatPostDate(p.date))}</span>
              </div>
            </div>
            <p class="ootd-card-review">${esc(p.review)}</p>
            <div class="ootd-card-foot">
              <span class="ootd-card-weather-mini">${esc(p.weather)} ${esc(String(p.tempMax))}°/${esc(String(p.tempMin))}°</span>
              <div class="ootd-card-actions">
                <button class="ootd-like ${liked ? "liked" : ""}" type="button" data-id="${p.id}" aria-pressed="${liked}" title="좋아요">
                  ${liked ? "❤️" : "🤍"} <span class="ootd-like-count">${likes}</span>
                </button>
                <button class="ootd-share" type="button" data-id="${p.id}" title="공유하기">🔗</button>
                <button class="ootd-del" type="button" data-id="${p.id}" title="삭제">🗑️</button>
              </div>
            </div>
          </div>
        </article>`;
      })
      .join("");
  }

  /* ---------- 지역 필터 드롭다운 채우기 (게시글에 있는 지역만) ---------- */
  function fillRegionFilter() {
    const sel = $("ootd-filter-region");
    if (!sel) return;
    const current = sel.value;
    const regions = [...new Set(loadPosts().map((p) => p.region).filter(Boolean))];
    sel.innerHTML = '<option value="">전체 지역</option>' +
      regions.map((r) => `<option value="${esc(r)}">${esc(r)}</option>`).join("");
    // 선택 유지 (해당 지역이 아직 있으면)
    if ([...sel.options].some((o) => o.value === current)) sel.value = current;
    else regionFilter = sel.value;
  }

  /* ---------- 카드 버튼 (삭제·좋아요, 이벤트 위임) ---------- */
  function setupCardActions() {
    $("ootd-list").addEventListener("click", (e) => {
      const likeBtn = e.target.closest(".ootd-like");
      if (likeBtn) {
        toggleLike(likeBtn.dataset.id);
        return;
      }
      const shareBtn = e.target.closest(".ootd-share");
      if (shareBtn) {
        sharePost(shareBtn.dataset.id);
        return;
      }
      const delBtn = e.target.closest(".ootd-del");
      if (delBtn) {
        const id = delBtn.dataset.id;
        if (!confirm("이 게시글을 삭제할까요?")) return;
        (async () => {
          try {
            const res = await fetch(`${API_URL}?id=${encodeURIComponent(id)}`, { method: "DELETE" });
            if (!res.ok) throw new Error(`서버 응답 오류 (${res.status})`);
            await refreshPosts();   // 서버에서 다시 받아와 화면 갱신
          } catch (err) {
            alert("삭제하지 못했어요: " + err.message);
          }
        })();
        return;
      }
      // 카드(사진)를 클릭/탭하면 상세 모달로 크게 보기 (데스크톱·모바일 공통)
      const card = e.target.closest(".ootd-card");
      if (card) {
        openPostView(card.dataset.id);
      }
    });
  }

  // 게시글 상세 모달 열기 (카드 클릭 또는 공유 링크 진입)
  function openPostView(id) {
    const post = postsCache.find((p) => String(p.id) === String(id));
    const modal = $("ootd-view-modal");
    const content = $("ootd-view-content");
    if (!post || !modal || !content) return;

    const liked = hasLiked(post.id);
    const likes = Number(post.likes) || 0;
    const author = esc(post.author || "익명");
    content.innerHTML = `
      <div class="ootd-view-photo"><img src="${post.photo}" alt="착장 사진"></div>
      <div class="ootd-view-author">
        <span class="ootd-avatar" aria-hidden="true">🧑</span>
        <div class="ootd-author-text">
          <span class="ootd-card-author">${author}</span>
          <span class="ootd-card-date">${esc(formatPostDate(post.date))}</span>
        </div>
      </div>
      <p class="ootd-view-review">${esc(post.review)}</p>
      <p class="ootd-view-weather">📍 ${esc(post.region || "")} · ${esc(post.weather || "")} ${esc(String(post.tempMax))}°/${esc(String(post.tempMin))}°</p>
      <div class="ootd-view-actions">
        <button class="ootd-like ${liked ? "liked" : ""}" type="button" data-id="${post.id}" aria-pressed="${liked}" title="좋아요">
          ${liked ? "❤" : "🤍"} <span class="ootd-like-count">${likes}</span>
        </button>
        <button class="ootd-share" type="button" data-id="${post.id}" title="공유하기">🔗 공유</button>
        <button class="ootd-del" type="button" data-id="${post.id}" title="삭제">🗑 삭제</button>
      </div>`;

    // 상세 모달 안의 좋아요/공유/삭제 처리
    content.onclick = (ev) => {
      const likeBtn = ev.target.closest(".ootd-like");
      if (likeBtn) { toggleLike(likeBtn.dataset.id); closePostView(); return; }
      const shareBtn = ev.target.closest(".ootd-share");
      if (shareBtn) { sharePost(shareBtn.dataset.id); return; }
      const delBtn = ev.target.closest(".ootd-del");
      if (delBtn) {
        if (!confirm("이 게시글을 삭제할까요?")) return;
        (async () => {
          try {
            const res = await fetch(`${API_URL}?id=${encodeURIComponent(delBtn.dataset.id)}`, { method: "DELETE" });
            if (!res.ok) throw new Error(`서버 응답 오류 (${res.status})`);
            closePostView();
            await refreshPosts();
          } catch (err) {
            alert("삭제하지 못했어요: " + err.message);
          }
        })();
      }
    };

    modal.hidden = false;
    document.body.style.overflow = "hidden";
  }

  function closePostView() {
    const modal = $("ootd-view-modal");
    if (modal) modal.hidden = true;
    document.body.style.overflow = "";
  }

  /* ---------- 필터 바 이벤트 ---------- */
  function setupFilters() {
    document.querySelectorAll(".ootd-sort-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".ootd-sort-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        sortMode = btn.dataset.sort;
        render();
      });
    });
    const regionSel = $("ootd-filter-region");
    if (regionSel) {
      regionSel.addEventListener("change", () => {
        regionFilter = regionSel.value;
        render();
      });
    }
  }

  /* ---------- 작성 모달 열기/닫기 ---------- */
  function setupModal() {
    const modal = $("ootd-modal");
    const open = () => { modal.hidden = false; document.body.style.overflow = "hidden"; };
    const close = () => { modal.hidden = true; document.body.style.overflow = ""; };
    $("ootd-open").addEventListener("click", open);
    $("ootd-close").addEventListener("click", close);
    // 배경 클릭으로 닫기
    modal.querySelector(".ootd-modal-backdrop").addEventListener("click", close);
    // ESC로 닫기
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !modal.hidden) close();
    });
    return { open, close };
  }
  let modalCtrl = null;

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
  let droppedFile = null;  // input.files 할당이 막힌 브라우저용 대체 보관
  function setupPreview() {
    const input = $("ootd-photo");
    const preview = $("ootd-preview");

    function showFile(file) {
      preview.src = URL.createObjectURL(file);
      preview.hidden = false;
    }

    input.addEventListener("change", () => {
      droppedFile = null;
      const file = input.files && input.files[0];
      if (!file) {
        preview.hidden = true;
        return;
      }
      showFile(file);
    });

    // 드래그 앤 드롭으로도 사진 선택 가능
    const drop = $("ootd-drop");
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
          const msg = $("ootd-form-msg");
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

  /* ---------- 글 작성 ---------- */
  function setupForm() {
    const form = $("ootd-form");
    const msg = $("ootd-form-msg");
    const submitBtn = $("ootd-submit");

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const review = $("ootd-review").value.trim();
      const file = ($("ootd-photo").files && $("ootd-photo").files[0]) || droppedFile;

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
        const photoBase64 = await fileToResizedDataUrl(file);
        msg.textContent = "서버에 올리는 중...";

        // AWS(Lambda)로 전송 → Lambda가 사진은 S3, 글은 DynamoDB에 저장
        // Content-Type 헤더를 생략해 CORS preflight를 피함 (Lambda는 본문을 JSON으로 파싱)
        const res = await fetch(API_URL, {
          method: "POST",
          body: JSON.stringify({
            author: "익명",
            region: fetchedWeather.regionName,
            date: fetchedWeather.date,
            weather: `${fetchedWeather.icon} ${fetchedWeather.desc}`,
            weatherIcon: fetchedWeather.icon,
            weatherDesc: fetchedWeather.desc,
            tempMax: fetchedWeather.max,
            tempMin: fetchedWeather.min,
            review,
            photoBase64,
          }),
        });
        if (!res.ok) throw new Error(`서버 응답 오류 (${res.status})`);

        await refreshPosts();   // 서버에서 최신 목록 다시 받아와 화면 갱신

        form.reset();
        droppedFile = null;
        $("ootd-preview").hidden = true;
        $("ootd-weather-box").hidden = true;
        fetchedWeather = null;
        $("ootd-date").max = todayStr();
        msg.textContent = "게시되었어요!";
        setTimeout(() => {
          msg.textContent = "";
          if (modalCtrl) modalCtrl.close();
        }, 900);
      } catch (err) {
        msg.textContent = `게시하지 못했어요: ${err.message}`;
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
    setupCardActions();
    setupFilters();
    modalCtrl = setupModal();
    setupViewModal();
    fillRegionFilter();
    render();
    refreshPosts();   // 서버(AWS)에서 글 목록 불러오기
  }

  // 게시글 상세 모달 닫기(X 버튼·배경 클릭)
  function setupViewModal() {
    const modal = $("ootd-view-modal");
    if (!modal) return;
    const closeBtn = $("ootd-view-close");
    if (closeBtn) closeBtn.addEventListener("click", closePostView);
    modal.addEventListener("click", (e) => {
      if (e.target.classList.contains("ootd-modal-backdrop")) closePostView();
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
