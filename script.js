async function loadAppData() {
  try {
    const response = await fetch('data.json');
    const data = await response.json();
    return data;
  } catch (error) {
    console.error('Failed to load app data:', error);
    return null;
  }
}

function formatCurrency(value) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD'
  }).format(value);
}

function getCurrentMode(settings, now = new Date()) {
  if (settings.mode_override.value !== 'auto') {
    return settings.mode_override.value;
  }

  const hour = now.getHours();
  const lunchStart = settings.lunch_start_hour.value;
  const lunchEnd = settings.lunch_end_hour.value;
  const lateStart = settings.late_night_start_hour.value;

  if (hour >= lateStart) {
    return 'late_night';
  }

  if (hour >= lunchStart && hour < lunchEnd) {
    return 'lunch_rush';
  }

  return 'standard';
}

function getModeContent(messages, mode) {
  if (mode === 'lunch_rush') {
    return {
      label: messages.lunch_label.value,
      message: messages.lunch_message.value
    };
  }

  if (mode === 'late_night') {
    return {
      label: messages.late_label.value,
      message: messages.late_message.value
    };
  }

  return {
    label: messages.standard_label.value,
    message: messages.standard_message.value
  };
}

function renderLocations(locations) {
  const list = document.getElementById('location-list');
  list.innerHTML = locations.map((location, idx) => `
    <div class="location-row">
      <span class="location-dot"></span>
      <div class="location-copy">
        <strong class="location-name" data-bind-text="locations.${idx}.name">${location.name}</strong>
        <span class="location-neighborhood" data-bind-text="locations.${idx}.neighborhood">${location.neighborhood}</span>
        <span class="location-address" data-bind-text="locations.${idx}.address">${location.address}</span>
      </div>
    </div>
  `).join('');
}

function applyStaticBindings(data) {
  const { storefront, ui_labels } = data.sections;

  document.title = storefront.chain_name.value;
  document.querySelector('.brand-logo').src = storefront.logo.value;
  document.querySelector('.brand-logo').alt = `${storefront.chain_name.value} logo`;
  document.querySelector('.brand-title').textContent = storefront.chain_name.value;
  document.querySelector('.brand-subtitle').textContent = storefront.tagline.value;

  document.querySelector('[data-bind-text="ui_labels.now_serving_label"]').textContent = ui_labels.now_serving_label.value;
  document.querySelector('[data-bind-text="ui_labels.board_mode_label"]').textContent = ui_labels.board_mode_label.value;
  document.querySelector('[data-bind-text="ui_labels.locations_label"]').textContent = ui_labels.locations_label.value;
  document.querySelector('[data-bind-text="ui_labels.specials_kicker"]').textContent = ui_labels.specials_kicker.value;
  document.querySelector('[data-bind-text="ui_labels.specials_heading"]').textContent = ui_labels.specials_heading.value;
  document.querySelector('[data-bind-text="ui_labels.menu_kicker"]').textContent = ui_labels.menu_kicker.value;
  document.querySelector('[data-bind-text="ui_labels.menu_heading"]').textContent = ui_labels.menu_heading.value;
  document.querySelector('[data-bind-text="storefront.board_title"]').textContent = storefront.board_title.value;
  document.querySelector('[data-bind-text="ui_labels.footer_label"]').textContent = ui_labels.footer_label.value;
}

function renderSpecials(data) {
  const specials = data.sections.daily_specials.value;
  const locations = data.sections.locations.value;
  const grid = document.getElementById('specials-grid');

  grid.innerHTML = specials.map((special, idx) => {
    const location = locations.find((entry) => entry.id === special.location);
    const locationIdx = locations.findIndex((entry) => entry.id === special.location);

    return `
      <article class="special-card">
        <img data-bind-src="daily_specials.${idx}.image" src="${special.image}" data-bind-attr="alt:daily_specials.${idx}.title" alt="${special.title}">
        <div class="special-overlay"></div>
        <div class="special-content">
          <span class="badge" data-bind-text="daily_specials.${idx}.badge_text">${special.badge_text}</span>
          <h3 class="special-card-title" data-bind-text="daily_specials.${idx}.title">${special.title}</h3>
          <p class="special-card-copy" data-bind-text="daily_specials.${idx}.description">${special.description}</p>
          <div class="special-meta">
            <span class="location-address" data-bind-text="locations.${locationIdx}.name">${location ? location.name : ''}</span>
            <span class="price" data-bind-currency="daily_specials.${idx}.price">${formatCurrency(special.price)}</span>
          </div>
        </div>
      </article>
    `;
  }).join('');
}

function getVisibleCategories(data, mode) {
  const categories = data.sections.menu_categories.value;
  const menuItems = data.sections.menu_items.value;

  const allowedWindows = mode === 'late_night'
    ? ['late_night']
    : mode === 'lunch_rush'
      ? ['all_day', 'lunch_rush']
      : ['all_day'];

  return categories.filter((category) => menuItems.some((item) => item.category === category.id && allowedWindows.includes(item.service_window)));
}

function renderMenu(data, mode) {
  const categories = data.sections.menu_categories.value;
  const menuItems = data.sections.menu_items.value;
  const visibleCategories = getVisibleCategories(data, mode);
  const columns = document.getElementById('menu-columns');

  columns.innerHTML = visibleCategories.map((category) => {
    const categoryIdx = categories.findIndex((entry) => entry.id === category.id);
    const items = menuItems
      .map((item, idx) => ({ ...item, _idx: idx }))
      .filter((item) => item.category === category.id)
      .filter((item) => {
        if (mode === 'late_night') {
          return item.service_window === 'late_night';
        }

        if (mode === 'lunch_rush') {
          return item.service_window === 'all_day' || item.service_window === 'lunch_rush';
        }

        return item.service_window === 'all_day';
      });

    const isComboColumn = mode === 'lunch_rush' && items.some((item) => item.is_combo);

    return `
      <section class="menu-column${isComboColumn ? ' combo-column' : ''}">
        <div class="menu-header">
          <h3 class="menu-title" data-bind-text="menu_categories.${categoryIdx}.name">${category.name}</h3>
          <p class="menu-description" data-bind-text="menu_categories.${categoryIdx}.description">${category.description}</p>
        </div>
        <div class="menu-list">
          ${items.map((item) => `
            <article class="menu-item${mode === 'lunch_rush' && item.is_combo ? ' combo-highlight' : ''}">
              <img class="menu-thumb" data-bind-src="menu_items.${item._idx}.image" src="${item.image}" data-bind-attr="alt:menu_items.${item._idx}.name" alt="${item.name}">
              <div class="menu-item-main">
                <div class="menu-item-name-row">
                  <h4 class="menu-item-name" data-bind-text="menu_items.${item._idx}.name">${item.name}</h4>
                  ${item.is_combo ? `<span class="combo-chip" data-bind-text="ui_labels.combo_chip_label">${data.sections.ui_labels.combo_chip_label.value}</span>` : ''}
                </div>
                <p class="menu-item-copy" data-bind-text="menu_items.${item._idx}.description">${item.description}</p>
              </div>
              <span class="menu-price" data-bind-currency="menu_items.${item._idx}.price">${formatCurrency(item.price)}</span>
            </article>
          `).join('')}
        </div>
      </section>
    `;
  }).join('');
}

function applyModeState(messages, mode) {
  const content = getModeContent(messages, mode);
  const modeLabel = document.getElementById('mode-label');
  const modeMessage = document.getElementById('mode-message');
  const footerMessage = document.getElementById('footer-message');

  modeLabel.textContent = content.label;
  modeMessage.textContent = content.message;
  footerMessage.textContent = content.message;

  document.body.classList.remove('mode-standard', 'mode-lunch_rush', 'mode-late_night');
  document.body.classList.add(`mode-${mode}`);
}

function startClock() {
  const target = document.getElementById('clock-text');

  function tick() {
    const now = new Date();
    target.textContent = now.toLocaleTimeString([], {
      hour: 'numeric',
      minute: '2-digit'
    });
  }

  tick();
  setInterval(tick, 1000 * 30);
}

function startModeRefresh(data) {
  function renderForCurrentTime() {
    const mode = getCurrentMode(data.sections.app_settings);
    applyModeState(data.sections.mode_messages, mode);
    renderMenu(data, mode);
  }

  renderForCurrentTime();
  setInterval(renderForCurrentTime, 1000 * 60);
}

async function init() {
  const data = await loadAppData();
  if (!data) return;

  const settings = data.sections.app_settings;
  document.documentElement.style.setProperty('--primary-color', settings.primary_color.value);
  document.documentElement.style.setProperty('--accent-color', settings.accent_color.value);
  document.documentElement.style.setProperty('--background-color', settings.background_color.value);
  document.documentElement.style.setProperty('--panel-color', settings.panel_color.value);
  document.documentElement.style.setProperty('--text-color', settings.text_color.value);
  document.documentElement.style.setProperty('--muted-color', settings.muted_color.value);

  applyStaticBindings(data);
  renderLocations(data.sections.locations.value);
  renderSpecials(data);
  startClock();
  startModeRefresh(data);

  document.getElementById('app-container').classList.add('loaded');
}

init();
