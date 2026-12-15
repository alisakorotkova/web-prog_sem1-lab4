'use strict';

let activeLocation = null;
let requestNumber = 0;

const locations = [];
const locationList = document.querySelector('#location-list');
const cityButton = document.querySelector('#cities-button');
const cityForm = document.querySelector('#city-form');
const cityInput = document.querySelector('#city-input');
const cityOptions = document.querySelector('#city-options');
const cityError = document.querySelector('#city-error');
const refreshButton = document.querySelector('#refresh-button');
const statusText = document.querySelector('#weather-status');
const forecastBody = document.querySelector('#forecast-days');

const days = ['Сегодня', 'Завтра', 'Послезавтра'];

function describeWeather(code) {
  if (code === 0) return 'Ясно';
  if (code === 1) return 'Преимущественно ясно';
  if (code === 2) return 'Переменная облачность';
  if (code === 3) return 'Пасмурно';
  if ([45, 48].includes(code)) return 'Туман';
  if ([51, 53, 55].includes(code)) return 'Морось';
  if ([56, 57].includes(code)) return 'Ледяная морось';
  if ([61, 63, 65].includes(code)) return 'Дождь';
  if ([66, 67].includes(code)) return 'Ледяной дождь';
  if ([71, 73, 75, 77].includes(code)) return 'Снег';
  if ([80, 81, 82].includes(code)) return 'Ливень';
  if ([85, 86].includes(code)) return 'Снегопад';
  if ([95, 97].includes(code)) return 'Гроза';
  if ([96, 99].includes(code)) return 'Гроза с градом';
  return 'Нет данных';
}

function degrees(value) {
  return Number.isFinite(value) ? `${Math.round(value)}°` : '—';
}

function renderWeather({ current, daily }) {
  const columns = [
    daily?.weather_code,
    daily?.temperature_2m_min,
    daily?.temperature_2m_max
  ];

  if (
    !Number.isFinite(current?.temperature_2m) ||
    !columns.every(column => Array.isArray(column) && column.length === days.length)
  ) {
    throw new Error('Неполный прогноз');
  }

  const rows = days.map((day, index) => {
    const row = document.createElement('tr');
    const heading = document.createElement('th');
    heading.scope = 'row';
    heading.textContent = day;
    row.append(heading);

    const values = [
      describeWeather(daily.weather_code[index]),
      degrees(daily.temperature_2m_min[index]),
      degrees(daily.temperature_2m_max[index])
    ];

    for (const value of values) {
      const cell = document.createElement('td');
      cell.textContent = value;
      row.append(cell);
    }

    return row;
  });

  document.querySelector('#temperature').textContent = degrees(current.temperature_2m);
  document.querySelector('#condition').textContent = describeWeather(current.weather_code);
  document.querySelector('#today-min').textContent = degrees(daily.temperature_2m_min[0]);
  document.querySelector('#today-max').textContent = degrees(daily.temperature_2m_max[0]);
  forecastBody.replaceChildren(...rows);
}

async function loadWeather() {
  if (!activeLocation) return;

  const number = ++requestNumber;
  refreshButton.disabled = true;
  statusText.textContent = 'Загружаем прогноз…';

  const params = new URLSearchParams({
    latitude: activeLocation.latitude,
    longitude: activeLocation.longitude,
    current: 'temperature_2m,weather_code',
    daily: 'weather_code,temperature_2m_min,temperature_2m_max',
    timezone: 'auto',
    forecast_days: '3'
  });

  try {
    const response = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`, {
      cache: 'no-store'
    });

    if (!response.ok) throw new Error(`HTTP ${response.status}`);

    const data = await response.json();
    if (number !== requestNumber) return;

    renderWeather(data);

    const time = new Date().toLocaleTimeString('ru-RU', {
      hour: '2-digit',
      minute: '2-digit'
    });

    statusText.textContent = `Обновлено в ${time}`;
  } catch {
    if (number !== requestNumber) return;

    statusText.textContent = forecastBody.children.length
      ? 'Не удалось обновить прогноз. Показаны предыдущие данные.'
      : 'Не удалось загрузить прогноз. Нажми «Обновить», чтобы попробовать снова.';
  } finally {
    if (number === requestNumber) refreshButton.disabled = false;
  }
}

function showForm() {
  cityForm.hidden = false;
  cityButton.setAttribute('aria-expanded', 'true');
  cityInput.focus();
}

function rememberLocation(location) {
  const existing = locations.find(item => item.name === location.name);
  if (existing) return existing;

  locations.push(location);

  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = location.name;
  button.setAttribute('aria-pressed', 'false');
  button.addEventListener('click', () => selectLocation(location));

  locationList.append(button);
  locationList.hidden = false;
  return location;
}

function selectLocation(location) {
  activeLocation = rememberLocation(location);

  for (const button of locationList.children) {
    button.setAttribute('aria-pressed', String(button.textContent === activeLocation.name));
  }

  document.querySelector('#location-name').textContent = location.name;

  for (const id of ['temperature', 'today-min', 'today-max']) {
    document.getElementById(id).textContent = '—';
  }

  document.querySelector('#condition').textContent = '';
  forecastBody.replaceChildren();
  cityForm.hidden = true;
  cityButton.setAttribute('aria-expanded', 'false');
  loadWeather();
}

cityButton.addEventListener('click', showForm);

cityInput.addEventListener('input', () => {
  cityError.textContent = '';
  cityInput.removeAttribute('aria-invalid');
});

cityForm.addEventListener('submit', event => {
  event.preventDefault();

  const name = cityInput.value.trim().toLocaleLowerCase('ru');
  const option = Array.from(cityOptions.options).find(item =>
    item.value.toLocaleLowerCase('ru') === name
  );

  if (!option) {
    cityError.textContent = 'Выбери город из предложенного списка.';
    cityInput.setAttribute('aria-invalid', 'true');
    cityInput.focus();
    return;
  }

  selectLocation({
    name: option.value,
    latitude: Number(option.dataset.lat),
    longitude: Number(option.dataset.lon)
  });

  cityForm.reset();
  cityError.textContent = '';
  cityInput.removeAttribute('aria-invalid');
  cityButton.focus();
});

refreshButton.addEventListener('click', loadWeather);

function offerManualChoice(message) {
  if (activeLocation) return;

  statusText.textContent = message;
  showForm();
}

function requestCurrentLocation() {
  if (!window.isSecureContext) {
    offerManualChoice('Для геолокации открой сайт через localhost или HTTPS. Можно также выбрать город.');
    return;
  }

  if (!navigator.geolocation) {
    offerManualChoice('Геолокация недоступна в этом браузере. Выбери город.');
    return;
  }

  statusText.textContent = 'Определяем местоположение…';

  navigator.geolocation.getCurrentPosition(
    ({ coords }) => {
      const location = {
        name: 'Текущее местоположение',
        latitude: coords.latitude,
        longitude: coords.longitude
      };

      if (activeLocation || !cityForm.hidden) {
        rememberLocation(location);
        if (!activeLocation) {
          statusText.textContent = 'Выбери город или нажми «Текущее местоположение».';
        }
        return;
      }

      selectLocation(location);
    },
    (error) => {
      const messages = {
        1: 'Доступ к геолокации закрыт. Разреши его в настройках или выбери город.',
        2: 'Не удалось определить координаты устройства. Выбери город.',
        3: 'Браузер не успел определить местоположение. Выбери город.'
      };

      offerManualChoice(messages[error.code] ?? 'Геолокация недоступна. Выбери город.');
    },
    { timeout: 20000, maximumAge: 300000 }
  );
}

requestCurrentLocation();
