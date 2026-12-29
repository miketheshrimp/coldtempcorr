const HEIGHTS = [200, 300, 400, 500, 600, 700, 800, 900, 1000, 1500, 2000, 3000, 4000, 5000];
const TABLE = {
  10: [10,10,10,10,20,20,20,20,20,30,40,60,80,90],
  0: [20,20,30,30,40,40,50,50,60,90,120,170,230,280],
  '-10': [20,30,40,50,60,70,80,90,100,150,200,290,390,490],
  '-20': [30,50,60,70,90,100,120,130,140,210,280,420,570,710],
  '-30': [40,60,80,100,120,130,150,170,190,280,380,570,760,950],
  '-40': [50,80,100,120,150,170,190,220,240,360,480,720,970,1210],
  '-50': [60,90,120,150,180,210,240,270,300,450,590,890,1190,1500]
};
const TEMPS = [-50, -40, -30, -20, -10, 0, 10];
// Worked example: Lanzhou Zhongchuan (ZLLL) ILS RWY 36R at −20°C.
// Airport elevation 6,388 ft (1,947 m), RWY 36R threshold 6,329 ft
// (1,929 m) — the 59 ft gap is exactly why DA uses the threshold datum:
// DA 6,529 ft is 200 ft above the threshold but only 141 ft above the
// airport elevation. FAF 8,858 ft (2,700 m) and MSA 11,811 ft (3,600 m)
// from the published procedure (metres converted); verify against the
// current chart before operational use.
const exampleRows = [
  ['IAF', ''],
  ['IF', ''],
  ['FAF', 8858],
  ['Step-down Fix', ''],
  ['DA/MDA', 6529],
  ['GA ALT', ''],
  ['Holding', ''],
  ['MSA', 11811]
];
const initialRows = exampleRows.map(([label]) => [label, '']);
const STANDARD_GRADIENT = 0.052;
const FEET_PER_MINUTE_PER_KNOT = 6076.12 / 60;

const $ = (id) => document.getElementById(id);
const rowsEl = $('altitudeRows');
let lastResults = null;

function isMandatoryRowLabel(label) {
  const text = String(label).trim().toUpperCase();
  return text === 'DA/MDA' || text === 'MAP' || text === 'MISSED APPROACH POINT';
}
// Altitude row blur check: an active altitude below airport elevation is
// certainly a typo (or the wrong elevation); above 22,000 ft MSL likewise —
// that covers the highest procedure altitudes in normal operations (Lhasa
// MSA tops out at 21,700 ft, Xining at 16,732 ft), so anything higher is
// an extra zero.
function checkAltitudeRow(input) {
  const raw = input.value.trim();
  if (raw === '') { checkBlurField(input.id, 'validation', null); return true; }
  const value = Number(raw);
  const elevation = signedElevation('elevation');
  const thresholdValue = $('thresholdElevation').value.trim();
  const threshold = thresholdValue === '' ? elevation : signedElevation('thresholdElevation');
  let message = null;
  if (!Number.isFinite(value) || value > 22000) message = 'Enter a procedure altitude no higher than 22,000 ft MSL.';
  else if ($('elevation').value.trim() !== '' && Number.isFinite(elevation) && value < elevation) {
    message = 'Each active procedure altitude must be at or above the airport elevation.';
  }
  return checkBlurField(input.id, 'validation', message);
}
function syncMandatoryRow(row) {
  const label = row.querySelector('.row-label').textContent;
  row.classList.toggle('mandatory-row', isMandatoryRowLabel(label));
}
// Every input carries a unique name and autocomplete="off". This is load-
// bearing, not decoration: iOS Safari's form-state restoration after a page
// reload re-applies saved values keyed by name when there is one, but by
// document position for unnamed controls — and these rows are JS-generated,
// so positions shift and values land in the wrong fields (2026-12-21:
// procedure altitudes turned up in the Hot page's QNH/wind fields). Row uids
// restart at 0 on every full rebuild, so the standard rows keep the same
// names across reloads and altitude + toggle restore together. Row labels are
// fixed text, not inputs (2026-12-21: people typed altitudes into the label
// box), so only the altitude value and toggle are form controls.
let rowUid = 0;
function rebuildRows(rows) {
  rowsEl.innerHTML = '';
  rowUid = 0;
  rows.forEach(([label, altitude]) => addAltitudeRow(label, altitude));
}
function addAltitudeRow(label = '', altitude = '', active = String(altitude).trim() !== '', removable = false) {
  const uid = rowUid++;
  const row = document.createElement('div');
  row.className = 'altitude-row';
  // Only manually added Fix rows get a delete button; the standard rows
  // (IAF…MSA) cannot be removed, so a stray tap can't delete a required
  // entry. Unneeded standard rows are simply left blank / toggled off.
  row.innerHTML = `
    <label class="toggle-wrap"><input class="row-toggle" type="checkbox" name="alt-toggle-${uid}" autocomplete="off" ${active ? 'checked' : ''} aria-label="Include this fix in calculations"><span class="toggle-ui" aria-hidden="true"></span></label>
    <label class="row-label" for="alt-value-${uid}">${escapeHtml(String(label))}</label>
    <div class="altitude-wrap"><input class="row-input altitude-input" id="alt-value-${uid}" type="number" name="alt-value-${uid}" inputmode="numeric" autocomplete="off" step="1" placeholder="Altitude" value="${escapeHtml(String(altitude))}" aria-label="Published altitude in feet MSL"><span>FT</span></div>
    <button class="drag-handle" type="button" aria-label="Hold and drag to reorder; use Option plus arrow keys on a keyboard">⋮⋮</button>
    ${removable ? '<button class="remove-row" type="button" aria-label="Remove altitude">×</button>' : ''}`;
  const toggle = row.querySelector('.row-toggle');
  const altitudeInput = row.querySelector('.altitude-input');
  syncMandatoryRow(row);
  toggle.addEventListener('change', () => row.classList.toggle('is-disabled', !toggle.checked));
  altitudeInput.addEventListener('input', () => {
    toggle.checked = altitudeInput.value.trim() !== '';
    row.classList.toggle('is-disabled', !toggle.checked);
    // Live typo guard only (prefix-safe); the below-elevation check waits
    // for blur, since a half-typed altitude is below elevation on its way.
    const value = Number(altitudeInput.value.trim());
    checkBlurField(altitudeInput.id, 'validation',
      altitudeInput.value.trim() !== '' && Number.isFinite(value) && value > 22000
        ? 'Enter a procedure altitude no higher than 22,000 ft MSL.' : null);
  });
  row.classList.toggle('is-disabled', !toggle.checked);
  setupRowReordering(row);
  row.querySelector('.remove-row')?.addEventListener('click', () => {
    row.remove();
    clearValidation();
    updateRowCount();
  });
  rowsEl.appendChild(row);
  updateRowCount();
}

function setupRowReordering(row) {
  const handle = row.querySelector('.drag-handle');
  let holdTimer = null;
  let dragging = false;
  let pointerId = null;
  let pointerX = 0;
  let pointerY = 0;
  let grabOffsetX = 0;
  let grabOffsetY = 0;
  let placeholder = null;

  const movePlaceholder = (clientX, clientY) => {
    const siblings = [...rowsEl.querySelectorAll('.altitude-row')].filter(item => item !== row);
    // Phone layout shows two entries per line, so insertion follows reading
    // order (left-to-right, top-to-bottom) using both axes. The single-column
    // layout keeps the original vertical-only rule.
    const twoUp = document.documentElement.classList.contains('phone-layout');
    const next = siblings.find(item => {
      const rect = item.getBoundingClientRect();
      if (!twoUp) return clientY < rect.top + rect.height / 2;
      if (clientY < rect.top) return true;
      return clientY <= rect.bottom && clientX < rect.left + rect.width / 2;
    });
    rowsEl.insertBefore(placeholder, next || null);
  };

  const startDragging = () => {
    const rect = row.getBoundingClientRect();
    dragging = true;
    grabOffsetX = Math.max(0, Math.min(rect.width, pointerX - rect.left));
    grabOffsetY = Math.max(0, Math.min(rect.height, pointerY - rect.top));
    placeholder = document.createElement('div');
    placeholder.className = 'altitude-row-placeholder';
    placeholder.style.height = `${rect.height}px`;
    rowsEl.insertBefore(placeholder, row);
    row.classList.add('dragging');
    row.setAttribute('aria-grabbed', 'true');
    Object.assign(row.style, {
      position: 'fixed',
      left: `${rect.left}px`,
      top: `${pointerY - grabOffsetY}px`,
      width: `${rect.width}px`,
      zIndex: '1000',
      pointerEvents: 'none'
    });
    document.body.classList.add('is-reordering');
  };

  const move = event => {
    if (event.pointerId !== pointerId) return;
    pointerX = event.clientX;
    pointerY = event.clientY;
    if (!dragging) return;
    event.preventDefault();
    if (document.documentElement.classList.contains('phone-layout')) {
      row.style.left = `${pointerX - grabOffsetX}px`;
    }
    row.style.top = `${pointerY - grabOffsetY}px`;
    if (pointerY < 70) window.scrollBy(0, -10);
    if (pointerY > window.innerHeight - 70) window.scrollBy(0, 10);
    // Insertion follows the dragged row's center, not the pointer: the
    // handle sits at the row's right edge, so pointer-based insertion made
    // right-column rows in the two-up phone layout refuse to move until
    // dragged far left past the sibling midpoints.
    const centerX = pointerX - grabOffsetX + row.offsetWidth / 2;
    const centerY = pointerY - grabOffsetY + row.offsetHeight / 2;
    movePlaceholder(centerX, centerY);
  };

  const finish = () => {
    clearTimeout(holdTimer);
    holdTimer = null;
    if (dragging) {
      rowsEl.insertBefore(row, placeholder);
      placeholder.remove();
      placeholder = null;
      dragging = false;
      row.classList.remove('dragging');
      row.removeAttribute('aria-grabbed');
      row.removeAttribute('style');
      document.body.classList.remove('is-reordering');
    }
    if (pointerId !== null && handle.hasPointerCapture?.(pointerId)) handle.releasePointerCapture(pointerId);
    pointerId = null;
    document.removeEventListener('pointermove', move);
    document.removeEventListener('pointerup', finish);
    document.removeEventListener('pointercancel', finish);
  };

  handle.addEventListener('pointerdown', event => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    event.preventDefault();
    pointerId = event.pointerId;
    pointerX = event.clientX;
    pointerY = event.clientY;
    handle.setPointerCapture?.(event.pointerId);
    document.addEventListener('pointermove', move, {passive: false});
    document.addEventListener('pointerup', finish);
    document.addEventListener('pointercancel', finish);
    holdTimer = setTimeout(startDragging, event.pointerType === 'mouse' ? 100 : 180);
  });
  handle.addEventListener('keydown', event => {
    if (!event.altKey || !['ArrowUp', 'ArrowDown'].includes(event.key)) return;
    event.preventDefault();
    if (event.key === 'ArrowUp' && row.previousElementSibling) rowsEl.insertBefore(row, row.previousElementSibling);
    if (event.key === 'ArrowDown' && row.nextElementSibling) rowsEl.insertBefore(row.nextElementSibling, row);
    handle.focus();
  });
}

function escapeHtml(value) {
  return value.replace(/[&<>'"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]));
}

// Cap the altitude rows at 12 total (8 standard + up to 4 added Fix rows):
// a real procedure needs at most a few extra step-down fixes, and an
// unbounded list only stretches the page and the results table.
const MAX_ALTITUDE_ROWS = 12;
function updateRowCount() {
  $('rowCount').textContent = rowsEl.children.length;
  const addButton = $('addRow');
  const atCap = rowsEl.children.length >= MAX_ALTITUDE_ROWS;
  addButton.disabled = atCap;
  addButton.title = atCap ? 'Maximum 12 altitude rows' : '';
}
// A failed calculation also clears the previous results: leaving the last
// successful numbers under an error banner invites reading stale values as
// current (e.g. wind typed in m/s instead of knots, GS goes negative).
function showValidation(message) {
  $('validation').textContent = message; $('validation').hidden = false;
  lastResults = null; $('emptyState').hidden = false; $('results').hidden = true;
}
function clearValidation() { $('validation').hidden = true; }
// Wind input is angle + speed; the headwind component is derived, not typed.
// angle = angle between wind direction and runway heading (0–180°):
// 0° = wind straight on the nose, 90° = pure crosswind, 180° = straight tailwind.
// headwind = wind speed × cos(angle). The sign comes from cos, so no HW/TW
// toggle is needed (iOS numeric keyboards have no minus key, which is why the
// old design used a toggle button for the sign).
function headwindFromWind(speed, angleDeg) { return speed * Math.cos(angleDeg * Math.PI / 180); }

// Shared aero model, used by the Cold and Hot pages alike (it used to be
// copy-pasted in both calculate functions): station pressure from QNH and
// elevation via the ISA pressure formula, density ratio from station pressure
// and actual OAT, TAS = IAS / sqrt(sigma), GS = TAS − headwind component
// (tailwind is negative headwind). Compressibility and instrument/position
// error are ignored, so TAS is a planning estimate, not a flight-manual value.
function aeroConditions({ ias, qnh, elevation, tempC, headwind }) {
  const elevM = elevation * 0.3048;
  const pressureRatio = (qnh / 1013.25) * Math.pow(1 - 0.0065 * elevM / 288.15, 5.25588);
  const sigma = pressureRatio * (288.15 / (tempC + 273.15));
  const tas = ias / Math.sqrt(sigma);
  return { pressureRatio, sigma, tas, groundspeed: tas - headwind };
}
function windPhraseFor(headwind) {
  return headwind >= 0 ? `headwind ${Math.round(headwind)} kt` : `tailwind ${Math.round(-headwind)} kt`;
}
// Wind angle/speed range checks, shared by both pages (the pages only differ
// in how they show the message). Returns the message, or null when valid.
// windSpeed/headwind are canonical knots; speedLimitKt/message follow the
// displayed wind unit (51 m/s is 99.1 kt, so the m/s limit is not 100).
// Limits follow normal operations: approach IAS stays under 250 kt and
// surface wind under 100 kt, so anything above is a typo.
const WIND_ANGLE_ERROR = 'Enter a wind angle between 0° and 180°.';
function windRangeError(windAngle, windSpeed, headwind, speedLimitKt = 100, speedMessage = 'Enter a wind speed between 0 and 100 knots.') {
  if (!Number.isFinite(windAngle) || windAngle < 0 || windAngle > 180) return WIND_ANGLE_ERROR;
  if (!Number.isFinite(windSpeed) || windSpeed < 0 || windSpeed > speedLimitKt) return speedMessage;
  if (!Number.isFinite(headwind) || headwind < -speedLimitKt || headwind > speedLimitKt) return 'The calculated headwind component is out of range — check wind angle and speed.';
  return null;
}
// Live field validation: an out-of-range value is flagged the moment it is
// typed (red ring on the box + the error banner), not only after Calculate.
// Only checks that cannot false-alarm mid-typing run on input: typing a
// valid value never passes through an invalid prefix for these fields
// (angle 1/18/180, wind speed 2/20/100, elevation 1/15/150/1500/15000 are
// all in range). Fields where a valid entry does pass through invalid
// prefixes (QNH 1/10/101/1013, glide angle 0/0.5, an altitude still below
// airport elevation while typing) are checked on blur instead. An empty
// box is never a live error — required-ness is Calculate's job, and the
// wind boxes restore their 0 default on blur. Returns true when usable.
function markFieldLive(inputId, validationId, message) {
  const el = $(inputId);
  const invalid = Boolean(message);
  el.closest('.input-shell, .altitude-wrap')?.classList.toggle('is-invalid', invalid);
  if (invalid) el.setAttribute('aria-invalid', 'true'); else el.removeAttribute('aria-invalid');
  const banner = $(validationId);
  if (invalid) { banner.textContent = message; banner.hidden = false; }
  else if (!banner.hidden && banner.textContent === message) banner.hidden = true;
  return !invalid;
}
function clearFieldMark(inputId) {
  const el = $(inputId);
  el.closest('.input-shell, .altitude-wrap')?.classList.remove('is-invalid');
  el.removeAttribute('aria-invalid');
  delete el.dataset.liveError;
}
function tempLiveError(id) {
  if (['', '-', '.', '-.'].includes($(id).value.trim())) return null;
  const canonical = getCanonical(id);
  if (!Number.isFinite(canonical)) {
    return id === 'temperature'
      ? (units.temp === 'f' ? 'Airport temperature must be between 32°F and −58°F.' : 'Airport temperature must be between 0°C and −50°C.')
      : (units.temp === 'f' ? 'OAT must be between −58°F and 122°F for this page (tap +/− for a below-zero OAT).' : 'OAT must be between −50°C and 50°C for this page (tap +/− for a below-zero OAT).');
  }
  if (id === 'temperature') {
    return canonical > 0 || canonical < -50
      ? (units.temp === 'f' ? 'Airport temperature must be between 32°F and −58°F.' : 'Airport temperature must be between 0°C and −50°C.')
      : null;
  }
  return canonical < -50 || canonical > 50
    ? (units.temp === 'f' ? 'OAT must be between −58°F and 122°F for this page (tap +/− for a below-zero OAT).' : 'OAT must be between −50°C and 50°C for this page (tap +/− for a below-zero OAT).')
    : null;
}
// Elevation is magnitude + explicit +/− switch (default +, below-sea-level
// airports tap −), same pattern as the temperature fields.
function signedElevation(id) {
  const raw = $(id).value.trim();
  if (raw === '' || raw === '-') return NaN;
  const negative = id === 'hotElevation' ? hotElevNegative : id === 'thresholdElevation' ? thrElevNegative : coldElevNegative;
  return (negative ? -1 : 1) * Math.abs(Number(raw));
}
function elevationLiveError(id) {
  const raw = $(id).value.trim();
  if (raw === '' || raw === '-') return null;
  const value = signedElevation(id);
  if (!Number.isFinite(value) || value < -1500 || value > 15000) {
    return 'Enter a valid airport elevation between −1,500 and 15,000 ft MSL.';
  }
  // Aerodrome elevation is the highest point of the landing area, so a
  // threshold above it is a data-entry error.
  if (id === 'thresholdElevation' && $('elevation').value.trim() !== '') {
    const airport = signedElevation('elevation');
    if (Number.isFinite(airport) && value > airport) {
      return 'Threshold elevation cannot exceed airport elevation (the highest point of the landing area) — check both values.';
    }
  }
  return null;
}
function iasLiveError(id) {
  const raw = $(id).value.trim();
  if (raw === '') return null;
  const value = Number(raw);
  // Only the top end is live: 0 is left to blur/Calculate so clearing and
  // retyping never flashes an error.
  return !Number.isFinite(value) || value > 250 ? 'Enter an IAS between 1 and 250 knots.' : null;
}
function windAngleLiveError(id) {
  const raw = $(id).value.trim();
  if (raw === '') return null;
  const value = Number(raw);
  return !Number.isFinite(value) || value < 0 || value > 180 ? WIND_ANGLE_ERROR : null;
}
function windSpeedLiveError(id) {
  if (['', '-', '.', '-.'].includes($(id).value.trim())) return null;
  const canonical = getCanonical(id);
  if (!Number.isFinite(canonical)) {
    return units.wind === 'ms' ? 'Enter a wind speed between 0 and 51 m/s.' : 'Enter a wind speed between 0 and 100 knots.';
  }
  const limitKt = units.wind === 'ms' ? 51 / KT_TO_MS : 100;
  return canonical < 0 || canonical > limitKt
    ? (units.wind === 'ms' ? 'Enter a wind speed between 0 and 51 m/s.' : 'Enter a wind speed between 0 and 100 knots.')
    : null;
}
const LIVE_FIELDS = {
  temperature: { banner: 'validation', check: () => tempLiveError('temperature') },
  elevation: { banner: 'validation', check: () => elevationLiveError('elevation') },
  thresholdElevation: { banner: 'validation', check: () => elevationLiveError('thresholdElevation') },
  coldIas: { banner: 'validation', check: () => iasLiveError('coldIas') },
  coldWindAngle: { banner: 'validation', check: () => windAngleLiveError('coldWindAngle') },
  coldWindSpeed: { banner: 'validation', check: () => windSpeedLiveError('coldWindSpeed') },
  hotTemperature: { banner: 'hotValidation', check: () => tempLiveError('hotTemperature') },
  hotElevation: { banner: 'hotValidation', check: () => elevationLiveError('hotElevation') },
  hotIas: { banner: 'hotValidation', check: () => iasLiveError('hotIas') },
  hotWindAngle: { banner: 'hotValidation', check: () => windAngleLiveError('hotWindAngle') },
  hotWindSpeed: { banner: 'hotValidation', check: () => windSpeedLiveError('hotWindSpeed') }
};
function checkLiveField(inputId) {
  const def = LIVE_FIELDS[inputId];
  return checkBlurField(inputId, def.banner, def.check());
}
// Blur-only checks (valid entries pass through invalid prefixes, so these
// must not run mid-typing).
function qnhBlurError(id) {
  if (['', '-', '.', '-.'].includes($(id).value.trim())) return null;
  const canonical = getCanonical(id);
  if (!Number.isFinite(canonical)) {
    return units.qnh === 'inhg' ? 'Enter a QNH between 26.58 and 32.48 inHg.' : 'Enter a QNH between 900 and 1,100 hPa.';
  }
  return canonical < 900 || canonical > 1100
    ? (units.qnh === 'inhg' ? 'Enter a QNH between 26.58 and 32.48 inHg.' : 'Enter a QNH between 900 and 1,100 hPa.')
    : null;
}
function checkBlurField(inputId, validationId, message) {
  const shown = message || $(inputId).dataset.liveError || null;
  if (message) $(inputId).dataset.liveError = message; else delete $(inputId).dataset.liveError;
  if (!message && shown) {
    const banner = $(validationId);
    if (!banner.hidden && banner.textContent === shown) banner.hidden = true;
  }
  return markFieldLive(inputId, validationId, message);
}

/* ---- Unit switches: wind m/s↔kt, QNH hPa↔inHg, temperature °C↔°F ----
   One shared state per quantity: every field of that kind carries a small
   unit button, tapping any of them flips all of them together. Defaults are
   m/s, hPa, °C on every load; a switch applies to the current session only.
   The calculation itself never changes: each unit field keeps a canonical
   value (knots / hPa / °C, full precision) in dataset.canonical, and the
   box only shows that value converted and rounded for display. Typing
   updates the canonical value from what was typed; flipping the unit only
   re-renders the display, so toggling back and forth cannot drift, and the
   worked examples give identical results in either unit (10 kt shows as
   5 m/s but still calculates as 10 kt until the user actually edits it).
   Integer rule: every input is whole numbers except the glide slope angle
   (one decimal) and QNH in inHg (two decimals — whole inHg would be
   useless). A typed decimal is rounded half-away-from-zero on blur and
   again at calculate time, never mid-typing. */
const KT_TO_MS = 0.514444;
const INHG_TO_HPA = 33.8639;
const UNIT_TYPES = {
  wind: { options: ['ms', 'kt'], labels: { ms: 'm/s', kt: 'kt' }, fields: ['coldWindSpeed', 'hotWindSpeed'] },
  qnh: { options: ['hpa', 'inhg'], labels: { hpa: 'hPa', inhg: 'inHg' }, fields: ['coldQnh', 'hotQnh'] },
  temp: { options: ['c', 'f'], labels: { c: '°C', f: '°F' }, fields: ['temperature', 'hotTemperature'] }
};
const FIELD_UNIT_TYPE = {};
for (const [type, def] of Object.entries(UNIT_TYPES)) def.fields.forEach(id => { FIELD_UNIT_TYPE[id] = type; });
const units = {};
// Every load starts from the defaults: m/s, hPa, °C. Unit choices apply
// to the current session only and are not remembered.
for (const [type, def] of Object.entries(UNIT_TYPES)) units[type] = def.options[0];
function roundHalfAway(value, decimals = 0) {
  const factor = 10 ** decimals;
  return Math.sign(value) * Math.round(Math.abs(value) * factor) / factor;
}
function unitDecimals(type) { return type === 'qnh' && units.qnh === 'inhg' ? 2 : 0; }
function canonicalToDisplay(type, canonical) {
  if (type === 'wind') return units.wind === 'ms' ? canonical * KT_TO_MS : canonical;
  if (type === 'qnh') return units.qnh === 'inhg' ? canonical / INHG_TO_HPA : canonical;
  return units.temp === 'f' ? canonical * 9 / 5 + 32 : canonical;
}
function displayToCanonical(type, display) {
  if (type === 'wind') return units.wind === 'ms' ? display / KT_TO_MS : display;
  if (type === 'qnh') return units.qnh === 'inhg' ? display * INHG_TO_HPA : display;
  return units.temp === 'f' ? (display - 32) * 5 / 9 : display;
}
// The temperature boxes hold a magnitude; the +/− button carries the sign
// of the number as displayed (so −10°C shows as +14 in °F mode). Cold
// defaults to below zero, Hot to above. Everywhere else the display value
// is signed as typed.
function parseDisplayValue(id) {
  const raw = $(id).value.trim();
  if (raw === '' || raw === '-') return NaN;
  const value = Number(raw);
  if (!Number.isFinite(value)) return NaN;
  if (id === 'hotTemperature') return (hotTempNegative ? -1 : 1) * Math.abs(value);
  if (id === 'temperature') return (coldTempNegative ? -1 : 1) * Math.abs(value);
  return value;
}
function getCanonical(id) {
  const stored = $(id).dataset.canonical;
  if (stored !== undefined && stored !== '') return Number(stored);
  const display = parseDisplayValue(id);
  return Number.isFinite(display) ? displayToCanonical(FIELD_UNIT_TYPE[id], display) : NaN;
}
function renderUnitField(id) {
  const el = $(id);
  const stored = el.dataset.canonical;
  if (stored === undefined || stored === '') { el.value = ''; return; }
  const display = canonicalToDisplay(FIELD_UNIT_TYPE[id], Number(stored));
  if (id === 'hotTemperature' || id === 'temperature') {
    if (id === 'hotTemperature') { hotTempNegative = display < 0; syncHotTempSign(); }
    else { coldTempNegative = display <= 0; syncColdTempSign(); }
    el.value = String(roundHalfAway(Math.abs(display)));
  } else if (FIELD_UNIT_TYPE[id] === 'qnh' && units.qnh === 'inhg') {
    // inHg always shows four digits: 29.90, never 29.9.
    el.value = roundHalfAway(display, 2).toFixed(2);
  } else {
    el.value = String(roundHalfAway(display, unitDecimals(FIELD_UNIT_TYPE[id])));
  }
}
function setCanonical(id, canonical) {
  const el = $(id);
  el.dataset.canonical = canonical === null || canonical === undefined || !Number.isFinite(canonical) ? '' : String(canonical);
  if (id === 'hotTemperature' && el.dataset.canonical === '') { hotTempNegative = false; syncHotTempSign(); }
  if (id === 'temperature' && el.dataset.canonical === '') { coldTempNegative = true; syncColdTempSign(); }
  renderUnitField(id);
}
// Altimeter settings are often given without the decimal point: in inHg
// mode an entry above 100 is read as hundredths (2992 -> 29.92).
function correctedDisplay(id, display) {
  return FIELD_UNIT_TYPE[id] === 'qnh' && units.qnh === 'inhg' && display > 100 ? display / 100 : display;
}
function syncCanonicalFromDisplay(id) {
  const display = parseDisplayValue(id);
  $(id).dataset.canonical = Number.isFinite(display) ? String(displayToCanonical(FIELD_UNIT_TYPE[id], correctedDisplay(id, display))) : '';
}
// Round a typed decimal to the field's precision. Only when rounding
// actually changes the value does the canonical value follow the rounded
// display — a display that was rendered from the canonical value (5 m/s
// for 10 kt) must not overwrite it with the rounded conversion.
function normalizeUnitField(id) {
  const el = $(id);
  const rawDisplay = parseDisplayValue(id);
  if (!Number.isFinite(rawDisplay)) return;
  const display = correctedDisplay(id, rawDisplay);
  const decimals = unitDecimals(FIELD_UNIT_TYPE[id]);
  const rounded = roundHalfAway(display, decimals);
  if (rounded !== display || display !== rawDisplay) {
    el.dataset.canonical = String(displayToCanonical(FIELD_UNIT_TYPE[id], rounded));
    renderUnitField(id);
  } else if (el.value.trim() !== (FIELD_UNIT_TYPE[id] === 'qnh' && units.qnh === 'inhg'
      ? rounded.toFixed(2)
      : String(id === 'hotTemperature' || id === 'temperature' ? Math.abs(rounded) : rounded))) {
    renderUnitField(id); // tidy formatting only ("10.0" -> "10", "29.9" -> "29.90"), canonical untouched
  }
}
const INTEGER_FIELDS = ['elevation', 'coldIas', 'coldWindAngle', 'hotElevation', 'hotIas', 'hotWindAngle'];
function normalizePlainField(el, decimals = 0) {
  const raw = el.value.trim();
  if (raw === '' || raw === '-') return;
  const value = Number(raw);
  if (!Number.isFinite(value)) return;
  el.value = String(roundHalfAway(value, decimals));
}
// Wind angle/speed are required fields that default to calm: clearing one
// puts 0 back on blur instead of leaving it blank.
function restoreWindDefaults() {
  for (const id of ['coldWindAngle', 'hotWindAngle']) if ($(id).value.trim() === '') $(id).value = '0';
  for (const id of ['coldWindSpeed', 'hotWindSpeed']) if ($(id).value.trim() === '') setCanonical(id, 0);
}
function normalizeAllInputs() {
  restoreWindDefaults();
  for (const id of Object.keys(FIELD_UNIT_TYPE)) normalizeUnitField(id);
  for (const id of INTEGER_FIELDS) normalizePlainField($(id));
  normalizePlainField($('hotAngle'), 1);
  rowsEl.querySelectorAll('.altitude-input').forEach(el => normalizePlainField(el));
}
function applyUnitType(type, skipRenderId = null) {
  const def = UNIT_TYPES[type];
  const other = def.options.find(option => option !== units[type]);
  document.querySelectorAll(`.unit-toggle[data-unit="${type}"]`).forEach(button => {
    button.querySelectorAll('.unit-opt').forEach(opt => opt.classList.toggle('is-active', opt.dataset.opt === units[type]));
    button.setAttribute('aria-label', `${type === 'wind' ? 'Wind speed' : type === 'qnh' ? 'QNH' : 'Temperature'} unit ${def.labels[units[type]]} — switch to ${def.labels[other]}`);
  });
  for (const id of def.fields) {
    const el = $(id);
    if (type === 'wind') { el.min = '0'; el.max = units.wind === 'ms' ? '51' : '100'; el.step = '1'; }
    if (type === 'qnh') {
      if (units.qnh === 'inhg') { el.min = '26.58'; el.max = '32.48'; el.step = '0.01'; }
      else { el.min = '900'; el.max = '1100'; el.step = '1'; }
    }
    if (type === 'temp' && id === 'temperature') {
      el.min = '0'; el.max = units.temp === 'f' ? '58' : '50'; el.step = '1';
    }
    if (type === 'temp' && id === 'hotTemperature') { el.min = '0'; el.max = units.temp === 'f' ? '122' : '50'; el.step = '1'; }
    if (id !== skipRenderId) renderUnitField(id);
  }
  if (type === 'temp') {
    $('tempHint').textContent = 'Below zero by default; tap +/− to change the sign';
  }
}
function toggleUnit(type) {
  const def = UNIT_TYPES[type];
  units[type] = def.options.find(option => option !== units[type]);
  applyUnitType(type);
}
// QNH unit follows the first digit typed: 9xx/10xx/11xx can only be hPa,
// 2x/3x (29.92 or 2992) can only be inHg. The toggle switches visibly and
// the other page follows; the field being typed in is not re-rendered, so
// the entry is never disturbed mid-typing.
function autoDetectQnhUnit(id) {
  const first = $(id).value.trim().charAt(0);
  const target = first === '9' || first === '1' ? 'hpa' : first === '2' || first === '3' ? 'inhg' : null;
  if (!target || target === units.qnh) return;
  units.qnh = target;
  applyUnitType('qnh', id);
}
function initUnitSystem() {
  for (const id of Object.keys(FIELD_UNIT_TYPE)) {
    const el = $(id);
    // Initial HTML values are canonical (QNH 1013 hPa); a value iOS
    // restored from a previous session is in the displayed unit. A QNH
    // above 100 can only be hPa, so that one case is read as canonical.
    const display = parseDisplayValue(id);
    if (Number.isFinite(display)) {
      const canonical = FIELD_UNIT_TYPE[id] === 'qnh' && units.qnh === 'inhg' && display > 100
        ? display
        : displayToCanonical(FIELD_UNIT_TYPE[id], display);
      el.dataset.canonical = String(canonical);
    } else {
      el.dataset.canonical = '';
    }
    el.addEventListener('input', () => {
      if (FIELD_UNIT_TYPE[id] === 'qnh') autoDetectQnhUnit(id);
      syncCanonicalFromDisplay(id);
    });
  }
  for (const type of Object.keys(UNIT_TYPES)) applyUnitType(type);
  document.querySelectorAll('.unit-toggle').forEach(button => {
    button.addEventListener('click', () => {
      toggleUnit(button.dataset.unit);
      for (const id of Object.keys(LIVE_FIELDS)) checkLiveField(id);
    });
  });
  // Integer rounding on blur (focusout bubbles, so altitude rows added
  // later are covered too); calculate() re-runs it for un-blurred edits.
  document.addEventListener('focusout', event => {
    const el = event.target;
    if (!(el instanceof HTMLInputElement)) return;
    if (['coldWindAngle', 'hotWindAngle', 'coldWindSpeed', 'hotWindSpeed'].includes(el.id)) restoreWindDefaults();
    if (FIELD_UNIT_TYPE[el.id]) normalizeUnitField(el.id);
    else if (INTEGER_FIELDS.includes(el.id) || el.classList.contains('altitude-input')) normalizePlainField(el);
    else if (el.id === 'hotAngle') normalizePlainField(el, 1);
    // Rounding on blur can move a value back into range (180.4 -> 180),
    // and clearing restores 0 — re-check so the red ring follows the value.
    if (LIVE_FIELDS[el.id]) checkLiveField(el.id);
    // Blur-only checks: QNH and the Hot glide angle pass through invalid
    // prefixes while typing, IAS 0 is only judged once entry is finished.
    if (el.id === 'coldQnh') checkBlurField('coldQnh', 'validation', qnhBlurError('coldQnh'));
    if (el.id === 'hotQnh') checkBlurField('hotQnh', 'hotValidation', qnhBlurError('hotQnh'));
    if (el.id === 'hotAngle') {
      const raw = el.value.trim();
      const value = Number(raw);
      checkBlurField('hotAngle', 'hotValidation',
        raw !== '' && (!Number.isFinite(value) || value < 0.5 || value > 6)
          ? 'Enter a glide slope angle between 0.5° and 6°.' : null);
    }
    if (el.id === 'coldIas' || el.id === 'hotIas') {
      const raw = el.value.trim();
      const value = Number(raw);
      if (raw !== '' && (!Number.isFinite(value) || value <= 0 || value > 250)) {
        checkBlurField(el.id, LIVE_FIELDS[el.id].banner, 'Enter an IAS between 1 and 250 knots.');
      }
    }
    if (el.classList.contains('altitude-input')) checkAltitudeRow(el);
  });
  for (const id of Object.keys(LIVE_FIELDS)) {
    $(id).addEventListener('input', () => checkLiveField(id));
  }
  // iOS may restore field values after this script ran; pick up any unit
  // field that gained a value while its canonical slot is still empty.
  window.addEventListener('pageshow', event => {
    if (event.persisted) return;
    for (const id of Object.keys(FIELD_UNIT_TYPE)) {
      if ($(id).dataset.canonical === '' && $(id).value.trim() !== '') {
        syncCanonicalFromDisplay(id);
        renderUnitField(id);
      }
    }
  });
}

function bracket(value, points) {
  if (value <= points[0]) return [points[0], points[1]];
  if (value >= points[points.length - 1]) return [points[points.length - 2], points[points.length - 1]];
  for (let i = 0; i < points.length - 1; i++) if (value >= points[i] && value <= points[i + 1]) return [points[i], points[i + 1]];
}

function lerp(x, x0, x1, y0, y1) { return y0 + ((x - x0) / (x1 - x0)) * (y1 - y0); }

function correctionAt(temp, height) {
  if (height <= 0) return 0;
  const [t0, t1] = bracket(temp, TEMPS);
  const effectiveHeight = Math.max(0, height);
  if (effectiveHeight < 200) {
    const at200t0 = TABLE[t0][0];
    const at200t1 = TABLE[t1][0];
    return lerp(temp, t0, t1, at200t0, at200t1) * effectiveHeight / 200;
  }
  const [h0, h1] = bracket(effectiveHeight, HEIGHTS);
  const i0 = HEIGHTS.indexOf(h0), i1 = HEIGHTS.indexOf(h1);
  const atH0 = lerp(temp, t0, t1, TABLE[t0][i0], TABLE[t1][i0]);
  const atH1 = lerp(temp, t0, t1, TABLE[t0][i1], TABLE[t1][i1]);
  return lerp(effectiveHeight, h0, h1, atH0, atH1);
}

function formatFt(value) { return `${Math.round(value).toLocaleString()} ft`; }
function formatCorrectedAltitude(row, isMap = false) {
  const increment = isMap || /\b(?:MAP|MDA|DDA|DA)\b/i.test(row.label) || /missed approach point/i.test(row.label) ? 10 : 100;
  return `${(Math.ceil(row.corrected / increment) * increment).toLocaleString()} ft`;
}
function displayPointLabel(label) {
  return /missed approach altitude/i.test(label) ? 'GA ALT' : label;
}

function calculate() {
  clearValidation();
  normalizeAllInputs();
  const tempValue = $('temperature').value.trim();
  const elevationValue = $('elevation').value.trim();
  const qnhValue = $('coldQnh').value.trim();
  const iasValue = $('coldIas').value.trim();
  const windAngleValue = $('coldWindAngle').value.trim();
  const windSpeedValue = $('coldWindSpeed').value.trim();
  const angleValue = $('coldAngle').value.trim();
  const temp = getCanonical('temperature');
  const elevation = signedElevation('elevation');
  const thresholdValue = $('thresholdElevation').value.trim();
  const threshold = thresholdValue === '' ? elevation : signedElevation('thresholdElevation');
  const qnh = getCanonical('coldQnh');
  const ias = Number(iasValue);
  const windAngle = windAngleValue === '' ? 0 : Number(windAngleValue);
  const windSpeed = windSpeedValue === '' ? 0 : getCanonical('coldWindSpeed');
  const headwind = headwindFromWind(windSpeed, windAngle);
  const angleDeg = Number(angleValue);
  const rows = [...rowsEl.querySelectorAll('.altitude-row')]
    .filter(row => row.querySelector('.altitude-input').value.trim() !== '')
    .map((row, i) => {
      const altitudeValue = row.querySelector('.altitude-input').value.trim();
      return {
        label: row.querySelector('.row-label').textContent.trim() || `Point ${i + 1}`,
        altitudeValue,
        altitude: Number(altitudeValue)
      };
    });
  // The FAF + DA/MDA pair is only needed for the final-segment profile/VSI
  // analysis. Correcting a single altitude (e.g. DA only, when radar
  // vectored at an airport with no cold-temperature restriction threshold)
  // must not require a FAF altitude — nor IAS/QNH/wind, which only feed
  // the profile/VSI. Temperature + elevation + the altitude are enough.
  const hasFaf = rows.some(r => /\bP?FAF\b/i.test(r.label));
  const hasDa = rows.some(r => /\bMAP\b|missed approach point|DA\/MDA|\bDA\b|\bMDA\b/i.test(r.label));
  const profileMode = hasFaf && hasDa && iasValue !== '' && qnhValue !== '';
  if (!tempValue) return showValidation('Enter the airport temperature.');
  if (!elevationValue) return showValidation('Enter the airport elevation.');
  if (profileMode && !qnhValue) return showValidation('Enter the QNH (needed for the FAF–DA/MDA profile and VSI).');
  if (profileMode && !iasValue) return showValidation('Enter the indicated airspeed (needed for the FAF–DA/MDA profile and VSI).');
  if (!angleValue) return showValidation('Select the glide slope angle.');
  if (!Number.isFinite(temp) || temp > 0 || temp < -50) return showValidation(units.temp === 'f' ? 'Airport temperature must be between 32°F and −58°F.' : 'Airport temperature must be between 0°C and −50°C.');
  if (!Number.isFinite(elevation) || elevation < -1500 || elevation > 15000) return showValidation('Enter a valid airport elevation between −1,500 and 15,000 ft MSL.');
  if (profileMode && (!Number.isFinite(qnh) || qnh < 900 || qnh > 1100)) return showValidation(units.qnh === 'inhg' ? 'Enter a QNH between 26.58 and 32.48 inHg.' : 'Enter a QNH between 900 and 1,100 hPa.');
  if (profileMode && (!Number.isFinite(ias) || ias <= 0 || ias > 250)) return showValidation('Enter an IAS between 1 and 250 knots.');
  const windErr = units.wind === 'ms'
    ? windRangeError(windAngle, windSpeed, headwind, 51 / KT_TO_MS, 'Enter a wind speed between 0 and 51 m/s.')
    : windRangeError(windAngle, windSpeed, headwind);
  if (profileMode && windErr) { checkLiveField('coldWindAngle'); return showValidation(windErr); }
  if (!Number.isFinite(angleDeg) || angleDeg < 2.8 || angleDeg > 3.5) return showValidation('Select a glide slope angle between 2.8° and 3.5°.');
  if (!rows.length) return showValidation('Enter at least one altitude to correct — DA/MDA on its own is enough. Add FAF as well for the final-segment profile and VSI.');
  if (thresholdValue !== '' && (!Number.isFinite(threshold) || threshold < -1500 || threshold > 15000)) return showValidation('Enter a valid threshold elevation between −1,500 and 15,000 ft MSL, or leave it blank.');

  const isDaRow = r => /\bMAP\b|missed approach point|DA\/MDA|\bDA\b|\bMDA\b/i.test(r.label);
  const computed = rows.map(r => {
    const datum = isDaRow(r) ? threshold : elevation;
    const height = r.altitude - datum;
    let error = null;
    if (!Number.isFinite(r.altitude)) error = 'not a number';
    else if (r.altitude > 22000) error = 'above 22,000 ft';
    else if (isDaRow(r) && thresholdValue !== '' && threshold > elevation) error = 'threshold above airport elevation';
    else if (height < 200) error = `only ${Math.round(height)} ft above ${isDaRow(r) ? 'threshold' : 'airport'} (< 200)`;
    if (error) return {...r, datum, height, error, correction: null, corrected: null, trueUncorrected: null};
    const correction = correctionAt(temp, height);
    return {...r, datum, height, error, correction, corrected: r.altitude + correction, trueUncorrected: Math.max(0, height - correction)};
  });
  const faf = computed.find(r => /\bP?FAF\b/i.test(r.label));
  const map = computed.find(r => /\bMAP\b|missed approach point|DA\/MDA|\bDA\b|\bMDA\b/i.test(r.label));
  if (!profileMode || !faf || !map || faf.error || map.error) {
    // Corrections-only result: no FAF–DA/MDA pair, so no profile/chart.
    // The descent rate itself needs no procedure altitudes, though: with
    // IAS entered, show GS + standard VS + target VSI for the geometric
    // path. The table correction is proportional to height, so the layer
    // factor at the DA/MDA height equals the FAF–DA/MDA factor — the
    // target VSI matches profile mode exactly for the same conditions.
    let vsStrip = null;
    if (iasValue && computed.some(r => !r.error)) {
      if (!Number.isFinite(qnh) || qnh < 900 || qnh > 1100) return showValidation(units.qnh === 'inhg' ? 'Enter a QNH between 26.58 and 32.48 inHg.' : 'Enter a QNH between 900 and 1,100 hPa.');
      if (!Number.isFinite(ias) || ias <= 0 || ias > 250) return showValidation('Enter an IAS between 1 and 250 knots.');
      if (windErr) { checkLiveField('coldWindAngle'); return showValidation(windErr); }
      const { tas, groundspeed } = aeroConditions({ ias, qnh, elevation, tempC: temp, headwind });
      if (!Number.isFinite(groundspeed) || groundspeed <= 0) return showValidation('The calculated groundspeed is not positive — check IAS and headwind component.');
      const gradient = Math.tan(angleDeg * Math.PI / 180);
      const standardVs = groundspeed * FEET_PER_MINUTE_PER_KNOT * gradient;
      const validRows = computed.filter(r => !r.error);
      const refRow = (map && !map.error) ? map : validRows.reduce((lowest, r) => r.height < lowest.height ? r : lowest, validRows[0]);
      const refHeight = Math.max(refRow.height, 200);
      const layerScale = (refHeight - correctionAt(temp, refHeight)) / refHeight;
      vsStrip = { tas, groundspeed, standardVs, targetVs: standardVs / layerScale, windPhrase: windPhraseFor(headwind) };
    }
    lastResults = { temp, elevation, qnh, ias, headwind, windAngle, windSpeed, angleDeg, computed, profileMode: false, vsStrip };
    renderResults(lastResults);
    return;
  }
  const publishedDrop = faf.height - map.height;
  if (publishedDrop <= 0) return showValidation('The FAF altitude must be higher than the DA/MDA altitude.');
  const trueDrop = faf.trueUncorrected - map.trueUncorrected;
  if (trueDrop <= 0) return showValidation('The calculated cold true height at FAF must be higher than at DA/MDA.');
  // Groundspeed is derived, not entered — same shared model as the Hot page
  // (see aeroConditions): TAS from density ratio, GS = TAS − headwind.
  // Station pressure comes from the local QNH entered on this page.
  const { tas, groundspeed } = aeroConditions({ ias, qnh, elevation, tempC: temp, headwind });
  if (!Number.isFinite(groundspeed) || groundspeed <= 0) return showValidation('The calculated groundspeed is not positive — check IAS and headwind component.');
  const gradient = Math.tan(angleDeg * Math.PI / 180);
  const segmentDistanceFt = publishedDrop / gradient;
  const actualGradient = trueDrop / segmentDistanceFt;
  const standardAngle = angleDeg;
  const actualAngle = Math.atan(actualGradient) * 180 / Math.PI;
  const standardVs = groundspeed * FEET_PER_MINUTE_PER_KNOT * gradient;
  const actualVs = groundspeed * FEET_PER_MINUTE_PER_KNOT * actualGradient;
  const layerScale = trueDrop / publishedDrop;
  const indicatedVs = actualVs / layerScale;
  const samePathIndicatedVs = standardVs / layerScale;
  const windPhrase = windPhraseFor(headwind);
  lastResults = { temp, elevation, qnh, ias, tas, headwind, windAngle, windSpeed, windPhrase, angleDeg, gradient, groundspeed, computed, faf, map, publishedDrop, trueDrop, segmentDistanceFt, actualGradient, standardAngle, actualAngle, standardVs, actualVs, layerScale, indicatedVs, samePathIndicatedVs, profileMode: true };
  renderResults(lastResults);
}

function renderResultRows(computed) {
  const ordered = resultSort === 'altitude' ? [...computed].sort((a, b) => a.altitude - b.altitude) : computed;
  return ordered.map(r => r.error
    ? `<tr class="row-error"><td>${escapeHtml(displayPointLabel(r.label))}</td><td>${formatFt(r.altitude)}</td><td colspan="3">⚠ ${escapeHtml(r.error)} — check altitude/datum</td></tr>`
    : `<tr><td>${escapeHtml(displayPointLabel(r.label))}</td><td>${formatFt(r.altitude)}</td><td>+${Math.round(r.correction)} ft</td><td>${formatFt(r.corrected)}</td><td><strong>${formatCorrectedAltitude(r)}</strong></td></tr>`).join('');
}
function renderResults(data) {
  $('emptyState').hidden = true;
  $('results').hidden = false;
  const profile = data.profileMode !== false;
  $('vsiExplainer').hidden = !profile;
  $('summaryGrid').hidden = !profile;
  $('chartCard').hidden = !profile;
  $('vsStrip').hidden = profile || !data.vsStrip;
  if (!profile) {
    if (data.vsStrip) {
      $('stripGs').textContent = `${Math.round(data.vsStrip.groundspeed)} kt`;
      $('stripGsNote').textContent = `IAS ${Math.round(data.ias)} kt · TAS ${Math.round(data.vsStrip.tas)} kt · ${data.vsStrip.windPhrase}`;
      $('stripStandardVs').textContent = `${Math.round(data.vsStrip.standardVs)} fpm`;
      $('stripStandardNote').textContent = `${data.angleDeg.toFixed(1)}° nominal path`;
      $('stripTargetVs').textContent = `${Math.round(data.vsStrip.targetVs)} fpm`;
      $('stripTargetNote').textContent = `VSI to hold the true ${data.angleDeg.toFixed(1)}° path in cold air`;
    }
    $('resultsBody').innerHTML = renderResultRows(data.computed);
    const extrapolatedOnly = data.computed.some(r => r.height > 5000);
    $('methodNote').innerHTML = `<strong>Calculation note:</strong> Altitude corrections${data.vsStrip ? ' plus descent rate' : ' only'} — no FAF + DA/MDA pair was entered, so the final-segment profile and chart are skipped (correcting DA/MDA on its own, e.g. when radar vectored, needs only temperature, elevation and the DA/MDA altitude).${data.vsStrip ? ` Target VSI is the pressure-derived indication for holding the true ${data.angleDeg.toFixed(1)}° geometric path at GS ${Math.round(data.vsStrip.groundspeed)} kt, using the table layer factor at the DA/MDA height — the same value profile mode gives for these conditions.` : ' Enter IAS as well to see the descent rate for these conditions.'} Values are interpolated from the FAA/ICAO table and shown to the nearest foot.${extrapolatedOnly ? ' One or more points exceed 5,000 ft AAE; those values use a linear extension of the final table interval, which the FAA permits as an optional extrapolation method.' : ''} Operational guidance always takes precedence.`;
    $('chartNarrative').textContent = '';
    return;
  }
  $('actualGradient').textContent = `${data.actualAngle.toFixed(2)}°`;
  $('shallowerBy').textContent = `${data.actualAngle.toFixed(2)}° · ${(data.standardAngle - data.actualAngle).toFixed(2)}° shallower`;
  $('standardVs').textContent = `${Math.round(data.standardVs)} fpm`;
  $('standardVsNote').textContent = `${data.angleDeg.toFixed(1)}° at ${Math.round(data.groundspeed)} kt GS (IAS ${Math.round(data.ias)} kt, ${data.windPhrase})`;
  $('actualVs').textContent = `${Math.round(data.actualVs)} fpm`;
  $('actualVsNote').textContent = `true geometric · ${Math.round(data.standardVs - data.actualVs)} fpm lower`;
  $('indicatedVs').textContent = `${Math.round(data.indicatedVs)} fpm`;
  $('indicatedVsNote').textContent = `pressure-derived · ${((1 / data.layerScale - 1) * 100).toFixed(1)}% sensitivity`;
  $('samePathIndicatedVs').textContent = `${Math.round(data.samePathIndicatedVs)} fpm indicated`;
  $('resultsBody').innerHTML = renderResultRows(data.computed);
  const extrapolated = data.computed.some(r => r.height > 5000);
  $('methodNote').innerHTML = `<strong>Calculation note:</strong> Blank rows are excluded; DA/MDA correction uses the threshold elevation as datum when entered, other points use airport elevation; a point less than 200 ft above its datum is flagged in its row and the rest still calculate. Exact is the unrounded corrected altitude; Result rounds up (DA/MDA to 10 ft, others to 100 ft). Values are interpolated from the FAA/ICAO table and shown to the nearest foot. ${extrapolated ? 'One or more points exceed 5,000 ft AAE; those values use a linear extension of the final table interval, which the FAA permits as an optional extrapolation method. ' : ''}Groundspeed is derived, not entered: TAS ${Math.round(data.tas)} kt is IAS ${Math.round(data.ias)} kt corrected for density ratio at the airport (station pressure from QNH ${Math.round(data.qnh)} hPa and elevation, and OAT ${Math.round(data.temp)}°C), then GS ${Math.round(data.groundspeed)} kt = TAS − ${data.windPhrase}. The headwind component is calculated from the entered wind (${Math.round(data.windSpeed)} kt at ${Math.round(data.windAngle)}° to the runway: headwind = speed × cos(angle)). The nominal profile uses the selected ${data.angleDeg.toFixed(1)}° glide slope angle (${(data.gradient * 100).toFixed(2)}% gradient). The VSI estimate uses a table-derived average FAF–DA/MDA layer factor of ${data.layerScale.toFixed(4)}. Exact aircraft indication can differ because of the real temperature/virtual-temperature profile, static-system and ADC calibration, instrument lag, and local pressure structure. Operational guidance always takes precedence.`;
  $('chartNarrative').textContent = `From FAF to DA/MDA at ${Math.round(data.temp)} degrees Celsius, the cold true descent gradient is ${(data.actualGradient*100).toFixed(2)} percent or ${data.actualAngle.toFixed(2)} degrees. At IAS ${Math.round(data.ias)} knots, TAS ${Math.round(data.tas)} knots, ${data.windPhrase} (groundspeed ${Math.round(data.groundspeed)} knots) on a ${data.angleDeg.toFixed(1)} degree glide slope, standard vertical speed is ${Math.round(data.standardVs)} feet per minute, cold geometric vertical speed is ${Math.round(data.actualVs)} feet per minute, and the pressure-derived cockpit VSI indication is ${Math.round(data.indicatedVs)} feet per minute.`;
  requestAnimationFrame(() => drawChart(data));
}

function drawChart(data) {
  const canvas = $('profileChart');
  // Chart colors follow the active palette's CSS variables.
  const css = getComputedStyle(document.documentElement);
  const cssVar = name => css.getPropertyValue(name).trim();
  const rgbaOf = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`; };
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.max(1, Math.round(rect.width * dpr));
  canvas.height = Math.max(1, Math.round(rect.height * dpr));
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);
  const w = rect.width, h = rect.height;
  const pad = {l: 50, r: 18, t: 18, b: 34};
  const pw = w-pad.l-pad.r, ph = h-pad.t-pad.b;
  const maxHeight = Math.max(500, data.publishedDrop);
  const maxNm = data.segmentDistanceFt / 6076.12;
  ctx.font = '9px system-ui';
  ctx.lineWidth = 1;
  ctx.strokeStyle = cssVar('--line');
  ctx.fillStyle = cssVar('--muted');
  for (let i=0;i<=4;i++) {
    const y = pad.t + ph*i/4;
    ctx.beginPath(); ctx.moveTo(pad.l,y); ctx.lineTo(w-pad.r,y); ctx.stroke();
    const val = Math.round(maxHeight*(1-i/4));
    ctx.textAlign='right'; ctx.fillText(`${val.toLocaleString()}′`, pad.l-7, y+3);
  }
  for (let i=0;i<=4;i++) {
    const x = pad.l + pw*i/4;
    ctx.beginPath(); ctx.moveTo(x,pad.t); ctx.lineTo(x,h-pad.b); ctx.stroke();
    ctx.textAlign='center'; ctx.fillText(`${(maxNm*(1-i/4)).toFixed(1)} NM`, x, h-12);
  }
  const xAt = nm => pad.l + pw*(1-nm/maxNm);
  const yAt = ft => pad.t + ph*(1-ft/maxHeight);
  const gradient = ctx.createLinearGradient(0,pad.t,0,h-pad.b);
  gradient.addColorStop(0, rgbaOf(cssVar('--accent-2'), .16));
  gradient.addColorStop(1, rgbaOf(cssVar('--accent-2'), 0));
  ctx.beginPath();
  for (let i=0;i<=70;i++) {
    const nm=maxNm*(1-i/70), progress=nm/maxNm, cold=data.trueDrop*progress;
    const x=xAt(nm), y=yAt(cold); if(i===0) ctx.moveTo(x,y); else ctx.lineTo(x,y);
  }
  ctx.lineTo(xAt(0),yAt(0)); ctx.closePath(); ctx.fillStyle=gradient; ctx.fill();
  function path(color, cold=false, dash=[]) {
    ctx.beginPath();
    for(let i=0;i<=70;i++){
      const nm=maxNm*(1-i/70), progress=nm/maxNm, ft=cold?data.trueDrop*progress:data.publishedDrop*progress;
      const x=xAt(nm), y=yAt(ft); if(i===0)ctx.moveTo(x,y); else ctx.lineTo(x,y);
    }
    ctx.strokeStyle=color; ctx.lineWidth=2.2; ctx.setLineDash(dash); ctx.stroke(); ctx.setLineDash([]);
  }
  const standardColor = cssVar('--accent');
  const coldColor = cssVar('--accent-2');
  path(standardColor,false,[]); path(coldColor,true,[6,4]);
  ctx.fillStyle=standardColor; ctx.textAlign='right'; ctx.fillText(`${(data.gradient*100).toFixed(1)}% / ${data.standardAngle.toFixed(2)}° standard`,w-pad.r-8,pad.t+13);
  ctx.fillStyle=coldColor; ctx.textAlign='left'; ctx.fillText(`${(data.actualGradient*100).toFixed(2)}% / ${data.actualAngle.toFixed(2)}° cold`,pad.l+8,h-pad.b-8);
}

/* ---- Hot temperature VSI mode (local preview, no altitude correction) ---- */
function setMode(mode) {
  const isHot = mode === 'hot';
  $('coldWorkspace').hidden = isHot;
  $('hotWorkspace').hidden = !isHot;
  $('modeCold').classList.toggle('is-active', !isHot);
  $('modeHot').classList.toggle('is-active', isHot);
  $('modeCold').setAttribute('aria-selected', String(!isHot));
  $('modeHot').setAttribute('aria-selected', String(isHot));
  if (isHot) {
    $('heroTitle').innerHTML = 'See what hot air<br><em>does to your VSI.</em>';
    $('heroCopy').textContent = 'No altitude correction in hot air — just the difference between a true 3° path and an uncompensated FMC baro path, in indicated feet per minute.';
  } else {
    $('heroTitle').innerHTML = 'See the altitude<br><em>cold air takes away.</em>';
    $('heroCopy').textContent = 'Calculate indicated altitude corrections and visualize how an uncompensated 3° barometric descent becomes shallower in below-zero conditions.';
  }
}
function showHotValidation(message) {
  $('hotValidation').textContent = message; $('hotValidation').hidden = false;
  $('hotEmptyState').hidden = false; $('hotResults').hidden = true;
}
function clearHotValidation() { $('hotValidation').hidden = true; }
// Sign toggles: iOS numeric keyboards have no minus key, so the sign lives on a
// button, not in the typed number. Hot OAT takes a magnitude (0 and up) and the
// button supplies the sign. The headwind sign used to work the same way, but the
// wind is now entered as angle + speed and the sign comes from cos(angle), so
// there is no headwind toggle any more.
let hotTempNegative = false;
function syncHotTempSign() { const b = $('hotTempSign'); b.textContent = hotTempNegative ? '−' : '+'; b.setAttribute('aria-pressed', String(hotTempNegative)); }
$('hotTempSign').addEventListener('click', () => { hotTempNegative = !hotTempNegative; syncHotTempSign(); syncCanonicalFromDisplay('hotTemperature'); checkLiveField('hotTemperature'); });
// Cold temperature sign: below zero by default, no auto-negate — the
// pilot sets the sign explicitly with the +/− button.
let coldTempNegative = true;
function syncColdTempSign() { const b = $('coldTempSign'); b.textContent = coldTempNegative ? '−' : '+'; b.setAttribute('aria-pressed', String(coldTempNegative)); }
$('coldTempSign').addEventListener('click', () => { coldTempNegative = !coldTempNegative; syncColdTempSign(); syncCanonicalFromDisplay('temperature'); checkLiveField('temperature'); });
// Elevation sign: positive by default (below-sea-level airports tap −).
let coldElevNegative = false;
let thrElevNegative = false;
let resultSort = 'input';
function syncColdElevSign() { const b = $('coldElevSign'); b.textContent = coldElevNegative ? '−' : '+'; b.setAttribute('aria-pressed', String(coldElevNegative)); }
$('coldElevSign').addEventListener('click', () => { coldElevNegative = !coldElevNegative; syncColdElevSign(); checkLiveField('elevation'); });
let hotElevNegative = false;
function syncHotElevSign() { const b = $('hotElevSign'); b.textContent = hotElevNegative ? '−' : '+'; b.setAttribute('aria-pressed', String(hotElevNegative)); }
$('hotElevSign').addEventListener('click', () => { hotElevNegative = !hotElevNegative; syncHotElevSign(); checkLiveField('hotElevation'); });
function calculateHot() {
  clearHotValidation();
  normalizeAllInputs();
  const oatValue = $('hotTemperature').value.trim();
  const elevValue = $('hotElevation').value.trim();
  const qnhValue = $('hotQnh').value.trim();
  const iasValue = $('hotIas').value.trim();
  const windAngleValue = $('hotWindAngle').value.trim();
  const windSpeedValue = $('hotWindSpeed').value.trim();
  const angleValue = $('hotAngle').value.trim();
  const oat = getCanonical('hotTemperature');
  const elevation = signedElevation('hotElevation');
  const qnh = getCanonical('hotQnh');
  const ias = Number(iasValue);
  const windAngle = windAngleValue === '' ? 0 : Number(windAngleValue);
  const windSpeed = windSpeedValue === '' ? 0 : getCanonical('hotWindSpeed');
  const headwind = headwindFromWind(windSpeed, windAngle);
  const angleDeg = Number(angleValue);
  if (!oatValue) return showHotValidation('Enter the outside air temperature.');
  if (!elevValue) return showHotValidation('Enter the airport elevation.');
  if (!qnhValue) return showHotValidation('Enter the QNH.');
  if (!iasValue) return showHotValidation('Enter the indicated airspeed.');
  if (!angleValue) return showHotValidation('Enter the glide slope angle.');
  if (!Number.isFinite(oat) || oat < -50 || oat > 50) return showHotValidation(units.temp === 'f' ? 'OAT must be between −58°F and 122°F for this page (tap +/− for a below-zero OAT).' : 'OAT must be between −50°C and 50°C for this page (tap +/− for a below-zero OAT).');
  if (!Number.isFinite(elevation) || elevation < -1500 || elevation > 15000) return showHotValidation('Enter a valid airport elevation between −1,500 and 15,000 ft MSL.');
  if (!Number.isFinite(qnh) || qnh < 900 || qnh > 1100) return showHotValidation(units.qnh === 'inhg' ? 'Enter a QNH between 26.58 and 32.48 inHg.' : 'Enter a QNH between 900 and 1,100 hPa.');
  if (!Number.isFinite(ias) || ias <= 0 || ias > 250) return showHotValidation('Enter an IAS between 1 and 250 knots.');
  const windErr = units.wind === 'ms'
    ? windRangeError(windAngle, windSpeed, headwind, 51 / KT_TO_MS, 'Enter a wind speed between 0 and 51 m/s.')
    : windRangeError(windAngle, windSpeed, headwind);
  if (windErr) { checkLiveField('hotWindAngle'); return showHotValidation(windErr); }
  if (!Number.isFinite(angleDeg) || angleDeg < 0.5 || angleDeg > 6) return showHotValidation('Enter a glide slope angle between 0.5° and 6°.');
  // Groundspeed, calculated (not entered): IAS -> TAS -> GS, shared model
  // (see aeroConditions). Station pressure p from QNH and elevation using the
  // ISA pressure formula scaled by QNH; T = OAT in kelvin.
  const { pressureRatio, sigma, tas, groundspeed } = aeroConditions({ ias, qnh, elevation, tempC: oat, headwind });
  if (!Number.isFinite(groundspeed) || groundspeed <= 0) return showHotValidation('The calculated groundspeed is not positive — check IAS and headwind component.');
  // Pressure-rate VSI model: indicated rate = true rate x (ISA absolute temp / actual absolute temp).
  // ISA temperature falls with altitude at the standard lapse rate, 1.98°C per 1,000 ft, so the
  // ISA temperature that matters is the one at the airport, not sea level: ISA = 15 - 1.98 x elev/1000.
  // OAT is the airport temperature. For a low-altitude final segment, if actual and ISA temperatures
  // lapse at roughly the same rate, this airport-surface ratio is close to the layer ratio above the airport.
  const isaAtAirport = 15 - 1.98 * elevation / 1000;
  const ratio = (oat + 273.15) / (isaAtAirport + 273.15); // true feet per indicated foot
  const gradient = Math.tan(angleDeg * Math.PI / 180);
  const nominalVs = groundspeed * FEET_PER_MINUTE_PER_KNOT * gradient;
  const geoIndicatedVs = nominalVs / ratio; // flying a true geometrical glide path
  const fmcIndicatedVs = nominalVs; // FMC baro path is at the entered angle in indicated altitude, by definition
  const fmcTrueVs = nominalVs * ratio; // what that baro path really does in hot air
  const fmcAngle = Math.atan(gradient * ratio) * 180 / Math.PI;
  const geoPct = (1 / ratio - 1) * 100;
  const windPhrase = windPhraseFor(headwind);
  $('hotEmptyState').hidden = true;
  $('hotResults').hidden = false;
  $('hotGroundspeedOut').textContent = `${Math.round(groundspeed)} kt`;
  $('hotGroundspeedNote').textContent = `TAS ${Math.round(tas)} kt ${headwind >= 0 ? '− headwind' : '+ tailwind'} ${Math.round(Math.abs(headwind))} kt`;
  $('hotGeoIndicated').textContent = `${Math.round(geoIndicatedVs)} fpm`;
  $('hotGeoIndicatedNote').textContent = `true rate ${Math.round(nominalVs)} fpm · reads ${Math.abs(geoPct).toFixed(1)}% ${geoPct < 0 ? 'lower' : 'higher'} than true rate`;
  $('hotFmcIndicated').textContent = `${Math.round(fmcIndicatedVs)} fpm`;
  $('hotFmcIndicatedNote').textContent = `same as nominal ${angleDeg.toFixed(1)}° rate at ${Math.round(groundspeed)} kt GS`;
  $('hotGradientLabel').textContent = `${angleDeg.toFixed(1)}° GLIDE SLOPE · ${(gradient * 100).toFixed(2)}% GRADIENT`;
  $('hotGeoIndicatedCell').textContent = `${Math.round(geoIndicatedVs)} fpm`;
  $('hotGeoTrueCell').textContent = `${Math.round(nominalVs)} fpm`;
  $('hotGeoAngleCell').textContent = `${angleDeg.toFixed(1)}°`;
  $('hotFmcIndicatedCell').textContent = `${Math.round(fmcIndicatedVs)} fpm`;
  $('hotFmcTrueCell').textContent = `${Math.round(fmcTrueVs)} fpm`;
  $('hotFmcAngleCell').textContent = `${fmcAngle.toFixed(2)}°`;
  const diff = Math.round(fmcIndicatedVs - geoIndicatedVs);
  $('hotDifference').textContent = `${Math.abs(diff)} fpm apart`;
  $('hotDifferenceNote').textContent = diff >= 0
    ? `At ${Math.round(oat)}°C, ${Math.round(elevation).toLocaleString()} ft elevation, IAS ${Math.round(ias)} kt and ${windPhrase} (GS ${Math.round(groundspeed)} kt), the FMC baro path shows ${Math.round(fmcIndicatedVs)} fpm indicated, ${Math.abs(diff)} fpm higher than the ${Math.round(geoIndicatedVs)} fpm you would see flying a true geometrical ${angleDeg.toFixed(1)}° path. Following the FMC path, your true descent is ${Math.round(fmcTrueVs)} fpm at a true angle of ${fmcAngle.toFixed(2)}°, steeper than ${angleDeg.toFixed(1)}°.`
    : `At ${Math.round(oat)}°C, ${Math.round(elevation).toLocaleString()} ft elevation, IAS ${Math.round(ias)} kt and ${windPhrase} (GS ${Math.round(groundspeed)} kt), the FMC baro path shows ${Math.round(fmcIndicatedVs)} fpm indicated, ${Math.abs(diff)} fpm lower than the ${Math.round(geoIndicatedVs)} fpm you would see flying a true geometrical ${angleDeg.toFixed(1)}° path.`;
  $('hotMethodNote').innerHTML = `<strong>Calculation note:</strong> ISA temperature at ${Math.round(elevation).toLocaleString()} ft is ${isaAtAirport.toFixed(1)}°C, so the temperature ratio is ${(ratio).toFixed(4)} at ${Math.round(oat)}°C vs that ISA temperature. TAS ${Math.round(tas)} kt is IAS ${Math.round(ias)} kt corrected for density ratio ${sigma.toFixed(4)} at the airport (station pressure ratio ${pressureRatio.toFixed(4)} from QNH ${Math.round(qnh)} hPa and elevation); groundspeed is TAS minus headwind component. The headwind component is calculated from the entered wind (${Math.round(windSpeed)} kt at ${Math.round(windAngle)}° to the runway: headwind = speed × cos(angle)). Geometrical path: indicated = nominal / ratio. FMC path without baro-VNAV: indicated = nominal, because the FMC path is at the entered angle in barometric altitude; its true rate is nominal × ratio. This is an estimate: TAS ignores compressibility and instrument/position error, and the VSI indication depends on the real temperature profile through the layer, static-system and ADC calibration, and instrument lag. No altitude correction is applied on this page — in hot air true altitude is higher than indicated, so obstacle clearance is not reduced by temperature. Operational guidance, chart notes, and ATC instructions always take precedence.`;
}
$('modeCold').addEventListener('click', () => setMode('cold'));
$('modeHot').addEventListener('click', () => setMode('hot'));
$('calculateHot').addEventListener('click', calculateHot);
// Example/reset values are canonical (35°C, 1013 hPa, 10 kt); setCanonical
// renders them in whichever unit is currently displayed.
$('loadHotExample').addEventListener('click', () => { setCanonical('hotTemperature', 35); hotElevNegative = false; syncHotElevSign(); $('hotElevation').value = 5000; setCanonical('hotQnh', 1013); $('hotIas').value = 140; $('hotWindAngle').value = 0; setCanonical('hotWindSpeed', 10); $('hotAngle').value = 3; ['hotTemperature','hotElevation','hotIas','hotWindAngle','hotWindSpeed','hotQnh','hotAngle'].forEach(clearFieldMark); clearHotValidation(); });
$('clearHot').addEventListener('click', () => {
  setCanonical('hotTemperature', null); hotElevNegative = false; syncHotElevSign(); $('hotElevation').value = ''; setCanonical('hotQnh', 1013);
  $('hotIas').value = ''; $('hotWindAngle').value = 0; setCanonical('hotWindSpeed', 0); $('hotAngle').value = 3;
  ['hotTemperature','hotElevation','hotIas','hotWindAngle','hotWindSpeed','hotQnh','hotAngle'].forEach(clearFieldMark); clearHotValidation(); $('hotEmptyState').hidden = false; $('hotResults').hidden = true;
});
$('printHotResults').addEventListener('click', () => window.print());

initUnitSystem();
rebuildRows(initialRows);
// Color palettes: 15 night + 15 day (incl. Chrome/Facebook/X/Instagram/YouTube schemes). The variable values live in styles.css
// (html[data-theme][data-palette] blocks); this table only drives the picker
// (names + preview dots: background / accent / accent-2). Each mode remembers
// its own palette, so day/night switching keeps both choices.
const PALETTES = {"night": [{"id": "ember", "name": "Ember", "cn": "余烬", "dots": ["#16100b", "#ff8a2a", "#ffb03a"]}, {"id": "midnight", "name": "Midnight", "cn": "午夜", "dots": ["#0a1120", "#5ea8ff", "#7ee0d2"]}, {"id": "forest", "name": "Forest", "cn": "松林", "dots": ["#0c1710", "#4ade80", "#fbbf24"]}, {"id": "plum", "name": "Plum", "cn": "梅子", "dots": ["#180d1c", "#e879c6", "#a78bfa"]}, {"id": "ocean", "name": "Ocean", "cn": "深海", "dots": ["#06181d", "#22d3ee", "#fb7185"]}, {"id": "crimson", "name": "Crimson", "cn": "绯红", "dots": ["#1a0b0e", "#fb4d6d", "#ffb03a"]}, {"id": "indigo", "name": "Indigo", "cn": "靛蓝", "dots": ["#10101f", "#818cf8", "#f472b6"]}, {"id": "olive", "name": "Olive", "cn": "橄榄", "dots": ["#14160c", "#a3c14a", "#e0c068"]}, {"id": "slate", "name": "Slate", "cn": "石板", "dots": ["#111417", "#cbd5e1", "#f59e0b"]}, {"id": "mono", "name": "Mono", "cn": "黑白", "dots": ["#0a0a0a", "#f5f5f5", "#a3a3a3"]}, {"id": "chrome", "name": "Chrome", "cn": "谷歌", "dots": ["#202124", "#8ab4f8", "#fbbc04"]}, {"id": "facebook", "name": "Facebook", "cn": "脸书", "dots": ["#18191a", "#2d88ff", "#45bd62"]}, {"id": "x", "name": "X", "cn": "推特", "dots": ["#000000", "#1d9bf0", "#f91880"]}, {"id": "instagram", "name": "Instagram", "cn": "照片墙", "dots": ["#140a1c", "#e1306c", "#f77737"]}, {"id": "youtube", "name": "YouTube", "cn": "油管", "dots": ["#0f0f0f", "#ff4e45", "#3ea6ff"]}], "day": [{"id": "paper", "name": "Paper", "cn": "暖纸", "dots": ["#f3ead9", "#b34e09", "#a33e1f"]}, {"id": "sky", "name": "Sky", "cn": "晴空", "dots": ["#e8f1f8", "#0369a1", "#0e7490"]}, {"id": "mint", "name": "Mint", "cn": "薄荷", "dots": ["#e6f4ec", "#047857", "#b45309"]}, {"id": "rose", "name": "Rose", "cn": "玫瑰", "dots": ["#f9e8ec", "#be123c", "#9333ea"]}, {"id": "sand", "name": "Sand", "cn": "沙丘", "dots": ["#f0e6d2", "#854d0e", "#3f6212"]}, {"id": "lavender", "name": "Lavender", "cn": "薰衣草", "dots": ["#ece8f7", "#6d28d9", "#be185d"]}, {"id": "peach", "name": "Peach", "cn": "蜜桃", "dots": ["#fdeee2", "#c2410c", "#be185d"]}, {"id": "sage", "name": "Sage", "cn": "鼠尾草", "dots": ["#e9efe4", "#3f6212", "#92400e"]}, {"id": "glacier", "name": "Glacier", "cn": "冰川", "dots": ["#e6f2f2", "#0f766e", "#1d4ed8"]}, {"id": "butter", "name": "Butter", "cn": "奶油", "dots": ["#fdf6d8", "#a16207", "#c2410c"]}, {"id": "chrome", "name": "Chrome", "cn": "谷歌", "dots": ["#f8f9fa", "#1a73e8", "#188038"]}, {"id": "facebook", "name": "Facebook", "cn": "脸书", "dots": ["#f0f2f5", "#1464d2", "#2e8b1e"]}, {"id": "x", "name": "X", "cn": "推特", "dots": ["#ffffff", "#1479b8", "#e0245e"]}, {"id": "instagram", "name": "Instagram", "cn": "照片墙", "dots": ["#fafafa", "#b0266e", "#833ab4"]}, {"id": "youtube", "name": "YouTube", "cn": "油管", "dots": ["#ffffff", "#d90000", "#065fd4"]}]};
const paletteDefaults = { night: 'ember', day: 'paper' };
const paletteChoice = { night: null, day: null }; // session memory if localStorage is unavailable
function currentMode() { return document.documentElement.dataset.theme === 'day' ? 'day' : 'night'; }
function savedPalette(mode) {
  if (paletteChoice[mode]) return paletteChoice[mode];
  try { return localStorage.getItem('cold-altitude-palette-' + mode) || paletteDefaults[mode]; }
  catch { return paletteDefaults[mode]; }
}
function syncThemeColor() {
  const navy = getComputedStyle(document.documentElement).getPropertyValue('--navy').trim();
  if (navy) $('themeColor').content = navy;
}
function renderPaletteGrid() {
  const mode = currentMode();
  const current = document.documentElement.dataset.palette || paletteDefaults[mode];
  $('palettePanelTitle').textContent = mode === 'day' ? 'Day palettes' : 'Night palettes';
  $('paletteGrid').innerHTML = PALETTES[mode].map(p => `
    <button type="button" class="palette-item${p.id === current ? ' is-active' : ''}" data-palette-id="${p.id}" role="menuitemradio" aria-checked="${p.id === current}">
      <span class="palette-dots">${p.dots.map(c => `<i style="background:${c}"></i>`).join('')}</span>
      <span class="palette-name">${p.name} <small>${p.cn}</small></span>
    </button>`).join('');
}
function applyPalette(id) {
  const mode = currentMode();
  paletteChoice[mode] = id;
  document.documentElement.dataset.palette = id;
  try { localStorage.setItem('cold-altitude-palette-' + mode, id); } catch {}
  syncThemeColor();
  renderPaletteGrid();
  if (lastResults) requestAnimationFrame(() => drawChart(lastResults));
}
const palettePanel = $('palettePanel');
function setPalettePanelOpen(open) {
  palettePanel.hidden = !open;
  $('paletteToggle').setAttribute('aria-expanded', String(open));
  if (open) renderPaletteGrid();
}
$('paletteToggle').addEventListener('click', event => {
  event.stopPropagation();
  setPalettePanelOpen(palettePanel.hidden);
});
palettePanel.addEventListener('click', event => {
  const item = event.target.closest('[data-palette-id]');
  if (!item) return;
  applyPalette(item.dataset.paletteId);
  setPalettePanelOpen(false);
});
document.addEventListener('click', event => {
  if (!palettePanel.hidden && !palettePanel.contains(event.target)) setPalettePanelOpen(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !palettePanel.hidden) setPalettePanelOpen(false);
});
$('themeToggle').addEventListener('click', () => {
  const nextTheme = document.documentElement.dataset.theme === 'night' ? 'day' : 'night';
  document.documentElement.dataset.theme = nextTheme;
  document.documentElement.dataset.palette = savedPalette(nextTheme);
  try { localStorage.setItem('cold-altitude-theme', nextTheme); } catch {}
  syncThemeControl();
  if (lastResults) requestAnimationFrame(() => drawChart(lastResults));
});
// One phone layout, two ways in: a real narrow viewport, or the desktop
// "Phone view" simulator. The shared phone rules in styles.css hang off
// html.phone-layout (through :where(), so specificity stays at one class and
// the later override blocks keep working by source order), instead of the
// same declarations being copied once under @media (max-width: 640px) and
// once under html[data-preview="phone"].
function syncPhoneLayout() {
  const narrow = window.matchMedia('(max-width: 640px)').matches;
  document.documentElement.classList.toggle('phone-layout', narrow || document.documentElement.dataset.preview === 'phone');
}
window.matchMedia('(max-width: 640px)').addEventListener('change', syncPhoneLayout);
const deviceToggle = $('deviceToggle');
deviceToggle.addEventListener('click', () => {
  const phonePreview = document.documentElement.dataset.preview !== 'phone';
  document.documentElement.dataset.preview = phonePreview ? 'phone' : 'normal';
  try { localStorage.setItem('cold-altitude-preview', document.documentElement.dataset.preview); } catch {}
  syncDeviceControl();
  syncPhoneLayout();
  if (lastResults) requestAnimationFrame(() => drawChart(lastResults));
});
function syncDeviceControl() {
  const phonePreview = document.documentElement.dataset.preview === 'phone';
  deviceToggle.textContent = phonePreview ? 'Tablet view' : 'Phone view';
  deviceToggle.setAttribute('aria-label', phonePreview ? 'Switch to tablet preview' : 'Switch to iPhone preview');
  deviceToggle.setAttribute('aria-pressed', String(phonePreview));
}
try { document.documentElement.dataset.preview = localStorage.getItem('cold-altitude-preview') || 'normal'; } catch { document.documentElement.dataset.preview = 'normal'; }
syncDeviceControl();
syncPhoneLayout();
function syncThemeControl() {
  const isNight = document.documentElement.dataset.theme === 'night';
  const button = $('themeToggle');
  button.querySelector('.theme-icon').textContent = isNight ? '☀' : '☾';
  button.querySelector('.theme-label').textContent = isNight ? 'Day' : 'Night';
  button.setAttribute('aria-label', `Switch to ${isNight ? 'day' : 'night'} theme`);
  button.setAttribute('aria-pressed', String(isNight));
  syncThemeColor();
}
syncThemeControl();
// Added rows get an automatic name (labels are fixed text, not editable):
// the first unused "Fix N".
$('addRow').addEventListener('click', () => {
  if (rowsEl.children.length >= MAX_ALTITUDE_ROWS) return;
  const used = new Set([...rowsEl.querySelectorAll('.row-label')].map(el => el.textContent.trim()));
  let n = 1;
  while (used.has(`Fix ${n}`)) n++;
  addAltitudeRow(`Fix ${n}`, '', false, true);
});
$('calculate').addEventListener('click', calculate);
// Preview: live results — any input change recalculates (debounced);
// incomplete input just leaves the last good result / empty state.
let liveTimer = 0;
function scheduleLive() {
  clearTimeout(liveTimer);
  liveTimer = setTimeout(() => {
    const ready = $('temperature').value.trim() !== '' && $('elevation').value.trim() !== '' &&
      [...rowsEl.querySelectorAll('.altitude-input')].some(el => el.value.trim() !== '');
    if (ready) calculate();
  }, 250);
}
document.querySelector('#coldWorkspace .input-panel').addEventListener('input', scheduleLive);
document.querySelector('#coldWorkspace .input-panel').addEventListener('change', scheduleLive);
document.querySelector('#hotWorkspace .input-panel').addEventListener('input', () => { clearTimeout(liveTimer); liveTimer = setTimeout(calculateHot, 250); });
function syncThrElevSign() { const b = $('thrElevSign'); b.textContent = thrElevNegative ? '−' : '+'; b.setAttribute('aria-pressed', String(thrElevNegative)); }
$('thrElevSign').addEventListener('click', () => { thrElevNegative = !thrElevNegative; syncThrElevSign(); checkLiveField('thresholdElevation'); scheduleLive(); });
$('sortInput').addEventListener('click', () => { resultSort = 'input'; $('sortInput').classList.add('is-active'); $('sortAltitude').classList.remove('is-active'); if (lastResults) $('resultsBody').innerHTML = renderResultRows(lastResults.computed); });
$('sortAltitude').addEventListener('click', () => { resultSort = 'altitude'; $('sortAltitude').classList.add('is-active'); $('sortInput').classList.remove('is-active'); if (lastResults) $('resultsBody').innerHTML = renderResultRows(lastResults.computed); });
// Tapping a filled field selects its whole value, so typing replaces it
// instead of appending — no need to delete the old number first. The rAF
// deferral is for iOS Safari, which drops a select() issued synchronously
// inside the focus event. Tapping again while already focused does not
// refire focus, so placing the cursor mid-value still works.
document.addEventListener('focusin', event => {
  const el = event.target;
  if (el instanceof HTMLInputElement && (el.type === 'number' || el.type === 'text') && el.value) {
    requestAnimationFrame(() => { try { el.select(); } catch {} });
  }
});
$('loadExample').addEventListener('click', () => {
  setCanonical('temperature', -20); coldElevNegative = false; syncColdElevSign(); $('elevation').value = 6388; thrElevNegative = false; syncThrElevSign(); $('thresholdElevation').value = 6329; setCanonical('coldQnh', 1013); $('coldIas').value = 135; $('coldWindAngle').value = 0; setCanonical('coldWindSpeed', 10); $('coldAngle').value = '3.0'; rebuildRows(exampleRows); ['temperature','elevation','thresholdElevation','coldIas','coldWindAngle','coldWindSpeed','coldQnh'].forEach(clearFieldMark); clearValidation(); scheduleLive();
});
$('clearCold').addEventListener('click', () => {
  setCanonical('temperature', null); coldElevNegative = false; syncColdElevSign(); $('elevation').value = ''; thrElevNegative = false; syncThrElevSign(); $('thresholdElevation').value = ''; setCanonical('coldQnh', 1013); $('coldIas').value = ''; $('coldWindAngle').value = 0; setCanonical('coldWindSpeed', 0); $('coldAngle').value = '3.0';
  rebuildRows(initialRows);
  ['temperature','elevation','coldIas','coldWindAngle','coldWindSpeed','coldQnh'].forEach(clearFieldMark); clearValidation(); lastResults = null; $('emptyState').hidden = false; $('results').hidden = true;
});
$('printResults').addEventListener('click', () => window.print());
// Resize redraw is throttled through requestAnimationFrame: dragging a split
// screen or rotating the phone fires dozens of resize events a second, and
// drawChart reads layout (getBoundingClientRect) then writes canvas size, so
// redrawing on every event forces repeated synchronous reflows. Only the
// latest frame redraws.
let resizeRaf = 0;
window.addEventListener('resize', () => {
  if (!lastResults || lastResults.profileMode === false) return;
  cancelAnimationFrame(resizeRaf);
  resizeRaf = requestAnimationFrame(() => drawChart(lastResults));
});

async function setupOffline() {
  const status = $('offlineStatus');
  if (!('serviceWorker' in navigator)) { status.querySelector('span').textContent='Offline unsupported'; return; }
  try {
    await navigator.serviceWorker.register('./sw.js');
    await navigator.serviceWorker.ready;
    status.classList.add('ready');
    status.querySelector('span').textContent = navigator.onLine ? 'Offline ready' : 'Running offline';
    if (!navigator.onLine) status.classList.add('offline');
  } catch { status.querySelector('span').textContent='Offline setup failed'; }
}
window.addEventListener('online', () => { $('offlineStatus').classList.remove('offline'); $('offlineStatus').querySelector('span').textContent='Offline ready'; });
window.addEventListener('offline', () => { $('offlineStatus').classList.add('offline'); $('offlineStatus').querySelector('span').textContent='Running offline'; });
setupOffline();

/* ---- Update button: the pill right of the Day/Night toggle ---- */
/* Why the old version stuck: the service worker serves the cached page first, so a plain */
/* reload can keep showing the old cached copy. This button explicitly asks the browser */
/* for a new service worker and only reloads when one has taken over. It never clears the */
/* offline cache when you are offline or already up to date, so it cannot break offline use. */
/* The 2.5s/4s blind reload timers are gone (v1.3.1): they could fire while the old worker */
/* still controlled the page and the old cache was not yet deleted, so the reload served the */
/* old page. Now the reload happens only on controllerchange (the new worker really took */
/* over); the long timeouts below only verify that takeover and otherwise report a stall */
/* instead of reloading a stale page. */
let updateReloading = false;
async function checkForUpdate() {
  const status = $('offlineStatus');
  const label = status.querySelector('span');
  const original = label.textContent;
  if (!('serviceWorker' in navigator)) { window.location.reload(); return; }
  if (!navigator.onLine) {
    label.textContent = 'Offline — update needs internet';
    setTimeout(() => { label.textContent = 'Running offline'; }, 2500);
    return;
  }
  label.textContent = 'Checking for update…';
  status.disabled = true;
  const restoreUpToDate = () => {
    label.textContent = 'Up to date';
    status.disabled = false;
    setTimeout(() => { label.textContent = navigator.onLine ? 'Offline ready' : 'Running offline'; }, 2500);
  };
  const failUpdate = (message) => {
    label.textContent = message;
    status.disabled = false;
    setTimeout(() => { label.textContent = navigator.onLine ? 'Offline ready' : 'Running offline'; }, 3000);
  };
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    if (!reg) { window.location.reload(); return; }
    const oldController = navigator.serviceWorker.controller;
    // Listen first, so we catch the new worker taking over even if it activates immediately.
    const onControllerChange = () => {
      if (updateReloading) return;
      updateReloading = true;
      window.location.reload();
    };
    navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);
    // Safety net: if takeover has not happened after a generous wait, check whether the
    // controller actually changed. Reload only then; otherwise report the stall and let
    // the user tap Update again instead of showing the old version as if it were new.
    const armTakeoverWatch = (ms, stalledMessage) => setTimeout(() => {
      if (updateReloading) return;
      if (navigator.serviceWorker.controller && navigator.serviceWorker.controller !== oldController) {
        updateReloading = true;
        window.location.reload();
      } else {
        navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
        failUpdate(stalledMessage);
      }
    }, ms);
    // iOS Safari can serve sw.js from its HTTP cache during reg.update(), making
    // the update check see an unchanged worker forever. Fetch it no-store first
    // to bust that cache, and remember the server's version for the stall check.
    let serverVersion = null;
    try {
      const swText = await (await fetch('./sw.js', { cache: 'no-store' })).text();
      const match = swText.match(/app\.js\?v=([0-9.]+)/);
      if (match) serverVersion = match[1];
    } catch { /* offline or blocked: reg.update() below still runs */ }
    await reg.update();
    if (reg.waiting) {
      label.textContent = 'Updating…';
      reg.waiting.postMessage({ type: 'SKIP_WAITING' });
      armTakeoverWatch(15000, 'Update stalled — tap again');
      return;
    }
    if (reg.installing) {
      label.textContent = 'Updating…';
      const worker = reg.installing;
      worker.addEventListener('statechange', () => {
        if (worker.state === 'redundant') {
          navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
          failUpdate('Update failed — try again');
        }
        // 'activated' is handled by controllerchange; no reload here.
      });
      armTakeoverWatch(30000, 'Update is taking long — tap again');
      return;
    }
    // No new worker. If the server actually has a newer version, the update check
    // was fooled by a cached sw.js (seen on iOS Safari): reset the worker and
    // caches, then reload into the fresh version. Only on this explicit tap.
    const pageVersion = (([...document.querySelectorAll('span')].find(el => el.textContent.startsWith('Version '))?.textContent || '').match(/[0-9]+\.[0-9]+\.[0-9]+/) || [])[0] || '';
    if (serverVersion && pageVersion && serverVersion !== pageVersion) {
      label.textContent = 'Updating…';
      try {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map(r => r.unregister()));
        const keys = await caches.keys();
        await Promise.all(keys.map(k => caches.delete(k)));
      } catch { /* reload anyway */ }
      window.location.reload();
      return;
    }
    // Genuinely up to date: do not clear caches and do not reload — that would
    // only lose the current inputs.
    navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
    restoreUpToDate();
  } catch {
    label.textContent = 'Update check failed';
    status.disabled = false;
    setTimeout(() => { label.textContent = original; }, 3000);
  }
}
$('offlineStatus').addEventListener('click', checkForUpdate);
