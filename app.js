/* ──────────────────────────────────────────────
   지역 날씨 조회 — Open-Meteo 공개 API 사용
   (API 키 불필요, 비상업 무료)
   ────────────────────────────────────────────── */

// 시/도 → 세부 지역 (위도, 경도)
// 1단계에서 시/도를 고르면 2단계 드롭다운에 세부 지역이 채워집니다.
const PROVINCES = [
  { name: "서울", cities: [
    { name: "강남구", lat: 37.5172, lon: 127.0473 },
    { name: "종로구", lat: 37.5729, lon: 126.9794 },
    { name: "강서구", lat: 37.5509, lon: 126.8495 },
    { name: "송파구", lat: 37.5145, lon: 127.1059 },
    { name: "노원구", lat: 37.6542, lon: 127.0568 },
  ]},
  { name: "경기", cities: [
    { name: "수원시", lat: 37.2636, lon: 127.0286 },
    { name: "성남시", lat: 37.4200, lon: 127.1265 },
    { name: "고양시", lat: 37.6584, lon: 126.8320 },
    { name: "용인시", lat: 37.2411, lon: 127.1776 },
    { name: "부천시", lat: 37.5035, lon: 126.7660 },
    { name: "안양시", lat: 37.3943, lon: 126.9568 },
  ]},
  { name: "인천", cities: [
    { name: "중구", lat: 37.4738, lon: 126.6216 },
    { name: "연수구", lat: 37.4100, lon: 126.6788 },
    { name: "부평구", lat: 37.5070, lon: 126.7219 },
  ]},
  { name: "강원", cities: [
    { name: "춘천시", lat: 37.8813, lon: 127.7298 },
    { name: "강릉시", lat: 37.7519, lon: 128.8761 },
    { name: "원주시", lat: 37.3422, lon: 127.9202 },
    { name: "속초시", lat: 38.2070, lon: 128.5918 },
  ]},
  { name: "충북", cities: [
    { name: "청주시", lat: 36.6424, lon: 127.4890 },
    { name: "충주시", lat: 36.9910, lon: 127.9259 },
    { name: "제천시", lat: 37.1326, lon: 128.1910 },
  ]},
  { name: "충남", cities: [
    { name: "천안시", lat: 36.8151, lon: 127.1139 },
    { name: "아산시", lat: 36.7898, lon: 127.0018 },
    { name: "서산시", lat: 36.7849, lon: 126.4503 },
  ]},
  { name: "대전", cities: [
    { name: "유성구", lat: 36.3622, lon: 127.3561 },
    { name: "서구", lat: 36.3553, lon: 127.3842 },
    { name: "중구", lat: 36.3255, lon: 127.4213 },
  ]},
  { name: "세종", cities: [
    { name: "세종시", lat: 36.4800, lon: 127.2890 },
  ]},
  { name: "전북", cities: [
    { name: "전주시", lat: 35.8242, lon: 127.1480 },
    { name: "익산시", lat: 35.9483, lon: 126.9577 },
    { name: "군산시", lat: 35.9676, lon: 126.7369 },
  ]},
  { name: "전남", cities: [
    { name: "여수시", lat: 34.7604, lon: 127.6622 },
    { name: "순천시", lat: 34.9506, lon: 127.4874 },
    { name: "목포시", lat: 34.8118, lon: 126.3922 },
  ]},
  { name: "광주", cities: [
    { name: "동구", lat: 35.1460, lon: 126.9231 },
    { name: "서구", lat: 35.1519, lon: 126.8902 },
    { name: "북구", lat: 35.1741, lon: 126.9120 },
  ]},
  { name: "경북", cities: [
    { name: "포항시", lat: 36.0190, lon: 129.3435 },
    { name: "경주시", lat: 35.8562, lon: 129.2247 },
    { name: "구미시", lat: 36.1196, lon: 128.3444 },
    { name: "안동시", lat: 36.5684, lon: 128.7294 },
  ]},
  { name: "경남", cities: [
    { name: "창원시", lat: 35.2280, lon: 128.6811 },
    { name: "진주시", lat: 35.1800, lon: 128.1076 },
    { name: "김해시", lat: 35.2285, lon: 128.8894 },
    { name: "통영시", lat: 34.8544, lon: 128.4331 },
  ]},
  { name: "대구", cities: [
    { name: "중구", lat: 35.8693, lon: 128.6062 },
    { name: "수성구", lat: 35.8582, lon: 128.6307 },
    { name: "달서구", lat: 35.8299, lon: 128.5327 },
  ]},
  { name: "울산", cities: [
    { name: "남구", lat: 35.5436, lon: 129.3300 },
    { name: "중구", lat: 35.5694, lon: 129.3328 },
    { name: "울주군", lat: 35.5222, lon: 129.2422 },
  ]},
  { name: "부산", cities: [
    { name: "해운대구", lat: 35.1631, lon: 129.1639 },
    { name: "부산진구", lat: 35.1628, lon: 129.0530 },
    { name: "사하구", lat: 35.1047, lon: 128.9748 },
    { name: "금정구", lat: 35.2429, lon: 129.0922 },
  ]},
  { name: "제주", cities: [
    { name: "제주시", lat: 33.4996, lon: 126.5312 },
    { name: "서귀포시", lat: 33.2541, lon: 126.5600 },
  ]},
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

// 1-2) 선택한 시/도에 맞춰 세부 지역 드롭다운 채우기
function fillCities(provinceIdx) {
  const citySel = $("city");
  citySel.innerHTML = "";
  if (provinceIdx === "") {
    citySel.innerHTML = '<option value="" disabled selected>— 먼저 시/도를 선택 —</option>';
    citySel.disabled = true;
    return;
  }
  const province = PROVINCES[Number(provinceIdx)];
  citySel.disabled = false;
  const placeholder = document.createElement("option");
  placeholder.value = "";
  placeholder.disabled = true;
  placeholder.selected = true;
  placeholder.textContent = "— 세부 지역 선택 —";
  citySel.appendChild(placeholder);
  province.cities.forEach((c, i) => {
    const opt = document.createElement("option");
    opt.value = String(i);
    opt.textContent = c.name;
    citySel.appendChild(opt);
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

// 5) 선택된 지역의 날씨 로드
async function loadSelected() {
  const pIdx = $("province").value;
  const cIdx = $("city").value;
  if (pIdx === "" || cIdx === "") {
    setStatus("시/도와 세부 지역을 모두 선택해 주세요.");
    return;
  }
  const province = PROVINCES[Number(pIdx)];
  const city = province.cities[Number(cIdx)];
  const region = { name: `${province.name} ${city.name}`, lat: city.lat, lon: city.lon };
  setStatus(`${region.name}의 날씨를 불러오는 중...`);
  $("refresh").disabled = true;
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
  }
}

// 6) 이벤트 연결
function init() {
  fillProvinces();
  fillCities(""); // 세부 지역은 처음엔 비활성

  // 시/도를 바꾸면 세부 지역 목록 갱신
  $("province").addEventListener("change", (e) => {
    fillCities(e.target.value);
    setStatus("세부 지역을 선택해 주세요.");
  });
  // 세부 지역을 고르면 바로 조회
  $("city").addEventListener("change", loadSelected);
  $("refresh").addEventListener("click", loadSelected);
}

init();
