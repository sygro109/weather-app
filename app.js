/* ──────────────────────────────────────────────
   지역 날씨 조회 — Open-Meteo 공개 API 사용
   (API 키 불필요, 비상업 무료)
   ────────────────────────────────────────────── */

// 한국 주요 도시 좌표 (위도, 경도)
const REGIONS = [
  { name: "서울",   lat: 37.5665, lon: 126.9780 },
  { name: "부산",   lat: 35.1796, lon: 129.0756 },
  { name: "인천",   lat: 37.4563, lon: 126.7052 },
  { name: "대구",   lat: 35.8714, lon: 128.6014 },
  { name: "대전",   lat: 36.3504, lon: 127.3845 },
  { name: "광주",   lat: 35.1595, lon: 126.8526 },
  { name: "울산",   lat: 35.5384, lon: 129.3114 },
  { name: "세종",   lat: 36.4800, lon: 127.2890 },
  { name: "수원",   lat: 37.2636, lon: 127.0286 },
  { name: "제주",   lat: 33.4996, lon: 126.5312 },
  { name: "춘천",   lat: 37.8813, lon: 127.7298 },
  { name: "강릉",   lat: 37.7519, lon: 128.8761 },
  { name: "전주",   lat: 35.8242, lon: 127.1480 },
  { name: "청주",   lat: 36.6424, lon: 127.4890 },
  { name: "포항",   lat: 36.0190, lon: 129.3435 },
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

// 미세먼지(PM) 농도 → 환경부(WHO 참고) 등급
// 기준(㎍/㎥): 한국 환경부 통합대기환경지수(CAI) 구간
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

// 1) 드롭다운 채우기
function fillRegions() {
  const select = $("region");
  REGIONS.forEach((r, i) => {
    const opt = document.createElement("option");
    opt.value = String(i);
    opt.textContent = r.name;
    select.appendChild(opt);
  });
}

// 2) 상태 메시지 표시
function setStatus(msg, isError = false) {
  const el = $("status");
  el.textContent = msg;
  el.classList.toggle("error", isError);
}

// 3) 날씨 가져오기 (현재 + 시간별 24h + 주간 7일)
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

  renderHourly(data);
  renderDaily(data);

  $("result").hidden = false;
}

// 4-1) 미세먼지 그리기
function renderAir(air) {
  const c = air && air.current;
  const pm25 = c ? c.pm2_5 : null;
  const pm10 = c ? c.pm10 : null;
  const g25 = gradeOf(pm25, PM25_GRADE);
  const g10 = gradeOf(pm10, PM10_GRADE);

  const pm25El = $("air-pm25");
  const pm10El = $("air-pm10");
  pm25El.textContent = pm25 == null ? "– " : `${Math.round(pm25)} `;
  pm10El.textContent = pm10 == null ? "– " : `${Math.round(pm10)} `;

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

// 4-2) 시간별(앞으로 24시간) 그리기
function renderHourly(data) {
  const h = data.hourly;
  const wrap = $("hourly-list");
  wrap.innerHTML = "";
  if (!h || !h.time) {
    $("hourly").hidden = true;
    return;
  }

  // 현재 시각 이후부터 24개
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

// 4-3) 주간(7일) 그리기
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

// 5) 선택된 지역의 날씨 로드
async function loadSelected() {
  const idx = $("region").value;
  if (idx === "") {
    setStatus("위에서 지역을 선택해 주세요.");
    return;
  }
  const region = REGIONS[Number(idx)];
  setStatus(`${region.name}의 날씨를 불러오는 중...`);
  $("refresh").disabled = true;
  try {
    // 날씨와 미세먼지를 동시에 요청 (미세먼지 실패는 날씨 조회를 막지 않음)
    const [data, airResult] = await Promise.all([
      fetchWeather(region),
      fetchAirQuality(region).catch(() => null),
    ]);
    renderWeather(region, data);
    if (airResult) renderAir(airResult);
    else airError();
    setStatus(`${region.name}의 현재 날씨예요.`);
  } catch (err) {
    $("result").hidden = true;
    $("air").hidden = true;
    $("hourly").hidden = true;
    $("daily").hidden = true;
    setStatus(`날씨를 불러오지 못했어요: ${err.message}`, true);
  } finally {
    $("refresh").disabled = false;
  }
}

// 6) 이벤트 연결
function init() {
  fillRegions();
  $("region").addEventListener("change", loadSelected);
  $("refresh").addEventListener("click", loadSelected);
}

init();
