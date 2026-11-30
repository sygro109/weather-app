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
              <span class="ootd-temp-tag">${esc(String(p.temp))}℃</span>
            </div>
            <p class="ootd-card-review">${esc(p.review)}</p>
            <div class="ootd-card-foot">
              <span class="ootd-card-date">${formatDate(p.createdAt)}</span>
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
      const temp = $("ootd-temp").value.trim();
      const weather = $("ootd-weather").value;
      const review = $("ootd-review").value.trim();
      const file = $("ootd-photo").files && $("ootd-photo").files[0];

      if (temp === "" || !weather || !review || !file) {
        msg.textContent = "모든 항목을 채워 주세요.";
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
          temp: Number(temp),
          weather,
          review,
          photo,
          createdAt: Date.now(),
        });
        savePosts(posts);
        render();

        form.reset();
        $("ootd-preview").hidden = true;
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
