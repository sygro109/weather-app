/* ──────────────────────────────────────────────
   지역 날씨 조회 — Open-Meteo 공개 API 사용
   (API 키 불필요, 비상업 무료)
   ────────────────────────────────────────────── */

// 시/도 대표 좌표 (도청·시청 소재지 기준)
// 지역(시/도)만 선택하면 바로 날씨를 조회합니다.
const PROVINCES = [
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

// WMO 날씨 코드 → 아이콘 + 한글 설명
// 참고: Open-Meteo weather_code (WMO 코드) 매핑
const WEATHER_CODE = {
  0:  ["☀️", "맑음"],
  1:  ["🌤️", "대체로 맑음"],
  2:  ["⛅", "구름 조금"],
  3:  ["☁️", "흐림"],
  45: ["🌫️", "안개"],
  48: ["🌫️", "서리 안개"],
  51: ["🌦️", "약한 이슬비"],
  53: ["🌦️", "이슬비"],
  55: ["🌧️", "강한 이슬비"],
  56: ["🌧️", "약한 어는 이슬비"],
  57: ["🌧️", "어는 이슬비"],
  61: ["🌦️", "약한 비"],
  63: ["🌧️", "비"],
  65: ["🌧️", "강한 비"],
  66: ["🌧️", "약한 어는 비"],
  67: ["🌧️", "어는 비"],
  71: ["🌨️", "약한 눈"],
  73: ["🌨️", "눈"],
  75: ["❄️", "강한 눈"],
  77: ["🌨️", "싸락눈"],
  80: ["🌦️", "약한 소나기"],
  81: ["🌧️", "소나기"],
  82: ["⛈️", "강한 소나기"],
  85: ["🌨️", "약한 눈 소나기"],
  86: ["❄️", "강한 눈 소나기"],
  95: ["⛈️", "뇌우"],
  96: ["⛈️", "뇌우(우박 동반)"],
  99: ["⛈️", "강한 뇌우(우박 동반)"],
};

// WMO 코드 → 배경 분위기 그룹 (맑음/구름/비/눈/뇌우)
function weatherGroup(code) {
  if (code === 0 || code === 1) return "clear";
  if (code === 2 || code === 3 || code === 45 || code === 48) return "cloud";
  if (code >= 95) return "storm";
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return "snow";
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return "rain";
  return "cloud";
}

// 미세먼지(PM) 농도 → 환경부 통합대기환경지수(CAI) 등급 (㎍/㎥)
const PM25_GRADE = [
  { max: 15,  label: "좋음",     cls: "good" },
  { max: 35,  label: "보통",     cls: "normal" },
  { max: 75,  label: "나쁨",     cls: "bad" },
  { max: Infinity, label: "매우나쁨", cls: "very-bad" },
];
const PM10_GRADE = [
  { max: 30,  label: "좋음",     cls: "good" },
  { max: 80,  label: "보통",     cls: "normal" },
  { max: 150, label: "나쁨",     cls: "bad" },
  { max: Infinity, label: "매우나쁨", cls: "very-bad" },
];

function gradeOf(value, table) {
  if (value == null || Number.isNaN(value)) return { label: "–", cls: "" };
  return table.find((g) => value <= g.max);
}

const $ = (id) => document.getElementById(id);

// 1) 시/도 드롭다운 채우기
function fillProvinces() {
  const select = $("province");
  PROVINCES.forEach((p, i) => {
    const opt = document.createElement("option");
    opt.value = String(i);
    opt.textContent = p.name;
    select.appendChild(opt);
  });
}

// 2) 상태 메시지 표시
function setStatus(msg, isError = false) {
  const el = $("status");
  el.textContent = msg;
  el.classList.toggle("error", isError);
}

// 3) 날씨 가져오기
async function fetchWeather(region) {
  const url = new URL("https://api.open-meteo.com/v1/forecast");
  url.searchParams.set("latitude", region.lat);
  url.searchParams.set("longitude", region.lon);
  url.searchParams.set(
    "current",
    "temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,precipitation,weather_code"
  );
  url.searchParams.set(
    "hourly",
    "temperature_2m,precipitation_probability,weather_code"
  );
  url.searchParams.set(
    "daily",
    "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max"
  );
  url.searchParams.set("forecast_days", "7");
  url.searchParams.set("timezone", "Asia/Seoul");

  const res = await fetch(url);
  if (!res.ok) throw new Error(`서버 응답 오류 (${res.status})`);
  const data = await res.json();
  if (!data.current) throw new Error("날씨 데이터를 찾을 수 없어요");
  return data;
}

// 3-1) 미세먼지 가져오기 (엔드포인트가 달라 별도 호출)
async function fetchAirQuality(region) {
  const url = new URL("https://air-quality-api.open-meteo.com/v1/air-quality");
  url.searchParams.set("latitude", region.lat);
  url.searchParams.set("longitude", region.lon);
  url.searchParams.set("current", "pm2_5,pm10");
  url.searchParams.set("timezone", "Asia/Seoul");

  const res = await fetch(url);
  if (!res.ok) throw new Error(`대기질 응답 오류 (${res.status})`);
  return res.json();
}

// 4-A) 미세먼지 그리기
function renderAir(air) {
  const c = air && air.current;
  const pm25 = c ? c.pm2_5 : null;
  const pm10 = c ? c.pm10 : null;
  const g25 = gradeOf(pm25, PM25_GRADE);
  const g10 = gradeOf(pm10, PM10_GRADE);

  $("air-pm25").textContent = pm25 == null ? "– " : `${Math.round(pm25)} `;
  $("air-pm10").textContent = pm10 == null ? "– " : `${Math.round(pm10)} `;

  const b25 = $("air-pm25-grade");
  const b10 = $("air-pm10-grade");
  b25.textContent = g25.label;
  b10.textContent = g10.label;
  b25.className = `air-badge ${g25.cls}`;
  b10.className = `air-badge ${g10.cls}`;

  $("air").hidden = false;
}

function airError() {
  // 미세먼지만 실패해도 나머지 날씨는 보여줌
  $("air-pm25").textContent = "– ";
  $("air-pm10").textContent = "– ";
  $("air-pm25-grade").textContent = "조회 실패";
  $("air-pm25-grade").className = "air-badge";
  $("air-pm10-grade").textContent = "조회 실패";
  $("air-pm10-grade").className = "air-badge";
  $("air").hidden = false;
}

// 4-B) 시간별(앞으로 24시간) 그리기
function renderHourly(data) {
  const h = data.hourly;
  const wrap = $("hourly-list");
  wrap.innerHTML = "";
  if (!h || !h.time) {
    $("hourly").hidden = true;
    return;
  }

  const now = new Date(data.current.time);
  let start = h.time.findIndex((t) => new Date(t) >= now);
  if (start < 0) start = 0;
  const end = Math.min(start + 24, h.time.length);

  for (let i = start; i < end; i++) {
    const t = new Date(h.time[i]);
    const [icon] = WEATHER_CODE[h.weather_code[i]] || ["❓"];
    const temp = Math.round(h.temperature_2m[i]);
    const pop = h.precipitation_probability ? h.precipitation_probability[i] : null;

    const item = document.createElement("div");
    item.className = "hour-item";
    item.innerHTML =
      `<span class="hour-time">${String(t.getHours()).padStart(2, "0")}시</span>` +
      `<span class="hour-icon">${icon}</span>` +
      `<span class="hour-temp">${temp}°</span>` +
      `<span class="hour-pop">${pop == null ? "" : "💧" + pop + "%"}</span>`;
    wrap.appendChild(item);
  }
  $("hourly").hidden = false;
}

// 4-C) 주간(7일) 그리기
function renderDaily(data) {
  const d = data.daily;
  const wrap = $("daily-list");
  wrap.innerHTML = "";
  if (!d || !d.time) {
    $("daily").hidden = true;
    return;
  }

  const WEEKDAY = ["일", "월", "화", "수", "목", "금", "토"];
  for (let i = 0; i < d.time.length; i++) {
    const date = new Date(d.time[i]);
    const [icon, desc] = WEATHER_CODE[d.weather_code[i]] || ["❓", ""];
    const tmax = Math.round(d.temperature_2m_max[i]);
    const tmin = Math.round(d.temperature_2m_min[i]);
    const pop = d.precipitation_probability_max ? d.precipitation_probability_max[i] : null;
    const dayLabel = i === 0 ? "오늘" : WEEKDAY[date.getDay()];

    const row = document.createElement("div");
    row.className = "day-row";
    row.innerHTML =
      `<span class="day-name">${dayLabel}</span>` +
      `<span class="day-date">${date.getMonth() + 1}/${date.getDate()}</span>` +
      `<span class="day-icon" title="${desc}">${icon}</span>` +
      `<span class="day-pop">${pop == null ? "" : "💧" + pop + "%"}</span>` +
      `<span class="day-temp"><b>${tmax}°</b> <span class="day-min">${tmin}°</span></span>`;
    wrap.appendChild(row);
  }
  $("daily").hidden = false;
}

// 4) 화면에 그리기
function renderWeather(region, data) {
  const c = data.current;
  const [icon, desc] = WEATHER_CODE[c.weather_code] || ["❓", "알 수 없음"];

  $("result-city").textContent = region.name;
  const t = new Date(c.time);
  $("result-time").textContent =
    `${t.getMonth() + 1}월 ${t.getDate()}일 ` +
    `${String(t.getHours()).padStart(2, "0")}:${String(t.getMinutes()).padStart(2, "0")} 기준`;

  $("result-icon").textContent = icon;
  $("result-desc").textContent = desc;
  $("result-temp").textContent = Math.round(c.temperature_2m);
  $("result-feels").textContent = `${Math.round(c.apparent_temperature)}°C`;
  $("result-humidity").textContent = `${c.relative_humidity_2m}%`;
  $("result-wind").textContent = `${c.wind_speed_10m} km/h`;
  $("result-precip").textContent = `${c.precipitation} mm`;

  // 날씨에 맞게 배경 분위기 전환 + 강수 입자
  const group = weatherGroup(c.weather_code);
  document.body.dataset.weather = group;
  renderPrecip(group);

  $("result").hidden = false;
}

/* ──────────────────────────────────────────────
   배경 강수 효과 — 비/눈 입자 생성
   ────────────────────────────────────────────── */
function renderPrecip(group) {
  const layer = $("precip-layer");
  if (!layer) return;
  layer.innerHTML = "";

  if (group === "rain" || group === "storm") {
    const count = group === "storm" ? 90 : 60;
    for (let i = 0; i < count; i++) {
      const d = document.createElement("div");
      d.className = "drop";
      d.style.left = Math.random() * 100 + "%";
      d.style.animationDuration = 0.5 + Math.random() * 0.5 + "s";
      d.style.animationDelay = Math.random() * 2 + "s";
      d.style.opacity = 0.4 + Math.random() * 0.5;
      layer.appendChild(d);
    }
  } else if (group === "snow") {
    for (let i = 0; i < 50; i++) {
      const f = document.createElement("div");
      f.className = "flake";
      f.textContent = "❄";
      f.style.left = Math.random() * 100 + "%";
      f.style.fontSize = 8 + Math.random() * 10 + "px";
      f.style.animationDuration = 4 + Math.random() * 4 + "s";
      f.style.animationDelay = Math.random() * 4 + "s";
      layer.appendChild(f);
    }
  }
}

/* ──────────────────────────────────────────────
   옷차림 추천 — 체감 기온 구간 기준
   ────────────────────────────────────────────── */
// 체감 기온이 실제 기온보다 체감에 가까워 추천 기준으로 사용
const OUTFIT_LEVELS = [
  { max: 4,   emoji: "🧥", level: "아주 추움", summary: "두껍게 겹쳐 입고 보온에 신경 쓰세요.",
    items: ["🧥 두꺼운 패딩", "🧣 목도리", "🧤 장갑", "👖 기모 바지", "🥾 방한 신발"] },
  { max: 9,   emoji: "🧥", level: "추움", summary: "겉옷을 꼭 챙기세요.",
    items: ["🧥 코트·패딩", "🧶 니트", "👖 긴바지", "🧣 가벼운 목도리"] },
  { max: 16,  emoji: "🧶", level: "쌀쌀함", summary: "가벼운 겉옷이 필요해요.",
    items: ["🧥 자켓·가디건", "👕 긴팔 티셔츠", "👖 긴바지"] },
  { max: 22,  emoji: "👕", level: "선선함", summary: "활동하기 좋은 날씨예요.",
    items: ["👕 얇은 긴팔", "👚 가벼운 겉옷", "👖 긴바지"] },
  { max: 27,  emoji: "👕", level: "따뜻함", summary: "가볍게 입어도 좋아요.",
    items: ["👕 반팔·얇은 셔츠", "👖 면바지"] },
  { max: Infinity, emoji: "🩳", level: "더움", summary: "시원하고 통풍 잘 되는 옷을 입으세요.",
    items: ["👕 반팔", "🩳 반바지·치마", "🧢 모자", "🕶️ 선글라스"] },
];

function pickOutfit(feelsTemp) {
  return OUTFIT_LEVELS.find((lv) => feelsTemp <= lv.max) || OUTFIT_LEVELS[OUTFIT_LEVELS.length - 1];
}

function renderOutfit(data) {
  const c = data.current;
  const o = pickOutfit(c.apparent_temperature);

  $("outfit-emoji").textContent = o.emoji;
  $("outfit-level").textContent = `${o.level} (체감 ${Math.round(c.apparent_temperature)}°C)`;
  $("outfit-summary").textContent = o.summary;
  $("outfit-items").innerHTML = o.items
    .map((it) => `<li>${it}</li>`)
    .join("");

  $("outfit").hidden = false;
}

/* ──────────────────────────────────────────────
   준비물 추천 — 강수·바람·기온·날씨코드 기준
   ────────────────────────────────────────────── */
function pickGear(c) {
  const gear = [];
  const code = c.weather_code;
  const isRain = (code >= 51 && code <= 67) || (code >= 80 && code <= 82);
  const isSnow = (code >= 71 && code <= 77) || code === 85 || code === 86;
  const isStorm = code >= 95;

  if (isRain || isStorm || c.precipitation > 0) {
    gear.push({ ico: "☂️", name: "우산", reason: "비가 내리거나 내릴 수 있어요" });
  }
  if (isSnow) {
    gear.push({ ico: "🧤", name: "장갑·방한용품", reason: "눈이 내려 손이 시려요" });
    gear.push({ ico: "🥾", name: "미끄럼 방지 신발", reason: "길이 미끄러울 수 있어요" });
  }
  if (isStorm) {
    gear.push({ ico: "⚡", name: "외출 주의", reason: "뇌우가 예상돼요. 가급적 실내에" });
  }
  // 목도리: 체감 9도 이하
  if (c.apparent_temperature <= 9) {
    gear.push({ ico: "🧣", name: "목도리", reason: "쌀쌀해서 목을 따뜻하게" });
  }
  // 바람: 25km/h 이상이면 강풍
  if (c.wind_speed_10m >= 25) {
    gear.push({ ico: "🧥", name: "바람막이", reason: "바람이 강하게 불어요" });
  }
  // 자외선·더위: 체감 28도 이상
  if (c.apparent_temperature >= 28) {
    gear.push({ ico: "🧢", name: "모자·양산", reason: "햇볕이 강해요" });
    gear.push({ ico: "💧", name: "물·수분 보충", reason: "더위로 탈수 주의" });
  }
  // 습도 매우 높을 때
  if (c.relative_humidity_2m >= 85 && !isRain && !isStorm) {
    gear.push({ ico: "💦", name: "가벼운 손수건", reason: "습도가 높아 끈적해요" });
  }
  return gear;
}

function renderGear(data) {
  const gear = pickGear(data.current);
  const listEl = $("gear-items");
  const emptyEl = $("gear-empty");

  if (gear.length === 0) {
    listEl.innerHTML = "";
    emptyEl.hidden = false;
  } else {
    emptyEl.hidden = true;
    listEl.innerHTML = gear
      .map(
        (g) => `<li>
          <span class="gear-ico">${g.ico}</span>
          <span class="gear-text">
            <span class="gear-name">${g.name}</span>
            <span class="gear-reason">${g.reason}</span>
          </span>
        </li>`
      )
      .join("");
  }
  $("gear").hidden = false;
}

// 마지막으로 조회한 지역 (새로고침이 현재 위치/선택 지역을 그대로 다시 조회하게 함)
let lastRegion = null;

// 좌표에서 가장 가까운 시/도를 찾아 이름으로 쓴다 (역지오코딩 없이 라벨만 근사)
function nearestProvince(lat, lon) {
  let best = PROVINCES[0];
  let bestDist = Infinity;
  for (const p of PROVINCES) {
    const dLat = p.lat - lat;
    const dLon = p.lon - lon;
    const dist = dLat * dLat + dLon * dLon; // 비교용이라 제곱거리로 충분
    if (dist < bestDist) { bestDist = dist; best = p; }
  }
  return best;
}

// 5) 주어진 지역(region = {name, lat, lon})의 날씨 로드 — 선택/현재위치 공통
async function loadRegion(region) {
  lastRegion = region;
  setStatus(`${region.name}의 날씨를 불러오는 중...`);
  $("refresh").disabled = true;
  $("geolocate").disabled = true;
  try {
    // 날씨와 미세먼지를 동시에 요청 (미세먼지 실패는 날씨 조회를 막지 않음)
    const [data, airResult] = await Promise.all([
      fetchWeather(region),
      fetchAirQuality(region).catch(() => null),
    ]);
    renderWeather(region, data);
    renderHourly(data);
    renderDaily(data);
    if (airResult) renderAir(airResult);
    else airError();
    renderOutfit(data);
    renderGear(data);
    setStatus(`${region.name}의 현재 날씨예요.`);
  } catch (err) {
    $("result").hidden = true;
    $("air").hidden = true;
    $("hourly").hidden = true;
    $("daily").hidden = true;
    $("outfit").hidden = true;
    $("gear").hidden = true;
    setStatus(`날씨를 불러오지 못했어요: ${err.message}`, true);
  } finally {
    $("refresh").disabled = false;
    $("geolocate").disabled = false;
  }
}

// 5-1) 드롭다운에서 선택된 지역 조회
function loadSelected() {
  const pIdx = $("province").value;
  if (pIdx === "") {
    setStatus("지역을 선택해 주세요.");
    return;
  }
  const province = PROVINCES[Number(pIdx)];
  loadRegion({ name: province.name, lat: province.lat, lon: province.lon });
}

// 5-2) 새로고침: 마지막으로 본 지역을 다시 조회 (없으면 드롭다운 선택 기준)
function refreshWeather() {
  if (lastRegion) loadRegion(lastRegion);
  else loadSelected();
}

// 5-3) 현재 위치(브라우저 Geolocation)로 조회
function loadByGeolocation() {
  if (!navigator.geolocation) {
    setStatus("이 브라우저에서는 현재 위치를 쓸 수 없어요. 지역을 직접 선택해 주세요.", true);
    return;
  }
  setStatus("현재 위치를 확인하는 중...");
  $("geolocate").disabled = true;
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      const { latitude, longitude } = pos.coords;
      // 실제 날씨는 GPS 좌표로 조회하고, 이름표는 가장 가까운 시/도로 표시
      const near = nearestProvince(latitude, longitude);
      $("geolocate").disabled = false;
      $("province").selectedIndex = 0; // 드롭다운 선택은 초기화(현재 위치 모드임을 명확히)
      loadRegion({ name: `📍 내 위치 (${near.name} 부근)`, lat: latitude, lon: longitude });
    },
    (err) => {
      $("geolocate").disabled = false;
      const msg =
        err.code === err.PERMISSION_DENIED
          ? "위치 권한이 거부되었어요. 지역을 직접 선택해 주세요."
          : "현재 위치를 가져오지 못했어요. 지역을 직접 선택해 주세요.";
      setStatus(msg, true);
    },
    { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 }
  );
}

// 6) 이벤트 연결
function init() {
  fillProvinces();

  // 지역(시/도)을 고르면 바로 조회
  $("province").addEventListener("change", loadSelected);
  // 새로고침은 마지막으로 본 지역(선택 지역 또는 현재 위치)을 다시 조회
  $("refresh").addEventListener("click", refreshWeather);
  // 현재 위치로 날씨 보기
  $("geolocate").addEventListener("click", loadByGeolocation);
}

init();
