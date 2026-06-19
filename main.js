// ForeCast Hub weather website interactive logic
import initSpotlightCards from './SpotlightCard.js';
import initBorderGlows from './BorderGlow.js';

// App State
let state = {
  lat: 37.7749, // Default: San Francisco
  lon: -122.4194,
  cityName: 'San Francisco',
  countryName: 'CA',
  tempUnit: localStorage.getItem('tempUnit') || 'C', // 'C' or 'F'
  windUnit: localStorage.getItem('windUnit') || 'mph', // 'mph', 'kmh', 'ms'
  favorites: JSON.parse(localStorage.getItem('favorites')) || [],
  lastWeatherData: null
};

// Leaflet Map instance
let map = null;
let mapMarker = null;
let radarLayer = null;

// DOM Elements
const searchInput = document.getElementById('city-search');
const suggestionsDropdown = document.getElementById('search-suggestions');
const clearSearchBtn = document.getElementById('clear-search');
const myLocationBtn = document.getElementById('my-location-btn');
const favoritesToggleBtn = document.getElementById('favorites-toggle-btn');
const closeFavoritesBtn = document.getElementById('close-favorites-btn');
const favoritesDrawer = document.getElementById('favorites-drawer');
const savedCitiesList = document.getElementById('saved-cities-list');
const favoritesEmptyState = document.getElementById('favorites-empty-state');
const settingsToggleBtn = document.getElementById('settings-toggle-btn');
const closeSettingsBtn = document.getElementById('close-settings-btn');
const settingsModal = document.getElementById('settings-modal');
const saveLocationBtn = document.getElementById('save-location-btn');

// Setting elements
const unitCBtn = document.getElementById('unit-c');
const unitFBtn = document.getElementById('unit-f');
const windMphBtn = document.getElementById('wind-mph');
const windKmhBtn = document.getElementById('wind-kmh');
const windMsBtn = document.getElementById('wind-ms');

// Display elements
const displayCity = document.getElementById('display-city');
const displayDate = document.getElementById('display-date');
const displayTemp = document.getElementById('display-temp');
const displayIcon = document.getElementById('display-icon');
const displayCondition = document.getElementById('display-condition');
const displayExtremes = document.getElementById('display-extremes');
const heroDecorIcon = document.getElementById('hero-decor-icon');
const mapLocationLabel = document.getElementById('map-location-label');

// Metric elements
const metricUv = document.getElementById('metric-uv');
const metricUvLevel = document.getElementById('metric-uv-level');
const metricWind = document.getElementById('metric-wind');
const metricWindDir = document.getElementById('metric-wind-dir');
const metricHumidity = document.getElementById('metric-humidity');
const metricDewpoint = document.getElementById('metric-dewpoint');
const metricVisibility = document.getElementById('metric-visibility');
const metricFeelslike = document.getElementById('metric-feelslike');
const metricFeelslikeDesc = document.getElementById('metric-feelslike-desc');
const metricPressure = document.getElementById('metric-pressure');

// Forecast list containers
const hourlyListContainer = document.getElementById('hourly-forecast-list');
const dailyListContainer = document.getElementById('daily-forecast-list');

// Mobile Nav
const navForecast = document.getElementById('nav-forecast');
const navRadar = document.getElementById('nav-radar');
const navSaved = document.getElementById('nav-saved');
const navSettings = document.getElementById('nav-settings');

// WMO Weather Interpretation Codes to Material Icons and Text Mapper
function getWeatherDetails(code, isDay) {
  let icon = 'wb_sunny';
  let text = 'Clear Sky';
  let theme = 'weather-clear';

  if (code === 0) {
    icon = isDay ? 'wb_sunny' : 'bedtime';
    text = 'Clear Sky';
    theme = 'weather-clear';
  } else if (code >= 1 && code <= 3) {
    icon = isDay ? 'partly_cloudy_day' : 'nights_stay';
    text = code === 1 ? 'Mainly Clear' : (code === 2 ? 'Partly Cloudy' : 'Overcast');
    theme = 'weather-clouds';
  } else if (code === 45 || code === 48) {
    icon = 'foggy';
    text = 'Foggy';
    theme = 'weather-clouds';
  } else if (code >= 51 && code <= 57) {
    icon = 'rainy';
    text = 'Drizzle';
    theme = 'weather-rain';
  } else if (code >= 61 && code <= 67) {
    icon = 'rainy';
    text = 'Rain';
    theme = 'weather-rain';
  } else if (code >= 71 && code <= 77) {
    icon = 'weather_snowy';
    text = 'Snow';
    theme = 'weather-snow';
  } else if (code >= 80 && code <= 82) {
    icon = 'rainy';
    text = 'Rain Showers';
    theme = 'weather-rain';
  } else if (code === 85 || code === 86) {
    icon = 'weather_snowy';
    text = 'Snow Showers';
    theme = 'weather-snow';
  } else if (code >= 95 && code <= 99) {
    icon = 'thunderstorm';
    text = 'Thunderstorm';
    theme = 'weather-storm';
  }

  return { icon, text, theme };
}

// Convert Wind direction degrees to compass
function getWindDirection(deg) {
  const directions = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
  const index = Math.round(((deg % 360) / 22.5)) % 16;
  return directions[index];
}

// Calculate dew point approximation using Magnus-Tetens formula
function getDewPoint(tempC, humidity) {
  const a = 17.27;
  const b = 237.7;
  const alpha = ((a * tempC) / (b + tempC)) + Math.log(humidity / 100.0);
  const dp = (b * alpha) / (a - alpha);
  return dp;
}

// Format Unix Timestamp to local formatted date
function formatDate(timezoneOffsetSeconds = 0) {
  const date = new Date(new Date().getTime() + (timezoneOffsetSeconds * 1000));
  const options = { weekday: 'long', day: 'numeric', month: 'short' };
  // Using standard system locales
  return date.toLocaleDateString('en-US', options);
}

// Initialize Leaflet Map
function initMap() {
  if (map) return;
  
  // Set up the Leaflet map centered at default coordinates
  map = L.map('radar-map', {
    zoomControl: false,
    attributionControl: false
  }).setView([state.lat, state.lon], 10);

  // Use OpenStreetMap tile layer which is highly reliable. The style.css filter turns it dark.
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19
  }).addTo(map);

  // Add custom styled marker
  const customIcon = L.divIcon({
    className: 'custom-map-marker',
    html: `<div style="width: 12px; height: 12px; background: var(--primary-glow); border: 2px solid #fff; border-radius: 50%; box-shadow: 0 0 10px var(--primary-glow);"></div>`,
    iconSize: [12, 12]
  });

  mapMarker = L.marker([state.lat, state.lon], { icon: customIcon }).addTo(map);
  
  // Fetch real-time live radar tiles from RainViewer API
  updateRadarLayer();
}

// Fetch RainViewer radar overlay
async function updateRadarLayer() {
  if (!map) return;
  
  try {
    const response = await fetch('https://api.rainviewer.com/public/weather-maps.json');
    if (response.ok) {
      const data = await response.json();
      if (data.radar && data.radar.past && data.radar.past.length > 0) {
        // Retrieve the latest radar snapshot timestamp path
        const latestRadarPath = data.radar.past[data.radar.past.length - 1].path;
        
        if (radarLayer) {
          map.removeLayer(radarLayer);
        }
        
        // Add RainViewer TileLayer with semi-opacity overlay
        radarLayer = L.tileLayer(`https://tilecache.rainviewer.com${latestRadarPath}/256/{z}/{x}/{y}/2/1_1.png`, {
          opacity: 0.5,
          zIndex: 100
        });
        
        radarLayer.addTo(map);
      }
    }
  } catch (error) {
    console.error('Error loading RainViewer radar tiles:', error);
  }
}

// Update Map Position
function updateMapPosition(lat, lon, label) {
  if (!map) return;
  map.setView([lat, lon], 10);
  if (mapMarker) {
    mapMarker.setLatLng([lat, lon]);
  }
  mapLocationLabel.textContent = `${label} Radar`;
  
  // Force Leaflet to recalculate container bounds and trigger tile loads
  setTimeout(() => {
    map.invalidateSize();
  }, 250);
}

// Fetch Weather Data
async function loadWeatherData(lat, lon, cityName, countryName = '') {
  state.lat = lat;
  state.lon = lon;
  state.cityName = cityName;
  if (countryName) state.countryName = countryName;

  localStorage.setItem('lastLocation', JSON.stringify({
    lat,
    lon,
    cityName,
    countryName: state.countryName
  }));

  // Validate coordinates
  if (lat === null || lat === undefined || isNaN(lat) || lon === null || lon === undefined || isNaN(lon)) {
    console.error('Invalid coordinates:', lat, lon);
    alert('Invalid location coordinates received.');
    return;
  }

  const tempUnitParam = state.tempUnit === 'C' ? 'celsius' : 'fahrenheit';
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,weather_code,pressure_msl,wind_speed_10m,wind_direction_10m,uv_index,visibility&hourly=temperature_2m,weather_code,is_day&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&temperature_unit=${tempUnitParam}&wind_speed_unit=mph&timezone=auto`;

  try {
    const response = await fetch(url);
    if (!response.ok) {
      let errorMsg = 'Weather API request failed';
      try {
        const errData = await response.json();
        if (errData && errData.reason) {
          errorMsg = errData.reason;
        } else if (errData && errData.error && errData.message) {
          errorMsg = errData.message;
        }
      } catch (e) {}
      throw new Error(errorMsg);
    }
    
    const data = await response.json();
    state.lastWeatherData = data;
    
    renderWeather(data);
    updateMapPosition(lat, lon, cityName);
    updateBookmarkButtonState();
  } catch (error) {
    console.error('Error fetching weather data:', error);
    alert(`Failed to load weather data: ${error.message}`);
  }
}

// Render fetched weather into UI
function renderWeather(data) {
  const current = data.current;
  const hourly = data.hourly;
  const daily = data.daily;
  
  // 1. Theme/Blobs updates based on current condition
  const weatherDetails = getWeatherDetails(current.weather_code, current.is_day);
  document.body.className = `text-on-surface font-body-md overflow-y-auto ${weatherDetails.theme}`;
  
  // 2. Hero Card Details
  displayCity.textContent = `${state.cityName}${state.countryName ? ', ' + state.countryName : ''}`;
  displayDate.textContent = formatDate(data.utc_offset_seconds);
  displayTemp.textContent = `${Math.round(current.temperature_2m)}°`;
  displayCondition.textContent = weatherDetails.text;
  displayIcon.textContent = weatherDetails.icon;
  heroDecorIcon.textContent = weatherDetails.icon;
  
  // Extremes (Today's high / low)
  const todayHigh = Math.round(daily.temperature_2m_max[0]);
  const todayLow = Math.round(daily.temperature_2m_min[0]);
  displayExtremes.innerHTML = `
    <span class="extreme-high"><span class="material-symbols-outlined">arrow_upward</span> H: ${todayHigh}°</span>
    <span class="extreme-low"><span class="material-symbols-outlined">arrow_downward</span> L: ${todayLow}°</span>
  `;

  // 3. Render 24-Hour Forecast (Hourly)
  hourlyListContainer.innerHTML = '';
  // Find current time index in hourly index list
  const currentHourString = current.time.substring(0, 13);
  let startIndex = hourly.time.findIndex(time => time.startsWith(currentHourString));
  if (startIndex === -1) startIndex = 0;
  
  // Display the next 24 hours
  for (let i = startIndex; i < startIndex + 24; i++) {
    if (i >= hourly.time.length) break;
    
    const time = new Date(hourly.time[i]);
    let hourLabel = time.toLocaleTimeString('en-US', { hour: 'numeric', hour12: true });
    
    if (i === startIndex) {
      hourLabel = 'Now';
    }
    
    const hTemp = Math.round(hourly.temperature_2m[i]);
    const hCode = hourly.weather_code[i];
    const hIsDay = hourly.is_day[i];
    const hDetails = getWeatherDetails(hCode, hIsDay);
    
    const item = document.createElement('div');
    item.className = 'hourly-item';
    item.innerHTML = `
      <span class="hourly-time">${hourLabel}</span>
      <span class="material-symbols-outlined hourly-icon" title="${hDetails.text}">${hDetails.icon}</span>
      <span class="hourly-temp">${hTemp}°</span>
    `;
    hourlyListContainer.appendChild(item);
  }

  // 4. Render 7-Day Forecast (Daily)
  dailyListContainer.innerHTML = '';
  for (let i = 0; i < 7; i++) {
    const date = new Date(daily.time[i] + 'T00:00:00');
    let dayLabel = date.toLocaleDateString('en-US', { weekday: 'short' });
    if (i === 0) dayLabel = 'Today';
    
    const dMax = Math.round(daily.temperature_2m_max[i]);
    const dMin = Math.round(daily.temperature_2m_min[i]);
    const dCode = daily.weather_code[i];
    const dRainProb = daily.precipitation_probability_max[i];
    const dDetails = getWeatherDetails(dCode, 1); // Default to day icon
    
    const row = document.createElement('div');
    row.className = 'daily-row-container';
    row.innerHTML = `
      <div class="daily-row">
        <span class="daily-day">${dayLabel}</span>
        <div class="daily-condition-box">
          <span class="material-symbols-outlined daily-weather-icon" title="${dDetails.text}">${dDetails.icon}</span>
          ${dRainProb > 10 ? `<span class="daily-rain-prob">${dRainProb}%</span>` : ''}
        </div>
        <div class="daily-temps">
          <span class="daily-temp-max">${dMax}°</span>
          <span class="daily-temp-min">${dMin}°</span>
        </div>
      </div>
      ${i < 6 ? '<div class="daily-divider"></div>' : ''}
    `;
    dailyListContainer.appendChild(row);
  }

  // 5. Render Detailed Metrics
  
  // UV Index
  const uvVal = current.uv_index;
  metricUv.textContent = Math.round(uvVal);
  let uvLabel = 'Low';
  if (uvVal >= 3 && uvVal <= 5) uvLabel = 'Moderate';
  else if (uvVal >= 6 && uvVal <= 7) uvLabel = 'High';
  else if (uvVal >= 8 && uvVal <= 10) uvLabel = 'Very High';
  else if (uvVal >= 11) uvLabel = 'Extreme';
  metricUvLevel.textContent = uvLabel;

  // Wind speed conversions if settings require kmh/ms instead of mph
  let windSpeed = current.wind_speed_10m; // initially in mph (from url configuration)
  let windSpeedUnitLabel = 'mph';
  
  if (state.windUnit === 'kmh') {
    windSpeed = windSpeed * 1.60934;
    windSpeedUnitLabel = 'km/h';
  } else if (state.windUnit === 'ms') {
    windSpeed = windSpeed * 0.44704;
    windSpeedUnitLabel = 'm/s';
  }
  
  metricWind.textContent = Math.round(windSpeed);
  metricWindDir.textContent = `${windSpeedUnitLabel} ${getWindDirection(current.wind_direction_10m)}`;

  // Humidity and Dew point
  const humidityVal = current.relative_humidity_2m;
  metricHumidity.textContent = `${humidityVal}%`;
  
  // Compute Dew Point
  // Temperature from API is in Fahrenheit if unit is F, so convert to Celsius first for Dew point equation
  let tempC = current.temperature_2m;
  if (state.tempUnit === 'F') {
    tempC = (tempC - 32) * 5 / 9;
  }
  let dewPointC = getDewPoint(tempC, humidityVal);
  let dewPointDisp = Math.round(dewPointC);
  if (state.tempUnit === 'F') {
    dewPointDisp = Math.round((dewPointC * 9 / 5) + 32);
  }
  metricDewpoint.textContent = `The dew point is ${dewPointDisp}°`;

  // Visibility (API returns meters, convert to miles or kilometers)
  const visibilityMeters = current.visibility;
  let visValue = visibilityMeters / 1609.34; // miles
  let visUnitLabel = 'mi';
  if (state.tempUnit === 'C') { // Match metric units generally
    visValue = visibilityMeters / 1000; // km
    visUnitLabel = 'km';
  }
  metricVisibility.textContent = Math.round(visValue);
  metricVisibility.nextElementSibling.textContent = visUnitLabel;

  // Feels Like
  metricFeelslike.textContent = `${Math.round(current.apparent_temperature)}°`;
  const diffFeels = Math.abs(current.apparent_temperature - current.temperature_2m);
  if (diffFeels <= 2) {
    metricFeelslikeDesc.textContent = 'Similar to actual temp';
  } else if (current.apparent_temperature > current.temperature_2m) {
    metricFeelslikeDesc.textContent = 'Humidity makes it feel warmer';
  } else {
    metricFeelslikeDesc.textContent = 'Wind chill makes it feel colder';
  }

  // Pressure (API returns hPa, convert to inHg for F / hPa/mb for C)
  const pressureHpa = current.pressure_msl;
  if (state.tempUnit === 'F') {
    const pressureInHg = pressureHpa * 0.02953;
    metricPressure.textContent = pressureInHg.toFixed(2);
    metricPressure.nextElementSibling.textContent = 'inHg';
  } else {
    metricPressure.textContent = Math.round(pressureHpa);
    metricPressure.nextElementSibling.textContent = 'hPa';
  }
}

// Search Suggestions Geocoding
let geocodeTimeout = null;
searchInput.addEventListener('input', (e) => {
  const query = e.target.value.trim();
  
  if (geocodeTimeout) clearTimeout(geocodeTimeout);
  
  if (query.length < 2) {
    suggestionsDropdown.style.display = 'none';
    clearSearchBtn.style.display = 'none';
    return;
  }

  clearSearchBtn.style.display = 'flex';
  
  // Debounce API calls by 300ms
  geocodeTimeout = setTimeout(async () => {
    try {
      const response = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=5&language=en&format=json`);
      if (response.ok) {
        const data = await response.json();
        if (data.results && data.results.length > 0) {
          renderSuggestions(data.results);
        } else {
          renderNoSuggestions();
        }
      }
    } catch (error) {
      console.error('Error fetching autocomplete suggestions:', error);
    }
  }, 300);
});

// Render suggestions dropdown list
function renderSuggestions(results) {
  suggestionsDropdown.innerHTML = '';
  suggestionsDropdown.style.display = 'flex';

  results.forEach(city => {
    const item = document.createElement('div');
    item.className = 'suggestion-item';
    
    const stateLabel = city.admin1 ? city.admin1 : '';
    const countryLabel = city.country ? city.country : '';
    const fullCountry = [stateLabel, countryLabel].filter(Boolean).join(', ');
    
    item.innerHTML = `
      <span class="material-symbols-outlined suggestion-icon">location_on</span>
      <div class="suggestion-details">
        <span class="suggestion-city">${city.name}</span>
        <span class="suggestion-country">${fullCountry}</span>
      </div>
    `;

    item.addEventListener('click', () => {
      suggestionsDropdown.style.display = 'none';
      searchInput.value = '';
      clearSearchBtn.style.display = 'none';
      loadWeatherData(city.latitude, city.longitude, city.name, city.admin1 || city.country);
    });

    suggestionsDropdown.appendChild(item);
  });
}

function renderNoSuggestions() {
  suggestionsDropdown.innerHTML = `
    <div class="suggestion-item" style="cursor: default; color: var(--on-surface-variant);">
      <span>No results found</span>
    </div>
  `;
  suggestionsDropdown.style.display = 'flex';
}

// Clear Search box
clearSearchBtn.addEventListener('click', () => {
  searchInput.value = '';
  suggestionsDropdown.style.display = 'none';
  clearSearchBtn.style.display = 'none';
  searchInput.focus();
});

// Hide dropdown on click outside
document.addEventListener('click', (e) => {
  if (!searchInput.contains(e.target) && !suggestionsDropdown.contains(e.target)) {
    suggestionsDropdown.style.display = 'none';
  }
});

// Geolocation Support
myLocationBtn.addEventListener('click', () => {
  if (navigator.geolocation) {
    myLocationBtn.classList.add('active');
    
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        myLocationBtn.classList.remove('active');
        const lat = position.coords.latitude;
        const lon = position.coords.longitude;
        
        let cityName = 'Current Location';
        let countryName = '';

        try {
          // Resolve current coordinates to actual place name using free Nominatim OpenStreetMap API
          const response = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lon}`, {
            headers: {
              'User-Agent': 'ForecastHubWeatherApp/1.0'
            }
          });
          if (response.ok) {
            const data = await response.json();
            if (data && data.address) {
              const addr = data.address;
              cityName = addr.city || addr.town || addr.village || addr.suburb || addr.hamlet || addr.county || 'Current Location';
              countryName = addr.state || addr.country || '';
            }
          }
        } catch (err) {
          console.warn('Reverse geocoding failed:', err);
        }
        
        loadWeatherData(lat, lon, cityName, countryName);
      },
      (error) => {
        myLocationBtn.classList.remove('active');
        
        // Provide specific feedback based on the error code
        let message = 'An unknown error occurred while retrieving location.';
        switch(error.code) {
          case error.PERMISSION_DENIED:
            message = 'User denied the request for Geolocation. Please verify site location permissions.';
            break;
          case error.POSITION_UNAVAILABLE:
            message = 'Location information is unavailable on this device.';
            break;
          case error.TIMEOUT:
            message = 'The request to get user location timed out.';
            break;
        }
        
        console.error('Geolocation error:', message, error);
        alert(message);
      }
    );
  } else {
    alert('Geolocation is not supported by your browser.');
  }
});

// Bookmark / Save Location Operations
function updateBookmarkButtonState() {
  const isSaved = state.favorites.some(fav => 
    Math.abs(fav.lat - state.lat) < 0.01 && 
    Math.abs(fav.lon - state.lon) < 0.01
  );

  if (isSaved) {
    saveLocationBtn.classList.add('saved');
    saveLocationBtn.title = 'Remove Saved Location';
  } else {
    saveLocationBtn.classList.remove('saved');
    saveLocationBtn.title = 'Save Location';
  }
}

saveLocationBtn.addEventListener('click', () => {
  const index = state.favorites.findIndex(fav => 
    Math.abs(fav.lat - state.lat) < 0.01 && 
    Math.abs(fav.lon - state.lon) < 0.01
  );

  if (index !== -1) {
    // Already saved, remove it
    state.favorites.splice(index, 1);
  } else {
    // Add new favorite
    state.favorites.push({
      name: state.cityName,
      country: state.countryName,
      lat: state.lat,
      lon: state.lon
    });
  }

  localStorage.setItem('favorites', JSON.stringify(state.favorites));
  updateBookmarkButtonState();
  renderFavoritesList();
});

// Render Saved Favorites list inside sidebar drawer
async function renderFavoritesList() {
  savedCitiesList.innerHTML = '';
  
  if (state.favorites.length === 0) {
    favoritesEmptyState.style.display = 'flex';
    return;
  }
  
  favoritesEmptyState.style.display = 'none';
  
  // Render each favorite item
  state.favorites.forEach(fav => {
    const li = document.createElement('li');
    li.className = 'saved-city-item';
    
    const displayLabel = fav.country ? `${fav.name}, ${fav.country}` : fav.name;
    
    li.innerHTML = `
      <div class="saved-city-info">
        <span class="saved-city-name">${displayLabel}</span>
        <span class="saved-city-coords">Lat: ${fav.lat.toFixed(2)}, Lon: ${fav.lon.toFixed(2)}</span>
      </div>
      <div class="saved-city-temp-row">
        <button class="delete-saved-btn" title="Delete Saved City">
          <span class="material-symbols-outlined">delete</span>
        </button>
      </div>
    `;

    // Click to load weather
    li.addEventListener('click', (e) => {
      // Don't trigger if clicked on delete button
      if (e.target.closest('.delete-saved-btn')) return;
      
      loadWeatherData(fav.lat, fav.lon, fav.name, fav.country);
      closeFavoritesDrawer();
    });

    // Delete item listener
    const deleteBtn = li.querySelector('.delete-saved-btn');
    deleteBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      state.favorites = state.favorites.filter(item => !(item.lat === fav.lat && item.lon === fav.lon));
      localStorage.setItem('favorites', JSON.stringify(state.favorites));
      updateBookmarkButtonState();
      renderFavoritesList();
    });

    savedCitiesList.appendChild(li);
  });
}

// Drawer toggles
favoritesToggleBtn.addEventListener('click', () => {
  favoritesDrawer.classList.toggle('open');
  renderFavoritesList();
});

closeFavoritesBtn.addEventListener('click', closeFavoritesDrawer);

function closeFavoritesDrawer() {
  favoritesDrawer.classList.remove('open');
}

// Settings dialog operations
settingsToggleBtn.addEventListener('click', () => {
  settingsModal.classList.add('open');
});

closeSettingsBtn.addEventListener('click', closeSettingsModal);

settingsModal.addEventListener('click', (e) => {
  if (e.target === settingsModal) closeSettingsModal();
});

function closeSettingsModal() {
  settingsModal.classList.remove('open');
}

// Unit selections
unitCBtn.addEventListener('click', () => {
  if (state.tempUnit === 'C') return;
  state.tempUnit = 'C';
  localStorage.setItem('tempUnit', 'C');
  unitCBtn.classList.add('active');
  unitFBtn.classList.remove('active');
  
  // Reload weather with new unit
  loadWeatherData(state.lat, state.lon, state.cityName, state.countryName);
});

unitFBtn.addEventListener('click', () => {
  if (state.tempUnit === 'F') return;
  state.tempUnit = 'F';
  localStorage.setItem('tempUnit', 'F');
  unitFBtn.classList.add('active');
  unitCBtn.classList.remove('active');
  
  // Reload weather with new unit
  loadWeatherData(state.lat, state.lon, state.cityName, state.countryName);
});

// Wind Unit selections
function updateWindUnitButtons() {
  windMphBtn.classList.toggle('active', state.windUnit === 'mph');
  windKmhBtn.classList.toggle('active', state.windUnit === 'kmh');
  windMsBtn.classList.toggle('active', state.windUnit === 'ms');
}

windMphBtn.addEventListener('click', () => {
  state.windUnit = 'mph';
  localStorage.setItem('windUnit', 'mph');
  updateWindUnitButtons();
  if (state.lastWeatherData) renderWeather(state.lastWeatherData);
});

windKmhBtn.addEventListener('click', () => {
  state.windUnit = 'kmh';
  localStorage.setItem('windUnit', 'kmh');
  updateWindUnitButtons();
  if (state.lastWeatherData) renderWeather(state.lastWeatherData);
});

windMsBtn.addEventListener('click', () => {
  state.windUnit = 'ms';
  localStorage.setItem('windUnit', 'ms');
  updateWindUnitButtons();
  if (state.lastWeatherData) renderWeather(state.lastWeatherData);
});

// Mobile Bottom Nav actions
navForecast.addEventListener('click', () => {
  setActiveMobileNav(navForecast);
  // Scroll to top to see forecast
  window.scrollTo({ top: 0, behavior: 'smooth' });
});

navRadar.addEventListener('click', () => {
  setActiveMobileNav(navRadar);
  // Scroll map card into view
  document.querySelector('.map-card').scrollIntoView({ behavior: 'smooth', block: 'center' });
});

navSaved.addEventListener('click', () => {
  setActiveMobileNav(navSaved);
  favoritesDrawer.classList.add('open');
  renderFavoritesList();
});

navSettings.addEventListener('click', () => {
  setActiveMobileNav(navSettings);
  settingsModal.classList.add('open');
});

function setActiveMobileNav(activeBtn) {
  [navForecast, navRadar, navSaved, navSettings].forEach(btn => {
    btn.classList.remove('active');
  });
  activeBtn.classList.add('active');
}

// Initialise settings buttons based on initial state
function initSettingsUI() {
  if (state.tempUnit === 'C') {
    unitCBtn.classList.add('active');
    unitFBtn.classList.remove('active');
  } else {
    unitFBtn.classList.add('active');
    unitCBtn.classList.remove('active');
  }
  updateWindUnitButtons();
}

// Load Application initial data
async function initApp() {
  initSettingsUI();
  initMap();

  // Try to load last viewed location from LocalStorage
  const lastLoc = JSON.parse(localStorage.getItem('lastLocation'));
  if (lastLoc) {
    loadWeatherData(lastLoc.lat, lastLoc.lon, lastLoc.cityName, lastLoc.countryName);
  } else {
    // Fetch user's coordinate by IP as a fallback, or use defaults
    loadWeatherData(state.lat, state.lon, state.cityName, state.countryName);
  }
  
  // Set up periodic map radar refresh (every 5 minutes)
  setInterval(updateRadarLayer, 5 * 60 * 1000);

  // Initialize cursor spotlight hover effects on card elements
  initSpotlightCards();

  // Initialize border glows on elements
  initBorderGlows();
}

document.addEventListener('DOMContentLoaded', initApp);
// Fallback in case DOMContentLoaded has already fired (due to async bundler loading)
if (document.readyState === 'interactive' || document.readyState === 'complete') {
  initApp();
}
