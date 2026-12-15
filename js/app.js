
'use strict';

const STORAGE_KEY = 'weather-lab4-state';
const REFRESH_INTERVAL = 15 * 60 * 1000;
const CURRENT_LOCATION_NAME = 'Текущее местоположение';

const locations = [];
let activeLocation = null;
let requestNumber = 0;
let geolocationRequestNumber = 0;

const cityButton = document.querySelector('#cities-button');
const addCityButton = document.querySelector('#add-city');
const closeCitiesButton = document.querySelector('#close-cities');
const citiesDialog = document.querySelector('#cities-dialog');
const citiesNote = document.querySelector('#cities-note');
const desktopList = document.querySelector('#desktop-locations');
const mobileList = document.querySelector('#mobile-locations');
const desktopEmpty = document.querySelector('#desktop-empty');

const cityForm = document.querySelector('#city-form');
const cityInput = document.querySelector('#city-input');
const cityError = document.querySelector('#city-error');

const refreshButton = document.querySelector('#refresh-button');
const statusText = document.querySelector('#weather-status');
const forecastBody = document.querySelector('#forecast-days');
const locationName = document.querySelector('#location-name');
const locationDetail = document.querySelector('#location-detail');
const temperature = document.querySelector('#temperature');
const condition = document.querySelector('#condition');
const todayMin = document.querySelector('#today-min');
const todayMax = document.querySelector('#today-max');

const days = ['Сегодня', 'Завтра', 'Послезавтра'];

function normalizeCityName(name) {
  return name.trim()
    .toLocaleLowerCase('ru')
    .replace(/[\s‐‑–—-]+/g, ' ');
}

function getLocationKey(location) {
  if (!location) return null;

  if (location.name === CURRENT_LOCATION_NAME) {
    return 'current';
  }

  if (Number.isInteger(location.id)) {
    return `geo:${location.id}`;
  }

  return `local:${normalizeCityName(location.name)}:${location.latitude}:${location.longitude}`;
}

function formatLocationDetail(location) {
  if (!location || location.name === CURRENT_LOCATION_NAME) {
    return '';
  }

  const parts = [
    location.district,
    location.region,
    location.country
  ].filter(part =>
    typeof part === 'string' &&
    part.trim() !== '' &&
    normalizeCityName(part) !== normalizeCityName(location.name)
  );

  return [...new Set(parts)].join(', ');
}

function renderLocationDetail(location) {
  const detail = formatLocationDetail(location);

  locationDetail.textContent = detail;
  locationDetail.hidden = !detail;
}

function saveState() {
  const state = {
    locations,
    activeLocationKey: getLocationKey(activeLocation),
    activeLocationName: activeLocation?.name ?? null
  };

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (error) {
    console.warn('Не удалось сохранить города.', error);
  }
}

function isValidLocation(location) {
  return location !== null &&
    typeof location === 'object' &&
    typeof location.name === 'string' &&
    location.name.trim() !== '' &&
    Number.isFinite(location.latitude) &&
    Number.isFinite(location.longitude) &&
    Math.abs(location.latitude) <= 90 &&
    Math.abs(location.longitude) <= 180 &&
    (
      location.id === undefined ||
      (Number.isInteger(location.id) && location.id > 0)
    ) &&
    ['country', 'region', 'district'].every(key =>
      location[key] === undefined || typeof location[key] === 'string'
    );
}

function restoreState() {
  let state;

  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === null) return false;

    state = JSON.parse(saved);
  } catch {
    return false;
  }

  if (
    !Array.isArray(state?.locations) ||
    !state.locations.every(isValidLocation) ||
    new Set(state.locations.map(getLocationKey)).size !== state.locations.length
  ) {
    return false;
  }

  locations.push(...state.locations);
  renderLocations();

  if (locations.length === 0) {
    showEmptyState();
    return true;
  }

  const selected = locations.find(location =>
    getLocationKey(location) === state.activeLocationKey
  ) ?? locations.find(location =>
    location.name === state.activeLocationName
  );

  selectLocation(selected ?? locations[0]);
  return true;
}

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
  if (code === 95) return 'Гроза';
  if ([96, 99].includes(code)) return 'Гроза с градом';
  return 'Нет данных';
}

function degrees(value) {
  return Number.isFinite(value) ? `${Math.round(value)}°` : '—';
}

function applyTheme(isDay) {
  document.documentElement.classList.toggle('is-day', isDay === 1);
}

function clearForecast() {
  applyTheme(0);
  temperature.textContent = '—';
  condition.textContent = '';
  todayMin.textContent = '—';
  todayMax.textContent = '—';
  forecastBody.replaceChildren();
}

function renderWeather({ current, daily }) {
  const columns = [
    daily?.weather_code,
    daily?.temperature_2m_min,
    daily?.temperature_2m_max
  ];

  if (
    !Number.isFinite(current?.temperature_2m) ||
    !columns.every(column =>
      Array.isArray(column) && column.length === days.length
    )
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

  temperature.textContent = degrees(current.temperature_2m);
  condition.textContent = describeWeather(current.weather_code);
  todayMin.textContent = degrees(daily.temperature_2m_min[0]);
  todayMax.textContent = degrees(daily.temperature_2m_max[0]);

  forecastBody.replaceChildren(...rows);
  applyTheme(current.is_day);
}

async function loadWeather() {
  if (!activeLocation) return;

  const number = ++requestNumber;

  refreshButton.disabled = true;
  statusText.textContent = 'Загружаем прогноз…';

  const params = new URLSearchParams({
    latitude: activeLocation.latitude,
    longitude: activeLocation.longitude,
    current: 'temperature_2m,weather_code,is_day',
    daily: 'weather_code,temperature_2m_min,temperature_2m_max',
    timezone: 'auto',
    forecast_days: '3'
  });

  try {
    const response = await fetch(
      `https://api.open-meteo.com/v1/forecast?${params}`,
      { cache: 'no-store' }
    );

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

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
    if (number === requestNumber) {
      refreshButton.disabled = false;
    }
  }
}

function openCities() {
  if (!citiesDialog.open) {
    citiesDialog.showModal();
  }
}

function clearCityError() {
  cityError.textContent = '';
  cityInput.removeAttribute('aria-invalid');
}

function rememberLocation(location) {
  const key = getLocationKey(location);

  let existing = locations.find(item =>
    getLocationKey(item) === key
  );

  if (!existing && key !== 'current') {
    existing = locations.find(item =>
      item.name !== CURRENT_LOCATION_NAME &&
      (!Number.isInteger(item.id) || !Number.isInteger(location.id)) &&
      normalizeCityName(item.name) === normalizeCityName(location.name) &&
      Math.abs(item.latitude - location.latitude) < 0.1 &&
      Math.abs(item.longitude - location.longitude) < 0.1
    );
  }

  if (existing) {
    if (
      key === 'current' ||
      Number.isInteger(location.id) ||
      !Number.isInteger(existing.id)
    ) {
      Object.assign(existing, location);
    }

    return existing;
  }

  locations.push(location);
  return location;
}

function createCityRow(location) {
  const row = document.createElement('div');
  row.className = 'city-row';

  const isCurrent = location.name === CURRENT_LOCATION_NAME;

  row.classList.toggle('is-current', isCurrent);

  const selectButton = document.createElement('button');

  selectButton.type = 'button';
  selectButton.className = 'city-select';
  selectButton.dataset.locationKey = getLocationKey(location);

  const name = document.createElement('span');
  name.className = 'city-location-name';
  name.textContent = location.name;

  selectButton.append(name);

  const detail = formatLocationDetail(location);

  if (detail) {
    const description = document.createElement('span');
    description.className = 'city-location-detail';
    description.textContent = detail;
    selectButton.append(description);
  }

  selectButton.addEventListener('click', () => {
    if (isCurrent) {
      requestCurrentLocation(true);
      return;
    }

    selectLocation(location);

    if (citiesDialog.open) {
      citiesDialog.close();
    }
  });

  row.append(selectButton);

  if (isCurrent) return row;

  const removeButton = document.createElement('button');

  removeButton.type = 'button';
  removeButton.className = 'icon-button remove-city';

  const fullName = detail
    ? `${location.name}, ${detail}`
    : location.name;

  removeButton.title = `Удалить: ${fullName}`;
  removeButton.setAttribute('aria-label', `Удалить: ${fullName}`);

  removeButton.addEventListener('click', () => {
    removeLocation(location);
  });

  row.append(removeButton);

  return row;
}

function renderLocations() {
  const cities = locations.filter(location =>
    location.name !== CURRENT_LOCATION_NAME
  );

  const currentLocation = { name: CURRENT_LOCATION_NAME };

  for (const list of [desktopList, mobileList]) {
    const rows = [currentLocation, ...cities].map(createCityRow);
    list.replaceChildren(...rows);
  }

  desktopEmpty.hidden = cities.length > 0;
  highlightActiveLocation();
}

function highlightActiveLocation() {
  const activeKey = getLocationKey(activeLocation);

  for (const list of [desktopList, mobileList]) {
    for (const row of list.children) {
      const button = row.querySelector('.city-select');
      const selected = button.dataset.locationKey === activeKey;

      row.classList.toggle('is-active', selected);
      button.setAttribute('aria-pressed', String(selected));
    }
  }
}

function selectLocation(location) {
  geolocationRequestNumber++;
  activeLocation = location;

  locationName.textContent = location.name;
  citiesNote.textContent = '';

  renderLocationDetail(location);
  highlightActiveLocation();
  saveState();
  clearForecast();
  loadWeather();
}

function showEmptyState() {
  geolocationRequestNumber++;
  activeLocation = null;
  requestNumber++;

  clearForecast();
  highlightActiveLocation();
  renderLocationDetail(null);

  locationName.textContent = 'Выбери город';
  statusText.textContent = 'Добавь город или выбери текущее местоположение.';
  citiesNote.textContent = '';
  refreshButton.disabled = true;

  openCities();
  cityInput.focus();
}

function removeLocation(location) {
  if (location.name === CURRENT_LOCATION_NAME) return;

  const index = locations.indexOf(location);

  if (index === -1) return;

  const cities = locations.filter(item =>
    item.name !== CURRENT_LOCATION_NAME
  );

  const cityIndex = cities.indexOf(location);

  locations.splice(index, 1);
  renderLocations();

  if (locations.length === 0) {
    showEmptyState();
    saveState();
    return;
  }

  const remainingCities = locations.filter(item =>
    item.name !== CURRENT_LOCATION_NAME
  );

  const nextLocation = remainingCities[
    Math.min(cityIndex, remainingCities.length - 1)
  ] ?? locations.find(item =>
    item.name === CURRENT_LOCATION_NAME
  );

  if (activeLocation === location) {
    selectLocation(nextLocation);
  } else {
    saveState();
  }

  const visibleList = citiesDialog.open ? mobileList : desktopList;

  const nextButton = Array.from(
    visibleList.querySelectorAll('.city-select')
  ).find(button =>
    button.dataset.locationKey === getLocationKey(nextLocation)
  );

  nextButton?.focus();
}

cityButton.addEventListener('click', openCities);

addCityButton.addEventListener('click', () => {
  openCities();
  cityInput.focus();
});

closeCitiesButton.addEventListener('click', () => {
  citiesDialog.close();
});

citiesDialog.addEventListener('click', event => {
  if (event.target !== citiesDialog) return;

  const bounds = citiesDialog.getBoundingClientRect();

  const outside =
    event.clientX < bounds.left ||
    event.clientX >= bounds.right ||
    event.clientY < bounds.top ||
    event.clientY >= bounds.bottom;

  if (outside) {
    citiesDialog.close();
  }
});

citiesDialog.addEventListener('close', () => {
  cityForm.reset();
  clearCityError();

  const mobile = window.matchMedia('(max-width: 760px)').matches;
  const opener = mobile ? cityButton : addCityButton;

  opener.focus();
});

cityInput.addEventListener('input', clearCityError);

cityForm.addEventListener('submit', event => {
  event.preventDefault();

  const selected = cityPicker.getSelectedCity();

  if (!selected || !isValidLocation(selected)) {
    cityError.textContent = 'Выбери город из предложенного списка.';
    cityInput.setAttribute('aria-invalid', 'true');
    cityInput.focus();
    cityPicker.ensureSuggestions();
    return;
  }

  const location = rememberLocation({ ...selected });

  renderLocations();
  selectLocation(location);
  citiesDialog.close();
});

refreshButton.addEventListener('click', loadWeather);

function offerManualChoice(message) {
  if (activeLocation?.name === CURRENT_LOCATION_NAME) {
    statusText.textContent = 'Не удалось обновить координаты. Используются последние сохраненные координаты.';
  } else if (activeLocation) {
    statusText.textContent = `Не удалось определить местоположение. Открыто: ${activeLocation.name}.`;
  } else {
    locationName.textContent = 'Выбери город';
    statusText.textContent = message;
  }

  citiesNote.textContent = message;
  openCities();
}

function requestCurrentLocation(closeOnSuccess = false) {
  const number = ++geolocationRequestNumber;

  if (!window.isSecureContext) {
    offerManualChoice('Для геолокации открой сайт через localhost или HTTPS. Можно также выбрать город.');
    return;
  }

  if (!navigator.geolocation) {
    offerManualChoice('Геолокация недоступна в этом браузере. Выбери город.');
    return;
  }

  statusText.textContent = 'Определяем местоположение…';
  citiesNote.textContent = 'Определяем местоположение…';

  navigator.geolocation.getCurrentPosition(
    ({ coords }) => {
      if (number !== geolocationRequestNumber) return;

      const location = rememberLocation({
        name: CURRENT_LOCATION_NAME,
        latitude: coords.latitude,
        longitude: coords.longitude
      });

      renderLocations();
      selectLocation(location);

      if (closeOnSuccess && citiesDialog.open) {
        citiesDialog.close();
      }
    },
    error => {
      if (number !== geolocationRequestNumber) return;

      const messages = {
        1: 'Доступ к геолокации закрыт. Разреши его в настройках или выбери город.',
        2: 'Не удалось определить координаты устройства. Выбери город.',
        3: 'Браузер не успел определить местоположение. Выбери город.'
      };

      offerManualChoice(
        messages[error.code] ?? 'Геолокация недоступна. Выбери город.'
      );
    },
    { timeout: 20000, maximumAge: 0 }
  );
}

if (!restoreState()) {
  renderLocations();
  requestCurrentLocation();
}

setInterval(() => {
  if (
    !document.hidden &&
    activeLocation &&
    !refreshButton.disabled
  ) {
    loadWeather();
  }
}, REFRESH_INTERVAL);
