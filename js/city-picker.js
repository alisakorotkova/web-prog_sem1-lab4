
'use strict';

(() => {
  const picker = document.querySelector('#city-picker');
  const input = document.querySelector('#city-input');
  const toggle = document.querySelector('#city-picker-toggle');
  const suggestions = document.querySelector('#city-suggestions');
  const options = document.querySelector('#city-options');
  const form = document.querySelector('#city-form');
  const dialog = document.querySelector('#cities-dialog');

  const cities = Array.from(options.options).map(option => option.value);

  function hideSuggestions() {
    suggestions.hidden = true;
    toggle.setAttribute('aria-expanded', 'false');
  }

  function chooseCity(city) {
    input.value = city;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    hideSuggestions();
    input.blur();
    toggle.focus({ preventScroll: true });
  }

  function showSuggestions(query = '') {
    const normalized = normalizeCityName(query);
    const matches = cities.filter(city =>
      normalizeCityName(city).includes(normalized)
    );

    const items = matches.map(city => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'city-suggestion';
      button.textContent = city;
      button.addEventListener('click', () => chooseCity(city));
      return button;
    });

    if (items.length) {
      suggestions.replaceChildren(...items);
    } else {
      const message = document.createElement('p');
      message.className = 'city-suggestions-empty';
      message.textContent = 'Города не найдены';
      suggestions.replaceChildren(message);
    }

    suggestions.hidden = false;
    suggestions.scrollTop = 0;
    toggle.setAttribute('aria-expanded', 'true');
  }

  toggle.addEventListener('click', () => {
    if (!suggestions.hidden) {
      hideSuggestions();
      return;
    }

    input.blur();
    showSuggestions();
    suggestions.scrollIntoView({ block: 'nearest' });
  });

  input.addEventListener('input', () => {
    showSuggestions(input.value);
  });

  input.addEventListener('click', () => {
    showSuggestions(input.value);
  });

  input.addEventListener('keydown', event => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      showSuggestions(input.value);
      suggestions.querySelector('button')?.focus();
    }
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

  form.addEventListener('submit', hideSuggestions);
  dialog.addEventListener('close', hideSuggestions);
})();
