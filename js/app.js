'use strict';

const city = { name: 'Париж', latitude: 48.8566, longitude: 2.3522 };
const days = ['Сегодня', 'Завтра', 'Послезавтра'];
const refreshButton = document.querySelector('#refresh-button');
const statusText = document.querySelector('#weather-status');
const forecastBody = document.querySelector('#forecast-days');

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
  if (refreshButton.disabled) return;

  refreshButton.disabled = true;
  statusText.textContent = 'Загружаем прогноз…';

  const params = new URLSearchParams({
    latitude: city.latitude,
    longitude: city.longitude,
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

    renderWeather(await response.json());

    const time = new Date().toLocaleTimeString('ru-RU', {
      hour: '2-digit',
      minute: '2-digit'
    });

    statusText.textContent = `Обновлено в ${time}`;
  } catch {
    statusText.textContent = forecastBody.children.length
      ? 'Не удалось обновить прогноз. Показаны предыдущие данные.'
      : 'Не удалось загрузить прогноз. Нажми «Обновить», чтобы попробовать снова.';
  } finally {
    refreshButton.disabled = false;
  }
}

document.querySelector('#location-name').textContent = city.name;
refreshButton.addEventListener('click', loadWeather);
loadWeather();