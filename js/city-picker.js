
'use strict';

const cityPicker = (() => {
  const SEARCH_URL = 'https://geocoding-api.open-meteo.com/v1/search';
  const SEARCH_DELAY = 350;

  const picker = document.querySelector('#city-picker');
  const input = document.querySelector('#city-input');
  const toggle = document.querySelector('#city-picker-toggle');
  const suggestions = document.querySelector('#city-suggestions');
  const options = document.querySelector('#city-options');
  const dialog = document.querySelector('#cities-dialog');

  const popularCities = Array.from(options.options).map(option => ({
    name: option.value,
    latitude: Number(option.dataset.lat),
    longitude: Number(option.dataset.lon),
    country: option.dataset.country ?? '',
    region: option.dataset.region ?? ''
  }));

  let selectedCity = null;
  let searchTimer = null;
  let searchController = null;
  let searchNumber = 0;

  function cancelSearch() {
    clearTimeout(searchTimer);
    searchController?.abort();
    searchController = null;
    searchNumber++;
  }

  function hideSuggestions() {
    cancelSearch();
    suggestions.hidden = true;
    toggle.setAttribute('aria-expanded', 'false');
  }

  function openSuggestions() {
    suggestions.hidden = false;
    suggestions.scrollTop = 0;
    toggle.setAttribute('aria-expanded', 'true');
  }

  function showMessage(text) {
    const message = document.createElement('p');
    message.className = 'city-suggestions-empty';
    message.setAttribute('role', 'status');
    message.textContent = text;

    suggestions.replaceChildren(message);
    openSuggestions();
  }

  function chooseCity(city) {
    selectedCity = city;
    input.value = city.name;

    clearCityError();
    hideSuggestions();
    input.blur();
    toggle.focus({ preventScroll: true });
  }

  function renderSuggestions(cities, headingText = '') {
    const items = [];

    if (headingText) {
      const heading = document.createElement('p');
      heading.className = 'city-suggestions-heading';
      heading.textContent = headingText;
      items.push(heading);
    }

    for (const city of cities) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'city-suggestion';

      const name = document.createElement('span');
      name.className = 'city-suggestion-name';
      name.textContent = city.name;

      button.append(name);

      const detail = formatLocationDetail(city);

      if (detail) {
        const description = document.createElement('span');
        description.className = 'city-suggestion-detail';
        description.textContent = detail;
        button.append(description);
      }

      button.addEventListener('click', () => chooseCity(city));
      items.push(button);
    }

    suggestions.replaceChildren(...items);
    openSuggestions();
  }

  function showPopularCities() {
    cancelSearch();
    renderSuggestions(popularCities, 'Популярные города');
  }

  async function searchCities(query, number) {
    if (number !== searchNumber) return;

    const controller = new AbortController();
    searchController = controller;

    const popularMatch = popularCities.find(city =>
      normalizeCityName(city.name) === normalizeCityName(query)
    );

    const params = new URLSearchParams({
      name: popularMatch?.name ?? query,
      count: '50',
      language: 'ru',
      format: 'json'
    });

    try {
      const response = await fetch(`${SEARCH_URL}?${params}`, {
        signal: controller.signal
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const data = await response.json();

      if (data.error) {
        throw new Error(data.reason ?? 'Ошибка поиска');
      }

      if (number !== searchNumber || !dialog.open) return;

      const cities = (data.results ?? [])
        .filter(item =>
          Number.isInteger(item.id) &&
          typeof item.name === 'string' &&
          item.feature_code?.startsWith('PPL') &&
          !['PPLH', 'PPLQ', 'PPLW'].includes(item.feature_code) &&
          Number.isFinite(item.latitude) &&
          Number.isFinite(item.longitude)
        )
        .map(item => ({
          id: item.id,
          name: item.name,
          latitude: item.latitude,
          longitude: item.longitude,
          country: item.country ?? '',
          region: item.admin1 ?? '',
          district: item.admin2 ?? ''
        }))
        .filter(isValidLocation);

      if (cities.length === 0) {
        showMessage('Города не найдены. Попробуй другое название.');
        return;
      }

      renderSuggestions(cities, 'Результаты поиска');
    } catch (error) {
      if (
        error.name === 'AbortError' ||
        number !== searchNumber ||
        !dialog.open
      ) {
        return;
      }

      showMessage('Не удалось выполнить поиск. Проверь подключение к интернету.');
    } finally {
      if (searchController === controller) {
        searchController = null;
      }
    }
  }

  function scheduleSearch(value) {
    cancelSearch();

    const query = value.trim();

    if (query.length === 0) {
      renderSuggestions(popularCities, 'Популярные города');
      return;
    }

    if (query.length < 2) {
      showMessage('Введи еще хотя бы один символ.');
      return;
    }

    showMessage('Ищем города…');

    const number = searchNumber;

    searchTimer = setTimeout(() => {
      searchCities(query, number);
    }, SEARCH_DELAY);
  }

  function getSelectedCity() {
    if (!selectedCity) return null;

    return normalizeCityName(input.value) === normalizeCityName(selectedCity.name)
      ? selectedCity
      : null;
  }

  function ensureSuggestions() {
    if (suggestions.hidden) {
      scheduleSearch(input.value);
    }
  }

  toggle.addEventListener('click', () => {
    if (!suggestions.hidden) {
      hideSuggestions();
      return;
    }

    input.blur();

    if (getSelectedCity() || !input.value.trim()) {
      showPopularCities();
    } else {
      scheduleSearch(input.value);
    }

    suggestions.scrollIntoView({ block: 'nearest' });
  });

  input.addEventListener('input', () => {
    selectedCity = null;
    scheduleSearch(input.value);
  });

  input.addEventListener('click', ensureSuggestions);

  input.addEventListener('keydown', event => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      ensureSuggestions();
      suggestions.querySelector('button')?.focus();
    }
  });

  suggestions.addEventListener('keydown', event => {
    if (!['ArrowDown', 'ArrowUp'].includes(event.key)) return;

    const buttons = Array.from(suggestions.querySelectorAll('button'));
    const index = buttons.indexOf(document.activeElement);

    if (index === -1) return;

    event.preventDefault();

    if (event.key === 'ArrowUp' && index === 0) {
      input.focus();
      return;
    }

    const nextIndex = event.key === 'ArrowDown'
      ? Math.min(index + 1, buttons.length - 1)
      : index - 1;

    buttons[nextIndex]?.focus();
  });

  picker.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !suggestions.hidden) {
      event.preventDefault();
      event.stopPropagation();
      hideSuggestions();
      toggle.focus({ preventScroll: true });
    }
  });

  document.addEventListener('click', event => {
    if (!picker.contains(event.target)) {
      hideSuggestions();
    }
  });

  dialog.addEventListener('close', () => {
    selectedCity = null;
    hideSuggestions();
    suggestions.replaceChildren();
  });

  return {
    getSelectedCity,
    ensureSuggestions
  };
})();
