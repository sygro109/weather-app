/* ──────────────────────────────────────────────
   지역 날씨 조회 — Open-Meteo 공개 API 사용
   (API 키 불필요, 비상업 무료)
   ────────────────────────────────────────────── */

// 국내 시/도 대표 좌표 (도청·시청 소재지 기준)
const DOMESTIC = [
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

// 해외 주요 도시 (여행 많이 가는 도시 위주) — 대륙별로 묶어 보기 편하게
const OVERSEAS = [
  // 동아시아
  { name: "🇯🇵 도쿄",        lat: 35.6762, lon: 139.6503 },
  { name: "🇯🇵 오사카",      lat: 34.6937, lon: 135.5023 },
  { name: "🇯🇵 후쿠오카",    lat: 33.5902, lon: 130.4017 },
  { name: "🇯🇵 삿포로",      lat: 43.0618, lon: 141.3545 },
  { name: "🇨🇳 베이징",      lat: 39.9042, lon: 116.4074 },
  { name: "🇨🇳 상하이",      lat: 31.2304, lon: 121.4737 },
  { name: "🇭🇰 홍콩",        lat: 22.3193, lon: 114.1694 },
  { name: "🇹🇼 타이베이",    lat: 25.0330, lon: 121.5654 },
  // 동남아시아
  { name: "🇹🇭 방콕",        lat: 13.7563, lon: 100.5018 },
  { name: "🇻🇳 다낭",        lat: 16.0544, lon: 108.2022 },
  { name: "🇻🇳 하노이",      lat: 21.0278, lon: 105.8342 },
  { name: "🇸🇬 싱가포르",    lat: 1.3521,  lon: 103.8198 },
  { name: "🇮🇩 발리",        lat: -8.4095, lon: 115.1889 },
  { name: "🇵🇭 세부",        lat: 10.3157, lon: 123.8854 },
  { name: "🇲🇾 쿠알라룸푸르", lat: 3.1390,  lon: 101.6869 },
  // 유럽
  { name: "🇬🇧 런던",        lat: 51.5074, lon: -0.1278 },
  { name: "🇫🇷 파리",        lat: 48.8566, lon: 2.3522 },
  { name: "🇮🇹 로마",        lat: 41.9028, lon: 12.4964 },
  { name: "🇪🇸 바르셀로나",  lat: 41.3851, lon: 2.1734 },
  { name: "🇨🇭 취리히",      lat: 47.3769, lon: 8.5417 },
  { name: "🇨🇿 프라하",      lat: 50.0755, lon: 14.4378 },
  { name: "🇳🇱 암스테르담",  lat: 52.3676, lon: 4.9041 },
  { name: "🇹🇷 이스탄불",    lat: 41.0082, lon: 28.9784 },
  // 미주
  { name: "🇺🇸 뉴욕",        lat: 40.7128, lon: -74.0060 },
  { name: "🇺🇸 로스앤젤레스", lat: 34.0522, lon: -118.2437 },
  { name: "🇺🇸 하와이(호놀룰루)", lat: 21.3069, lon: -157.8583 },
  { name: "🇺🇸 라스베이거스", lat: 36.1699, lon: -115.1398 },
  { name: "🇨🇦 밴쿠버",      lat: 49.2827, lon: -123.1207 },
  // 오세아니아
  { name: "🇦🇺 시드니",      lat: -33.8688, lon: 151.2093 },
  { name: "🇦🇺 멜버른",      lat: -37.8136, lon: 144.9631 },
  { name: "🇬🇺 괌",          lat: 13.4443, lon: 144.7937 },
  // 중동
  { name: "🇦🇪 두바이",      lat: 25.2048, lon: 55.2708 },
];

// 하위 호환: 기존 코드가 PROVINCES를 참조하므로 국내를 가리키게 유지
const PROVINCES = DOMESTIC;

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

// 자외선 지수(UV Index) → 등급 (WHO 기준)
const UV_GRADE = [
  { max: 2,  label: "낮음",     cls: "good" },
  { max: 5,  label: "보통",     cls: "normal" },
  { max: 7,  label: "높음",     cls: "bad" },
  { max: 10, label: "매우높음", cls: "very-bad" },
  { max: Infinity, label: "위험", cls: "very-bad" },
];

function gradeOf(value, table) {
  if (value == null || Number.isNaN(value)) return { label: "–", cls: "" };
  return table.find((g) => value <= g.max);
}

const $ = (id) => document.getElementById(id);

// 현재 지역 모드: "domestic" | "overseas" | "geo"
let regionMode = "domestic";

// 현재 모드에 해당하는 지역 목록 반환
function currentList() {
  return regionMode === "overseas" ? OVERSEAS : DOMESTIC;
}

// 1) 지역 드롭다운 채우기 (현재 모드 기준)
function fillProvinces() {
  const select = $("province");
  const list = currentList();
  const placeholder = regionMode === "overseas" ? "해외 도시를 선택하세요" : "지역을 선택하세요";
  select.innerHTML = `<option value="" disabled selected>${placeholder}</option>`;
  list.forEach((p, i) => {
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
    "temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,precipitation,weather_code,uv_index"
  );
  url.searchParams.set(
    "hourly",
    "temperature_2m,precipitation_probability,weather_code"
  );
  url.searchParams.set(
    "daily",
    "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum"
  );
  url.searchParams.set("forecast_days", "7");
  // auto: 좌표의 현지 시간대 자동 적용 (국내=한국시각, 해외=현지시각)
  url.searchParams.set("timezone", "auto");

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
  url.searchParams.set("timezone", "auto");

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
  // 뱃지 텍스트를 "초미세 좋음"처럼 읽기 쉽게
  b25.textContent = `초미세 ${g25.label}`;
  b10.textContent = `미세 ${g10.label}`;
  b25.className = `air-badge ${g25.cls}`;
  b10.className = `air-badge ${g10.cls}`;
}

function airError() {
  // 미세먼지만 실패해도 나머지 날씨는 보여줌
  $("air-pm25").textContent = "– ";
  $("air-pm10").textContent = "– ";
  $("air-pm25-grade").textContent = "조회 실패";
  $("air-pm25-grade").className = "air-badge";
  $("air-pm10-grade").textContent = "미세 –";
  $("air-pm10-grade").className = "air-badge";
  $("air-pm25-grade").textContent = "초미세 –";
}

// 4-B) 시간별(앞으로 24시간) 그리기
function renderHourly(data) {
  const h = data.hourly;
  const wrap = $("hourly-chart");
  if (!wrap) return;
  wrap.innerHTML = "";
  if (!h || !h.time) return;

  // 지금부터 앞으로 24시간을 3시간 간격으로 뽑아 꺾은선 그래프로
  const now = new Date(data.current.time);
  let start = h.time.findIndex((t) => new Date(t) >= now);
  if (start < 0) start = 0;

  const pts = [];
  for (let off = 0; off <= 24; off += 3) {
    const i = start + off;
    if (i >= h.time.length) break;
    const t = new Date(h.time[i]);
    const [icon] = WEATHER_CODE[h.weather_code[i]] || ["❓"];
    const temp = Math.round(h.temperature_2m[i]);
    const label = off === 0 ? "지금" : `${String(t.getHours()).padStart(2, "0")}시`;
    pts.push({ label, temp, icon });
  }
  if (pts.length < 2) return;

  // SVG 좌표 계산 (viewBox 기준, CSS로 가로 스크롤)
  const W = Math.max(pts.length * 56, 320);
  const H = 150;
  const padX = 28, padTop = 42, padBottom = 34;
  const temps = pts.map((p) => p.temp);
  let tmin = Math.min(...temps), tmax = Math.max(...temps);
  if (tmin === tmax) { tmin -= 1; tmax += 1; } // 평평할 때 0 나눗셈 방지
  const stepX = (W - padX * 2) / (pts.length - 1);
  const plotH = H - padTop - padBottom;
  const xOf = (i) => padX + stepX * i;
  const yOf = (v) => padTop + plotH * (1 - (v - tmin) / (tmax - tmin));

  const linePts = pts.map((p, i) => `${xOf(i)},${yOf(p.temp)}`).join(" ");

  let svg = `<svg class="hourly-svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="시간별 기온 그래프">`;
  // 꺾은선
  svg += `<polyline fill="none" stroke="var(--brand)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" points="${linePts}" />`;
  // 각 지점: 점 + 아이콘(위) + 기온(아래) + 시간(맨 아래)
  pts.forEach((p, i) => {
    const x = xOf(i), y = yOf(p.temp);
    svg += `<circle cx="${x}" cy="${y}" r="3.5" fill="var(--brand)" />`;
    svg += `<text x="${x}" y="${padTop - 24}" class="hc-icon" text-anchor="middle">${p.icon}</text>`;
    svg += `<text x="${x}" y="${y - 10}" class="hc-temp" text-anchor="middle">${p.temp}°</text>`;
    svg += `<text x="${x}" y="${H - 12}" class="hc-label" text-anchor="middle">${p.label}</text>`;
  });
  svg += `</svg>`;
  wrap.innerHTML = svg;
}

// 4-C) 주간(7일) 그리기 — 1단계 대시보드엔 주간 영역이 없으면 건너뜀
function renderDaily(data) {
  const d = data.daily;
  const wrap = $("daily-list");
  if (!wrap) return; // 이 화면에 주간 리스트 DOM이 없으면 아무 것도 안 함
  wrap.innerHTML = "";
  if (!d || !d.time) {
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

  // 자외선 지수 + 등급 배지
  const uv = c.uv_index;
  const uvGrade = gradeOf(uv, UV_GRADE);
  $("result-uv").textContent = uv == null ? "--" : Math.round(uv);
  const uvBadge = $("result-uv-grade");
  if (uv == null) {
    uvBadge.textContent = "자외선 –";
    uvBadge.className = "air-badge";
  } else {
    uvBadge.textContent = `자외선 ${uvGrade.label}`;
    uvBadge.className = `air-badge ${uvGrade.cls}`;
  }

  // 일교차 (오늘 최고기온 - 최저기온)
  const d = data.daily;
  if (d && d.temperature_2m_max && d.temperature_2m_min) {
    const diff = d.temperature_2m_max[0] - d.temperature_2m_min[0];
    $("result-diurnal").textContent = `${Math.round(diff)}°C`;
  } else {
    $("result-diurnal").textContent = "--";
  }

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

// 체감 기온 → 계절/스타일/권장 범위 라벨 (뱃지용)
function outfitMeta(feels) {
  if (feels <= 4)  return { season: "한겨울", style: "보온", range: "~4°C" };
  if (feels <= 9)  return { season: "겨울",   style: "따뜻", range: "5~9°C" };
  if (feels <= 16) return { season: "환절기", style: "레이어드", range: "10~16°C" };
  if (feels <= 22) return { season: "봄·가을", style: "캐주얼", range: "17~22°C" };
  if (feels <= 27) return { season: "초여름", style: "가벼움", range: "23~27°C" };
  return { season: "여름", style: "시원하게", range: "28°C~" };
}

// 아이템 텍스트("👕 반팔")를 아이콘/이름으로 분리
function splitItem(text) {
  const parts = String(text).trim().split(/\s+/);
  const ico = parts[0];
  const name = parts.slice(1).join(" ") || text;
  return { ico, name };
}

// 체감 기온 → 마네킹에 입힐 옷 구성 (SVG로 겹쳐 그린다)
// top: 상의 종류, sleeve: 소매 길이, bottom: 하의, outer: 외투 유무, 색상(톤)
function outfitStyle(feels) {
  // 공통 피부/머리 색
  const skin = "#f1c9a5", hair = "#4a3b2f";
  if (feels <= 4) {
    // 한겨울: 두꺼운 외투 + 긴바지 + 목도리 + 부츠
    return { skin, hair, outer: "#4b5563", top: "#6b7280", sleeve: "long", bottom: "#374151", bottomLen: "long", shoe: "#3f3f46", scarf: "#d1495b", shorts: false };
  }
  if (feels <= 9) {
    // 겨울: 코트 + 긴바지
    return { skin, hair, outer: "#7c5e48", top: "#a8743f", sleeve: "long", bottom: "#4b5563", bottomLen: "long", shoe: "#5b4636", scarf: null, shorts: false };
  }
  if (feels <= 16) {
    // 환절기: 가디건/자켓 + 긴팔 + 긴바지
    return { skin, hair, outer: "#6b8e9e", top: "#e2e8f0", sleeve: "long", bottom: "#64748b", bottomLen: "long", shoe: "#8b8378", scarf: null, shorts: false };
  }
  if (feels <= 22) {
    // 봄·가을: 긴팔 + 긴바지, 외투 없음
    return { skin, hair, outer: null, top: "#5a8f6b", sleeve: "long", bottom: "#7a6f63", bottomLen: "long", shoe: "#9a8f80", scarf: null, shorts: false };
  }
  if (feels <= 27) {
    // 초여름: 반팔 + 면바지
    return { skin, hair, outer: null, top: "#ef8354", sleeve: "short", bottom: "#c9b79c", bottomLen: "long", shoe: "#e8e0d4", scarf: null, shorts: false };
  }
  // 여름: 반팔 + 반바지
  return { skin, hair, outer: null, top: "#f4a259", sleeve: "short", bottom: "#d8c3a5", bottomLen: "short", shoe: "#ececec", scarf: null, shorts: true };
}

// 옷 구성을 SVG 문자열로 — 단순한 2D 마네킹 (머리/몸통/팔/다리에 옷을 겹침)
function mannequinSVG(feels) {
  const s = outfitStyle(feels);
  const sleeveLong = s.sleeve === "long";
  const legLong = s.bottomLen === "long";

  // 좌표 기준 viewBox 100x160
  const parts = [];
  // 다리(피부 or 반바지 아래 노출)
  parts.push(`<rect x="40" y="108" width="8" height="${legLong ? 34 : 18}" rx="4" fill="${s.skin}"/>`);
  parts.push(`<rect x="52" y="108" width="8" height="${legLong ? 34 : 18}" rx="4" fill="${s.skin}"/>`);
  // 하의 (긴바지 or 반바지)
  const bottomH = legLong ? 42 : 22;
  parts.push(`<path d="M38 96 h24 v${bottomH} h-9 v-${bottomH - 4} h-6 v${bottomH - 4} h-9 z" fill="${s.bottom}"/>`);
  // 신발
  parts.push(`<rect x="38" y="${legLong ? 140 : 124}" width="12" height="7" rx="3" fill="${s.shoe}"/>`);
  parts.push(`<rect x="50" y="${legLong ? 140 : 124}" width="12" height="7" rx="3" fill="${s.shoe}"/>`);
  // 팔 (피부)
  parts.push(`<rect x="24" y="58" width="7" height="${sleeveLong ? 40 : 20}" rx="3.5" fill="${s.skin}"/>`);
  parts.push(`<rect x="69" y="58" width="7" height="${sleeveLong ? 40 : 20}" rx="3.5" fill="${s.skin}"/>`);
  // 상의 몸통
  parts.push(`<rect x="32" y="54" width="36" height="46" rx="10" fill="${s.top}"/>`);
  // 소매 (상의 색)
  const sleeveH = sleeveLong ? 40 : 18;
  parts.push(`<rect x="24" y="56" width="8" height="${sleeveH}" rx="4" fill="${s.top}"/>`);
  parts.push(`<rect x="68" y="56" width="8" height="${sleeveH}" rx="4" fill="${s.top}"/>`);
  // 외투 (상의 위에 열린 형태로 양옆)
  if (s.outer) {
    parts.push(`<rect x="28" y="54" width="10" height="48" rx="6" fill="${s.outer}"/>`);
    parts.push(`<rect x="62" y="54" width="10" height="48" rx="6" fill="${s.outer}"/>`);
  }
  // 목도리
  if (s.scarf) {
    parts.push(`<rect x="40" y="50" width="20" height="8" rx="4" fill="${s.scarf}"/>`);
    parts.push(`<rect x="46" y="54" width="7" height="16" rx="3" fill="${s.scarf}"/>`);
  }
  // 목
  parts.push(`<rect x="46" y="44" width="8" height="10" fill="${s.skin}"/>`);
  // 머리
  parts.push(`<circle cx="50" cy="34" r="14" fill="${s.skin}"/>`);
  // 머리카락
  parts.push(`<path d="M36 34 a14 14 0 0 1 28 0 v-2 a14 10 0 0 0 -28 0 z" fill="${s.hair}"/>`);

  return `<svg viewBox="0 0 100 160" width="100%" height="100%" role="img" aria-label="오늘의 옷차림 마네킹" xmlns="http://www.w3.org/2000/svg">${parts.join("")}</svg>`;
}

function renderOutfit(data) {
  const c = data.current;
  const o = pickOutfit(c.apparent_temperature);
  const meta = outfitMeta(c.apparent_temperature);

  // 큰 일러스트: 체감 기온에 맞춰 옷 입힌 마네킹(SVG)
  $("outfit-emoji").innerHTML = mannequinSVG(c.apparent_temperature);
  $("outfit-level").textContent = o.level;
  $("outfit-summary").textContent = o.summary;

  // 뱃지
  $("outfit-range-badge").textContent = meta.range;
  $("outfit-season").textContent = meta.season;
  $("outfit-style").textContent = meta.style;

  // 기온 범위(오늘 최저~최고)
  const d = data.daily;
  if (d && d.temperature_2m_min && d.temperature_2m_max) {
    $("outfit-temp-range").textContent =
      `기온 ${Math.round(d.temperature_2m_min[0])}°C ~ ${Math.round(d.temperature_2m_max[0])}°C`;
  }

  // 3구간: 지금 / 낮(최고) / 밤(21시)
  $("period-now").textContent = `${Math.round(c.temperature_2m)}°`;
  if (d && d.temperature_2m_max) $("period-max").textContent = `${Math.round(d.temperature_2m_max[0])}°`;
  const nightTemp = hourAt(data, 21);
  $("period-night").textContent = nightTemp == null ? "--°" : `${Math.round(nightTemp)}°`;

  // 추천 아이템을 아이콘+이름 카드로
  $("outfit-items").innerHTML = o.items
    .map((it) => {
      const { ico, name } = splitItem(it);
      return `<li><span class="item-ico">${ico}</span><span class="item-name">${name}</span></li>`;
    })
    .join("");

  $("outfit-panel").hidden = false;
}

// 오늘의 특정 시각(hour) 기온을 hourly에서 찾는다. 없으면 null.
function hourAt(data, hour) {
  const h = data.hourly;
  if (!h || !h.time) return null;
  const today = new Date(data.current.time);
  for (let i = 0; i < h.time.length; i++) {
    const t = new Date(h.time[i]);
    if (t.getDate() === today.getDate() && t.getHours() === hour) return h.temperature_2m[i];
  }
  return null;
}

/* ──────────────────────────────────────────────
   오늘의 외출 준비물 자동 추천
   - 현재 날씨 + 당일 예보 + 미세먼지 데이터를 조건에 대입
   - 필수 / 추천 / 선택 티어로 구분, 항목마다 추천 이유 표시
   ────────────────────────────────────────────── */
// 티어 정의 (표시 순서/라벨)
const GEAR_TIERS = [
  { key: "essential",   label: "필수" },
  { key: "recommended", label: "추천" },
  { key: "optional",    label: "선택" },
];

// 현재 시각 기준의 강수 확률(%)을 hourly에서 찾는다. 없으면 당일 최대값으로 대체.
function currentPrecipProbability(data) {
  const h = data.hourly;
  if (h && h.time && h.precipitation_probability) {
    const now = new Date(data.current.time);
    let idx = h.time.findIndex((t) => new Date(t) >= now);
    if (idx < 0) idx = 0;
    const v = h.precipitation_probability[idx];
    if (v != null) return v;
  }
  // 폴백: 당일 최대 강수 확률
  const d = data.daily;
  if (d && d.precipitation_probability_max && d.precipitation_probability_max[0] != null) {
    return d.precipitation_probability_max[0];
  }
  return null;
}

// 조건 판정 → 준비물 목록 생성
// data: 날씨 전체, air: 미세먼지(current.pm2_5/pm10) 또는 null
function pickGear(data, air) {
  const c = data.current;
  const d = data.daily || {};

  const feels = c.apparent_temperature;          // 체감온도 (℃)
  const temp = c.temperature_2m;                  // 기온 (℃)
  const humidity = c.relative_humidity_2m;        // 습도 (%)
  const uv = c.uv_index;                          // 자외선 지수
  const windMs = (c.wind_speed_10m || 0) / 3.6;   // 풍속 km/h → m/s
  const pop = currentPrecipProbability(data);     // 강수 확률 (%)
  const rainSum = d.precipitation_sum ? d.precipitation_sum[0] : null; // 당일 예상 강수량 (mm)
  const pm25 = air && air.current ? air.current.pm2_5 : null;
  const pm10 = air && air.current ? air.current.pm10 : null;

  // 폭염: 당일 최고 체감 기준이 없으므로 기온 33℃ 이상 또는 체감 33℃ 이상을 폭염으로 간주
  const isHeatwave = temp >= 33 || feels >= 33;
  // 미세먼지 '나쁨 이상' 판정 (환경부 CAI 기준: PM2.5 >35 또는 PM10 >80)
  const airBad = (pm25 != null && pm25 > 35) || (pm10 != null && pm10 > 80);

  const gear = [];
  const add = (tier, ico, name, reason) => gear.push({ tier, ico, name, reason });

  // ── 강수 ──
  if (pop != null && pop >= 40) {
    add("essential", "☂️", "우산", `강수 확률 ${Math.round(pop)}%로 비가 올 수 있어요`);
  }
  if (rainSum != null && rainSum >= 10) {
    add("essential", "🌂", "장우산", `예상 강수량 ${Math.round(rainSum)}mm로 비가 많이 와요`);
    add("essential", "🥾", "방수 신발", `강수량이 많아 신발이 젖기 쉬워요`);
  }

  // ── 자외선 ──
  if (uv != null && uv >= 3) {
    add("recommended", "🧴", "선크림", `자외선 지수 ${Math.round(uv)}로 피부 보호가 필요해요`);
  }
  if (uv != null && uv >= 6) {
    add("recommended", "🕶️", "선글라스", `자외선 지수 ${Math.round(uv)}로 눈이 부셔요`);
    add("recommended", "🧢", "모자", `자외선 지수 ${Math.round(uv)}로 햇볕이 강해요`);
  }
  // 양산: 자외선 6 이상 또는 폭염
  if ((uv != null && uv >= 6) || isHeatwave) {
    const why = isHeatwave ? "폭염으로 햇볕이 매우 강해요" : `자외선 지수 ${Math.round(uv)}로 햇볕이 강해요`;
    add("recommended", "⛱️", "양산", why);
  }

  // ── 방한 (체감온도) ──
  if (feels <= 5) {
    add("recommended", "🧣", "목도리", `체감온도 ${Math.round(feels)}℃로 쌀쌀해요`);
  }
  if (feels <= 0) {
    add("essential", "🧤", "장갑", `체감온도 ${Math.round(feels)}℃로 손이 시려요`);
    add("essential", "🔥", "핫팩", `체감온도 ${Math.round(feels)}℃로 매우 추워요`);
  }
  if (feels <= -5) {
    add("essential", "👂", "귀마개", `체감온도 ${Math.round(feels)}℃로 귀가 시려요`);
  }

  // ── 미세먼지 ──
  if (airBad) {
    add("essential", "😷", "KF94 마스크", "미세먼지가 나쁨 이상이에요");
  }

  // ── 건조 (습도) ──
  if (humidity != null && humidity <= 35) {
    add("optional", "🧴", "핸드크림", `습도 ${Math.round(humidity)}%로 공기가 건조해요`);
    add("optional", "💄", "립밤", `습도 ${Math.round(humidity)}%로 입술이 마르기 쉬워요`);
  }

  // ── 더위 (기온) ──
  if (temp >= 28) {
    add("recommended", "🌀", "휴대용 선풍기", `기온 ${Math.round(temp)}℃로 더워요`);
    add("recommended", "💧", "물병", `기온 ${Math.round(temp)}℃로 수분 보충이 필요해요`);
  }
  if (temp >= 30) {
    add("recommended", "🧊", "쿨링 티슈", `기온 ${Math.round(temp)}℃로 땀이 많이 나요`);
  }

  // ── 바람 ──
  if (windMs >= 5) {
    add("recommended", "🧥", "바람막이", `풍속 ${windMs.toFixed(1)}m/s로 바람이 강해요`);
  }

  // 혹시 모를 중복 제거 (같은 이름은 먼저 추가된 티어 유지)
  const seen = new Set();
  return gear.filter((g) => {
    if (seen.has(g.name)) return false;
    seen.add(g.name);
    return true;
  });
}

function renderGear(data, air) {
  const gear = pickGear(data, air);
  const listEl = $("gear-items");
  const emptyEl = $("gear-empty");

  if (gear.length === 0) {
    listEl.innerHTML = "";
    emptyEl.hidden = false;
    return;
  }
  emptyEl.hidden = true;

  // 티어별로 묶어 '필수 → 추천 → 선택' 순으로 표시
  let html = "";
  for (const tier of GEAR_TIERS) {
    const items = gear.filter((g) => g.tier === tier.key);
    if (items.length === 0) continue;
    html += `<li class="gear-tier-row">
      <span class="gear-tier-label gear-tier-${tier.key}">${tier.label}</span>
    </li>`;
    html += items
      .map(
        (g) => `<li class="gear-item gear-tier-${g.tier}">
          <span class="gear-ico">${g.ico}</span>
          <span class="gear-text">
            <span class="gear-name">${g.name}</span>
            <span class="gear-reason">${g.reason}</span>
          </span>
        </li>`
      )
      .join("");
  }
  listEl.innerHTML = html;
}

// 오늘의 한 줄 팁 — 날씨/기온에 맞춘 짧은 생활 조언
function renderTip(data) {
  const c = data.current;
  const code = c.weather_code;
  const feels = c.apparent_temperature;
  let tip;
  if (code >= 95) tip = "뇌우가 예상돼요. 급한 일이 아니면 외출을 미뤄 보세요.";
  else if ((code >= 71 && code <= 77) || code === 85 || code === 86) tip = "눈길이 미끄러울 수 있어요. 바닥이 덜 미끄러운 신발이 좋아요.";
  else if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82) || c.precipitation > 0) tip = "비 소식이 있어요. 우산을 챙기면 든든해요.";
  else if (feels >= 28) tip = "더운 날이에요. 수분을 자주 보충하고 햇볕을 피하세요.";
  else if (feels <= 4) tip = "매우 추워요. 얇게 여러 겹 겹쳐 입으면 보온에 좋아요.";
  else if (feels <= 9) tip = "쌀쌀해요. 겉옷 하나 더 챙기면 좋아요.";
  else if (c.relative_humidity_2m >= 80) tip = "습도가 높아요. 통풍 잘 되는 옷이 쾌적해요.";
  else tip = "활동하기 좋은 날씨예요. 얇은 겉옷 하나면 든든해요.";
  $("tip-text").textContent = tip;
  $("tip").hidden = false;
}

// 마지막으로 조회한 지역 (새로고침이 현재 위치/선택 지역을 그대로 다시 조회하게 함)
let lastRegion = null;
// 마지막으로 조회한 날씨 데이터 (공유·코디 기능에서 사용)
let lastData = null;

// 다른 스크립트(closet.js)가 현재 날씨를 참조할 수 있게 노출
window.getLastWeather = () => lastData;

/* ──────────────────────────────────────────────
   즐겨찾기 — 관심 지역을 localStorage에 저장
   ────────────────────────────────────────────── */
const FAV_KEY = "weather-favorites";

// 저장된 즐겨찾기 목록 읽기 (손상된 데이터는 빈 배열로)
function loadFavorites() {
  try {
    const raw = localStorage.getItem(FAV_KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function saveFavorites(list) {
  try {
    localStorage.setItem(FAV_KEY, JSON.stringify(list));
  } catch {
    // 저장 실패(용량 초과 등)는 조용히 무시
  }
}

// 좌표가 거의 같으면 같은 지역으로 간주 (현재 위치의 미세한 좌표 차이 흡수)
function sameRegion(a, b) {
  if (a.name === b.name) return true;
  return Math.abs(a.lat - b.lat) < 0.01 && Math.abs(a.lon - b.lon) < 0.01;
}

function isFavorited(region) {
  if (!region) return false;
  return loadFavorites().some((f) => sameRegion(f, region));
}

// 현재 조회한 지역을 즐겨찾기에 추가/제거 토글
function toggleFavorite() {
  if (!lastRegion) {
    setStatus("즐겨찾기할 지역이 없어요. 먼저 지역을 조회해 주세요.", true);
    return;
  }
  let list = loadFavorites();
  const exists = list.some((f) => sameRegion(f, lastRegion));
  if (exists) {
    list = list.filter((f) => !sameRegion(f, lastRegion));
  } else {
    // 현재 위치(📍)는 좌표가 매번 달라지므로 이름을 정리해 저장
    const name = lastRegion.name.startsWith("📍")
      ? lastRegion.name.replace(/^📍\s*/, "📍 ")
      : lastRegion.name;
    list.push({ name, lat: lastRegion.lat, lon: lastRegion.lon });
  }
  saveFavorites(list);
  renderFavorites();
  updateFavToggle();
}

// ⭐ 버튼 상태(별 색/텍스트)를 현재 지역 기준으로 갱신
function updateFavToggle() {
  const btn = $("fav-toggle");
  if (!btn) return;
  const on = isFavorited(lastRegion);
  btn.textContent = on ? "★ 즐겨찾기" : "☆ 즐겨찾기";
  btn.classList.toggle("active", on);
  btn.setAttribute("aria-pressed", on ? "true" : "false");
  btn.title = on ? "즐겨찾기에서 제거" : "즐겨찾기에 추가";
}

// 즐겨찾기 지역의 현재 날씨를 가볍게 조회 (기온·날씨코드만)
async function fetchFavBrief(region) {
  const url = new URL("https://api.open-meteo.com/v1/forecast");
  url.searchParams.set("latitude", region.lat);
  url.searchParams.set("longitude", region.lon);
  url.searchParams.set("current", "temperature_2m,weather_code");
  url.searchParams.set("timezone", "auto");
  const res = await fetch(url);
  if (!res.ok) throw new Error("brief fetch failed");
  const data = await res.json();
  return {
    temp: Math.round(data.current.temperature_2m),
    code: data.current.weather_code,
  };
}

// 저장된 즐겨찾기의 특정 지역에 날씨 캐시를 갱신
function updateFavCache(region, brief) {
  const list = loadFavorites();
  const idx = list.findIndex((f) => sameRegion(f, region));
  if (idx < 0) return;
  list[idx].temp = brief.temp;
  list[idx].code = brief.code;
  list[idx].cachedAt = Date.now();
  saveFavorites(list);
}

// 즐겨찾기 각 지역의 날씨를 비동기로 불러와 해당 칩만 갱신
function refreshFavWeather() {
  const favs = loadFavorites();
  favs.forEach((f) => {
    fetchFavBrief(f)
      .then((brief) => {
        updateFavCache(f, brief);
        const el = document.querySelector(`.fav-item[data-fav="${f.name}"] .fav-meta`);
        if (el) {
          const [icon] = WEATHER_CODE[brief.code] || ["❓"];
          el.innerHTML = `<span class="fav-icon">${icon}</span><span class="fav-temp">${brief.temp}°</span>`;
        }
      })
      .catch(() => {
        const el = document.querySelector(`.fav-item[data-fav="${f.name}"] .fav-meta`);
        if (el) el.innerHTML = `<span class="fav-temp fav-temp-fail">--</span>`;
      });
  });
}

// 즐겨찾기 목록을 칩 형태로 그리기 (기온·날씨 아이콘 포함)
function renderFavorites() {
  const listEl = $("fav-list");
  const emptyEl = $("fav-empty");
  const countEl = $("fav-count");
  if (!listEl) return;
  const favs = loadFavorites();

  if (countEl) countEl.textContent = `${favs.length}개`;
  if (favs.length === 0) {
    listEl.innerHTML = "";
    if (emptyEl) emptyEl.hidden = false;
    return;
  }
  if (emptyEl) emptyEl.hidden = true;

  listEl.innerHTML = "";
  favs.forEach((f, i) => {
    const li = document.createElement("li");
    li.className = "fav-item";
    li.dataset.fav = f.name;

    const go = document.createElement("button");
    go.type = "button";
    go.className = "fav-go";
    go.title = `${f.name} 날씨 보기`;
    go.addEventListener("click", () => loadRegion({ name: f.name, lat: f.lat, lon: f.lon }));

    const nameEl = document.createElement("span");
    nameEl.className = "fav-name";
    nameEl.textContent = f.name;

    const metaEl = document.createElement("span");
    metaEl.className = "fav-meta";
    // 캐시된 값이 있으면 먼저 표시(로딩 중 깜빡임 방지)
    if (f.temp != null && f.code != null) {
      const [icon] = WEATHER_CODE[f.code] || ["❓"];
      metaEl.innerHTML = `<span class="fav-icon">${icon}</span><span class="fav-temp">${f.temp}°</span>`;
    } else {
      metaEl.innerHTML = `<span class="fav-temp fav-temp-loading">…</span>`;
    }

    go.appendChild(nameEl);
    go.appendChild(metaEl);

    const del = document.createElement("button");
    del.type = "button";
    del.className = "fav-del";
    del.textContent = "✕";
    del.title = "즐겨찾기에서 제거";
    del.setAttribute("aria-label", `${f.name} 즐겨찾기 제거`);
    del.addEventListener("click", () => {
      const next = loadFavorites();
      next.splice(i, 1);
      saveFavorites(next);
      renderFavorites();
      updateFavToggle();
    });

    li.appendChild(go);
    li.appendChild(del);
    listEl.appendChild(li);
  });

  // 각 지역의 최신 날씨를 백그라운드로 갱신
  refreshFavWeather();
}

/* ──────────────────────────────────────────────
   현재 날씨 공유 — Web Share API, 미지원 시 클립보드 복사
   ────────────────────────────────────────────── */
// 공유용 요약 텍스트 만들기
function buildShareText() {
  if (!lastRegion || !lastData) return "";
  const c = lastData.current;
  const d = lastData.daily;
  const [, desc] = WEATHER_CODE[c.weather_code] || ["", "알 수 없음"];
  const lines = [
    `🌤️ ${lastRegion.name} 현재 날씨`,
    `${desc} ${Math.round(c.temperature_2m)}°C (체감 ${Math.round(c.apparent_temperature)}°C)`,
    `💧 습도 ${c.relative_humidity_2m}% · 🌬️ 바람 ${c.wind_speed_10m}km/h`,
  ];
  if (c.uv_index != null) {
    lines.push(`☀️ 자외선 ${Math.round(c.uv_index)} (${gradeOf(c.uv_index, UV_GRADE).label})`);
  }
  if (d && d.temperature_2m_max && d.temperature_2m_min) {
    const tmax = Math.round(d.temperature_2m_max[0]);
    const tmin = Math.round(d.temperature_2m_min[0]);
    lines.push(`🌡️ 최고 ${tmax}°C / 최저 ${tmin}°C (일교차 ${tmax - tmin}°C)`);
  }
  lines.push(`— '오늘 뭐 입지?'`);
  return lines.join("\n");
}

async function shareWeather() {
  const text = buildShareText();
  if (!text) {
    setStatus("공유할 날씨 정보가 없어요. 먼저 지역을 조회해 주세요.", true);
    return;
  }
  const btn = $("share-weather");
  const shareData = {
    title: `${lastRegion.name} 현재 날씨`,
    text,
    url: location.href,
  };

  // 1순위: Web Share API (모바일·지원 브라우저)
  if (navigator.share) {
    try {
      await navigator.share(shareData);
      return;
    } catch (err) {
      // 사용자가 취소한 경우는 조용히 넘어감
      if (err && err.name === "AbortError") return;
    }
  }

  // 2순위: 클립보드 복사
  try {
    await navigator.clipboard.writeText(`${text}\n${location.href}`);
    const original = btn.textContent;
    btn.textContent = "✅ 복사됨";
    btn.disabled = true;
    setTimeout(() => {
      btn.textContent = original;
      btn.disabled = false;
    }, 1600);
  } catch (err) {
    setStatus("공유에 실패했어요. 브라우저가 공유·복사를 지원하지 않아요.", true);
  }
}

// 좌표에서 가장 가까운 시/도를 찾아 이름으로 쓴다 (역지오코딩 없이 라벨만 근사)
function nearestProvince(lat, lon) {
  let best = DOMESTIC[0];
  let bestDist = Infinity;
  for (const p of DOMESTIC) {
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
    lastData = data;
    renderWeather(region, data);
    renderHourly(data);
    renderDaily(data);
    if (airResult) renderAir(airResult);
    else airError();
    renderOutfit(data);
    renderGear(data, airResult);
    renderTip(data);
    updateFavToggle();
    // 지역이 바뀌어 날씨가 갱신되면, 열려 있는 '내 옷으로 코디' 추천도 새 날씨로 다시 계산
    if (window.refreshCoordIfOpen) window.refreshCoordIfOpen();
    setStatus(`${region.name}의 현재 날씨예요.`);
  } catch (err) {
    $("result").hidden = true;
    $("outfit-panel").hidden = true;
    $("tip").hidden = true;
    setStatus(`날씨를 불러오지 못했어요: ${err.message}`, true);
  } finally {
    $("refresh").disabled = false;
    $("geolocate").disabled = false;
  }
}

// 5-1) 드롭다운에서 선택된 지역 조회 (현재 모드 목록 기준)
function loadSelected() {
  const pIdx = $("province").value;
  if (pIdx === "") {
    setStatus("지역을 선택해 주세요.");
    return;
  }
  const list = currentList();
  const place = list[Number(pIdx)];
  loadRegion({ name: place.name, lat: place.lat, lon: place.lon });
}

// 5-2) 새로고침: 마지막으로 본 지역을 다시 조회 (없으면 드롭다운 선택 기준)
function refreshWeather() {
  if (lastRegion) loadRegion(lastRegion);
  else loadSelected();
}

// 5-3) 현재 위치(브라우저 Geolocation)로 조회
// opts.silent=true 이면 접속 시 자동 조회용: 실패/거부해도 빨간 에러를 띄우지 않고
// 조용히 기존 '지역 선택' 화면으로 둔다 (사용자를 방해하지 않기 위함)
function loadByGeolocation(opts = {}) {
  const silent = opts.silent === true;
  if (!navigator.geolocation) {
    if (!silent) setStatus("이 브라우저에서는 현재 위치를 쓸 수 없어요. 지역을 직접 선택해 주세요.", true);
    return;
  }
  setStatus("현재 위치를 확인하는 중...");
  $("geolocate").disabled = true;
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      const { latitude, longitude } = pos.coords;
      // 실제 날씨는 GPS 좌표로 조회하고, 이름표는 가장 가까운 시/도로 표시
      // (좌표는 서버로 보내지 않고, 날씨 조회 API 호출에만 사용한다)
      const near = nearestProvince(latitude, longitude);
      $("geolocate").disabled = false;
      $("province").selectedIndex = 0; // 드롭다운 선택은 초기화(현재 위치 모드임을 명확히)
      loadRegion({ name: `📍 내 위치 (${near.name} 부근)`, lat: latitude, lon: longitude });
    },
    (err) => {
      $("geolocate").disabled = false;
      if (silent) {
        // 자동 조회 실패/거부: 사용자를 막지 않고 기본 안내만 유지
        setStatus("지역을 선택하거나 현재 위치를 눌러 주세요.");
        return;
      }
      const msg =
        err.code === err.PERMISSION_DENIED
          ? "위치 권한이 거부되었어요. 지역을 직접 선택해 주세요."
          : "현재 위치를 가져오지 못했어요. 지역을 직접 선택해 주세요.";
      setStatus(msg, true);
    },
    { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 }
  );
}

// 접속 시 '한 번만' 자동으로 현재 위치 날씨를 띄운다 (프라이버시 존중)
//  - 이미 권한이 허용된 사용자: 팝업 없이 바로 조회
//  - 아직 안 물어본 사용자: 이 기기에서 처음 한 번만 권한 요청
//  - 거부했거나 한 번 물어본 사용자: 다시 자동으로 띄우지 않음 (선택 존중)
const GEO_AUTO_KEY = "weather-geo-auto-asked";
async function maybeAutoLocate() {
  if (!navigator.geolocation) return;

  // 권한 상태를 확인할 수 있으면 상태에 따라 분기
  if (navigator.permissions && navigator.permissions.query) {
    try {
      const status = await navigator.permissions.query({ name: "geolocation" });
      if (status.state === "granted") {
        // 이미 허용된 사용자: 팝업 없이 바로 조회
        loadByGeolocation({ silent: true });
        return;
      }
      if (status.state === "denied") {
        // 사용자가 이전에 거부: 자동으로 다시 조르지 않음
        return;
      }
      // state === "prompt": 아래 '처음 한 번' 로직으로
    } catch {
      // Permissions API 조회 실패 시에도 아래 폴백으로 처리
    }
  }

  // 아직 권한 상태가 'prompt'이거나 확인 불가: 이 기기에서 처음 방문 때만 1회 요청
  let asked = false;
  try { asked = localStorage.getItem(GEO_AUTO_KEY) === "1"; } catch {}
  if (asked) return; // 전에 이미 한 번 자동 요청했으면 다시 띄우지 않음

  try { localStorage.setItem(GEO_AUTO_KEY, "1"); } catch {}
  loadByGeolocation({ silent: true });
}

// 빠른 지역 칩: 현재 모드(국내/해외)의 자주 찾는 도시 몇 개
// 현재 위치는 상단 세그먼트에서 담당하므로 여기선 제외
const QUICK = {
  domestic: [
    { full: "서울특별시", short: "서울" },
    { full: "부산광역시", short: "부산" },
    { full: "대구광역시", short: "대구" },
    { full: "제주특별자치도", short: "제주" },
  ],
  overseas: [
    { full: "🇯🇵 도쿄", short: "🇯🇵 도쿄" },
    { full: "🇹🇭 방콕", short: "🇹🇭 방콕" },
    { full: "🇻🇳 다낭", short: "🇻🇳 다낭" },
    { full: "🇫🇷 파리", short: "🇫🇷 파리" },
  ],
};

function fillQuickRegions() {
  const wrap = $("quick-regions");
  if (!wrap) return;
  wrap.innerHTML = "";
  if (regionMode === "geo") return; // 현재 위치 모드에선 빠른 칩 숨김

  const list = currentList();
  const quick = QUICK[regionMode] || [];
  quick.forEach(({ full, short }) => {
    const idx = list.findIndex((p) => p.name === full);
    if (idx < 0) return;
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "chip";
    chip.textContent = short;
    chip.addEventListener("click", () => {
      $("province").value = String(idx);
      loadRegion({ name: list[idx].name, lat: list[idx].lat, lon: list[idx].lon });
    });
    wrap.appendChild(chip);
  });
}

// 세그먼트(현재위치/국내/해외) 전환
function setRegionMode(mode) {
  regionMode = mode;
  // 세그먼트 버튼 활성 표시
  document.querySelectorAll(".region-seg-btn").forEach((b) => {
    b.classList.toggle("active", b.dataset.mode === mode);
  });

  const searchRow = $("search-row");
  if (mode === "geo") {
    // 현재 위치 모드: 드롭다운 숨기고 바로 위치 조회
    if (searchRow) searchRow.hidden = true;
    fillQuickRegions();
    loadByGeolocation();
  } else {
    // 국내/해외 모드: 드롭다운을 해당 목록으로 채움
    if (searchRow) searchRow.hidden = false;
    fillProvinces();
    fillQuickRegions();
    setStatus(mode === "overseas" ? "해외 도시를 선택해 주세요." : "지역을 선택해 주세요.");
  }
}

// 6) 이벤트 연결
function init() {
  regionMode = "domestic";
  fillProvinces();
  fillQuickRegions();

  // 현재위치 / 국내 / 해외 세그먼트
  document.querySelectorAll(".region-seg-btn").forEach((btn) => {
    btn.addEventListener("click", () => setRegionMode(btn.dataset.mode));
  });

  // 지역을 고르면 바로 조회
  $("province").addEventListener("change", loadSelected);
  // 새로고침은 마지막으로 본 지역(선택 지역 또는 현재 위치)을 다시 조회
  $("refresh").addEventListener("click", refreshWeather);
  // (숨은) 현재 위치 버튼도 호환 유지 (click 이벤트가 opts로 넘어가지 않게 감싼다)
  $("geolocate").addEventListener("click", () => loadByGeolocation());
  // 현재 날씨 공유 버튼
  $("share-weather").addEventListener("click", shareWeather);
  // 즐겨찾기 토글 버튼 + 저장된 목록 표시
  $("fav-toggle").addEventListener("click", toggleFavorite);
  renderFavorites();

  // 접속 시 자동으로 현재 위치 날씨 띄우기 (권한·프라이버시 존중, 한 번만 요청)
  maybeAutoLocate();
}

init();
