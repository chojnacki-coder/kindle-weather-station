(function (root) {
  "use strict";

  var config = null;
  var cache;
  var locationStore;
  var selectedLocation;
  var weatherState = { data: null, cached: false, savedAt: null, error: false };
  var airState = { data: null, cached: false, savedAt: null, error: false };
  var refreshing = false;
  var cacheWarning = "";
  var locationRevision = 0;
  var locationSearchRunning = false;
  var locationResults = [];

  function byId(id) {
    return document.getElementById(id);
  }

  function text(id, value) {
    var element = byId(id);
    if (element) {
      element.textContent = value === null || typeof value === "undefined" ? "—" : value;
    }
  }

  function formatNumber(value, suffix, decimals) {
    if (typeof value !== "number" || !isFinite(value)) { return "—"; }
    return (decimals ? value.toFixed(decimals) : Math.round(value)) + (suffix || "");
  }

  function formatTime(value) {
    var match = /T(\d{2}:\d{2})/.exec(value || "");
    return match ? match[1] : "—";
  }

  function formatDate(value) {
    var match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value || "");
    return match ? match[3] + "." + match[2] : "—";
  }

  function dayName(value) {
    var match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value || "");
    var days = ["niedziela", "poniedziałek", "wtorek", "środa", "czwartek", "piątek", "sobota"];
    if (!match) { return "—"; }
    return days[new Date(Date.UTC(
      parseInt(match[1], 10), parseInt(match[2], 10) - 1, parseInt(match[3], 10)
    )).getUTCDay()];
  }

  function direction(degrees) {
    var names = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
    if (typeof degrees !== "number" || !isFinite(degrees)) { return "—"; }
    return names[Math.round(degrees / 45) % 8] + " (" + Math.round(degrees) + "°)";
  }

  function age(timestamp) {
    var minutes;
    if (!timestamp) { return "brak"; }
    minutes = Math.max(0, Math.floor((new Date().getTime() - timestamp) / 60000));
    if (minutes < 1) { return "teraz"; }
    if (minutes < 60) { return minutes + " min temu"; }
    return Math.floor(minutes / 60) + " godz. temu";
  }

  function makeCell(className, value) {
    var cell = document.createElement("div");
    cell.className = className;
    cell.textContent = value;
    return cell;
  }

  function weatherSymbol(code, isDay) {
    if (code === 0) { return isDay === 0 ? "☾" : "☀"; }
    if (code === 1) { return isDay === 0 ? "☾" : "◐"; }
    if (code === 2) { return "◐"; }
    if (code === 3) { return "☁"; }
    if (code === 45 || code === 48) { return "≋"; }
    if (code >= 51 && code <= 67) { return "☂"; }
    if (code >= 71 && code <= 77) { return "❄"; }
    if (code >= 80 && code <= 82) { return "☂"; }
    if (code >= 85 && code <= 86) { return "❄"; }
    if (code >= 95 && code <= 99) { return "⚡"; }
    return "·";
  }

  function iconCell(className, code, isDay) {
    var cell = makeCell(className, weatherSymbol(code, isDay));
    cell.setAttribute("aria-hidden", "true");
    return cell;
  }

  function renderHourly(items) {
    var container = byId("hourly-list");
    var i;
    var item;
    var card;
    if (!container) { return; }
    while (container.firstChild) { container.removeChild(container.firstChild); }
    for (i = 0; i < items.length; i += 1) {
      item = items[i];
      card = document.createElement("div");
      card.className = "hour-card";
      card.appendChild(makeCell("hour-time", formatTime(item.time)));
      card.appendChild(makeCell("hour-temp", formatNumber(item.temperature, "°")));
      card.appendChild(iconCell("weather-icon hour-icon", item.weather_code, item.is_day));
      card.appendChild(makeCell("hour-description", item.description || "Brak opisu"));
      card.appendChild(makeCell("hour-rain", "Opad " + formatNumber(item.precipitation_probability, "%")));
      container.appendChild(card);
    }
  }

  function renderDaily(items) {
    var container = byId("daily-list");
    var i;
    var item;
    var row;
    if (!container) { return; }
    while (container.firstChild) { container.removeChild(container.firstChild); }
    for (i = 0; i < items.length; i += 1) {
      item = items[i];
      row = document.createElement("div");
      row.className = "daily-row";
      row.appendChild(makeCell("daily-day", dayName(item.date) + " " + formatDate(item.date)));
      var weatherCell = makeCell("daily-weather", "");
      weatherCell.appendChild(iconCell("weather-icon daily-icon", item.weather_code, null));
      weatherCell.appendChild(makeCell("daily-description", item.description || "Brak opisu"));
      row.appendChild(weatherCell);
      row.appendChild(makeCell("daily-range",
        formatNumber(item.temperature_min, "°") + " / " + formatNumber(item.temperature_max, "°")));
      row.appendChild(makeCell("daily-rain", formatNumber(item.precipitation_probability, "%")));
      container.appendChild(row);
    }
  }

  function renderTodayGuidance() {
    var weather = weatherState.data;
    var day = weather && weather.daily && weather.daily.length ? weather.daily[0] : null;
    var guidance = KWSRecommendations.evaluate(weather, airState.data);
    var runningCard = byId("running-card");
    text("today-min", day ? formatNumber(day.temperature_min, "°") : "—");
    text("today-max", day ? formatNumber(day.temperature_max, "°") : "—");
    text("precipitation-probability",
      guidance.precipitationProbability === null ? "—" :
        formatNumber(guidance.precipitationProbability, "%"));
    text("today-summary", guidance.summary);
    text("outfit-items", guidance.outfit.items);
    text("outfit-advice", guidance.outfit.advice);
    text("outfit-rain", guidance.outfit.rain);
    text("outfit-temperature-change", guidance.outfit.temperatureChange);
    text("running-score", guidance.running.score === null ? "—" : guidance.running.score);
    text("running-category", guidance.running.category);
    text("running-warning", guidance.running.warning);
    text("running-reason", guidance.running.reason);
    text("running-confidence", "Wiarygodność: " + guidance.running.confidence);
    text("outdoor-category", guidance.outdoor.category);
    text("outdoor-warning", guidance.outdoor.warning);
    if (runningCard) {
      runningCard.className = "panel running-card" +
        (guidance.running.blocked ? " safety-blocked" : "");
    }
  }

  function render() {
    var current;
    var data;
    var daily;
    var statusParts = [];
    if (!config) { return; }
    text("location-name", locationTitle());

    if (weatherState.data) {
      data = weatherState.data;
      current = data.current;
      text("temperature", formatNumber(current.temperature, "°"));
      text("feels-like", formatNumber(current.apparent_temperature, "°"));
      text("condition", current.description);
      text("current-weather-icon", weatherSymbol(current.weather_code, current.is_day));
      text("humidity", formatNumber(current.humidity, "%"));
      text("pressure", formatNumber(current.pressure, " hPa"));
      text("wind-speed", formatNumber(current.wind_speed, " km/h"));
      text("wind-direction", direction(current.wind_direction));
      text("wind-gusts", formatNumber(current.wind_gusts, " km/h"));
      text("cloud-cover", formatNumber(current.cloud_cover, "%"));
      renderHourly(data.hourly || []);
      renderDaily(data.daily || []);
      text("sunrise", data.daily && data.daily.length ? formatTime(data.daily[0].sunrise) : "—");
      text("sunset", data.daily && data.daily.length ? formatTime(data.daily[0].sunset) : "—");
      if (weatherState.cached) {
        statusParts.push(refreshing ?
          "Pogoda: cache (odświeżanie)" : "Pogoda: cache (offline)");
      } else {
        statusParts.push("Pogoda: online");
      }
    } else {
      text("temperature", "—");
      text("feels-like", "—");
      text("condition", refreshing ? "Pobieranie pogody…" :
        (weatherState.error ? "Dane pogodowe niedostępne" : "Brak danych pogodowych"));
      text("current-weather-icon", "·");
      text("humidity", "—");
      text("pressure", "—");
      text("wind-speed", "—");
      text("wind-direction", "—");
      text("wind-gusts", "—");
      text("cloud-cover", "—");
      renderHourly([]);
      renderDaily([]);
      text("sunrise", "—");
      text("sunset", "—");
      statusParts.push(refreshing ? "Pogoda: pobieranie" :
        (weatherState.error ? "Pogoda: błąd pobierania" : "Pogoda: brak danych"));
    }

    if (config.air_quality.enabled && airState.data) {
      text("aqi-value", formatNumber(airState.data.european_aqi, ""));
      text("aqi-category", airState.data.category);
      text("pm25-value", formatNumber(airState.data.pm2_5, " µg/m³", 1));
      text("pm10-value", formatNumber(airState.data.pm10, " µg/m³", 1));
      statusParts.push(airState.error ? "Powietrze: offline/cache" : "Powietrze: online");
    } else if (config.air_quality.enabled) {
      text("aqi-value", "—");
      text("pm25-value", "—");
      text("pm10-value", "—");
      text("aqi-category", airState.error ? "Dane niedostępne" : "Pobieranie…");
      statusParts.push("Powietrze: brak danych");
    } else {
      text("aqi-category", "Wyłączone w konfiguracji");
      statusParts.push("Powietrze: wyłączone");
    }
    text("connection-status", statusParts.join(" · "));
    renderTodayGuidance();
    updateClockAndAges();
    daily = byId("daily-list");
    if (daily) { daily.setAttribute("aria-live", "off"); }
  }

  function updateClockAndAges() {
    var now = new Date();
    var displayDate;
    var newest = Math.max(weatherState.savedAt || 0, airState.savedAt || 0);
    displayDate = KWSApiTime.localParts(
      now.getTime(),
      config ? config.location.timezone : null,
      weatherState.data ? weatherState.data.utc_offset_seconds : null
    );
    text("clock", pad(displayDate.hour) + ":" + pad(displayDate.minute));
    text("date", pad(displayDate.day) + "." + pad(displayDate.month) + "." + displayDate.year);
    text("last-update", newest ? age(newest) : "brak");
    text("weather-age", weatherState.data ?
      age(weatherState.savedAt) + (weatherState.cached ? " (cache)" : "") : "brak danych");
    text("air-age", airState.data ?
      age(airState.savedAt) + (airState.cached ? " (cache)" : "") :
      (config && config.air_quality.enabled ? "brak danych" : "—"));
  }

  function pad(value) {
    return value < 10 ? "0" + value : String(value);
  }

  function validWeather(data) {
    var i;
    if (!data || !data.current || typeof data.current.temperature !== "number" ||
        !isFinite(data.current.temperature) || !data.hourly ||
        data.hourly.length < config.forecast.hourly_hours ||
        !data.daily || data.daily.length < config.forecast.days) {
      return false;
    }
    for (i = 0; i < config.forecast.hourly_hours; i += 1) {
      if (!data.hourly[i] || typeof data.hourly[i].temperature !== "number" ||
          !isFinite(data.hourly[i].temperature)) {
        return false;
      }
    }
    for (i = 0; i < config.forecast.days; i += 1) {
      if (!data.daily[i] || typeof data.daily[i].temperature_min !== "number" ||
          !isFinite(data.daily[i].temperature_min) ||
          typeof data.daily[i].temperature_max !== "number" ||
          !isFinite(data.daily[i].temperature_max)) {
        return false;
      }
    }
    return true;
  }

  function validAir(data) {
    return data && typeof data.european_aqi === "number" &&
      isFinite(data.european_aqi) && data.european_aqi >= 0 &&
      typeof data.pm2_5 === "number" && isFinite(data.pm2_5) && data.pm2_5 >= 0 &&
      typeof data.pm10 === "number" && isFinite(data.pm10) && data.pm10 >= 0 &&
      typeof data.category === "string";
  }

  function refresh() {
    var remaining;
    var revision;
    var requestConfig;
    var refreshButton;
    if (refreshing || !config) { return; }
    refreshing = true;
    revision = locationRevision;
    requestConfig = {
      location: {
        name: config.location.name,
        latitude: config.location.latitude,
        longitude: config.location.longitude,
        timezone: config.location.timezone
      },
      forecast: config.forecast,
      air_quality: config.air_quality
    };
    remaining = config.air_quality.enabled ? 2 : 1;
    text("refresh-message", "Aktualizuję dane…");
    refreshButton = byId("refresh-button");
    if (refreshButton) { refreshButton.disabled = true; }
    render();

    function completeOne() {
      if (revision !== locationRevision) { return; }
      remaining -= 1;
      if (remaining === 0) {
        refreshing = false;
        if (refreshButton) { refreshButton.disabled = false; }
        render();
        text("refresh-message", cacheWarning || " ");
        cacheWarning = "";
      }
    }

    KWSWeather.getData(requestConfig, function (error, data) {
      var savedAt;
      if (revision !== locationRevision) { return; }
      if (!error && validWeather(data)) {
        savedAt = new Date().getTime();
        if (cache.save(locationStore.cacheName("weather", selectedLocation), data, savedAt)) {
          weatherState = { data: data, cached: false, savedAt: savedAt, error: false };
        } else {
          weatherState = { data: data, cached: false, savedAt: savedAt, error: false };
          cacheWarning = "Nie udało się zapisać cache pogody.";
        }
      } else {
        weatherState.error = true;
        weatherState.cached = !!weatherState.data;
      }
      completeOne();
    });

    if (requestConfig.air_quality.enabled) {
      KWSAirQuality.getData(requestConfig, function (error, data) {
        var savedAt;
        if (revision !== locationRevision) { return; }
        if (!error && validAir(data)) {
          savedAt = new Date().getTime();
          if (cache.save(locationStore.cacheName("air", selectedLocation), data, savedAt)) {
            airState = { data: data, cached: false, savedAt: savedAt, error: false };
          } else {
            airState = { data: data, cached: false, savedAt: savedAt, error: false };
            cacheWarning = "Nie udało się zapisać cache jakości powietrza.";
          }
        } else {
          airState.error = true;
          airState.cached = !!airState.data;
        }
        completeOne();
      });
    }
  }

  function loadCachedData() {
    var weatherEntry = cache.read(locationStore.cacheName("weather", selectedLocation));
    var airEntry = cache.read(locationStore.cacheName("air", selectedLocation));
    weatherState = { data: null, cached: false, savedAt: null, error: false };
    airState = { data: null, cached: false, savedAt: null, error: false };
    if (weatherEntry && validWeather(weatherEntry.data)) {
      weatherState = {
        data: weatherEntry.data,
        cached: true,
        savedAt: weatherEntry.saved_at,
        error: true
      };
    }
    if (airEntry && validAir(airEntry.data)) {
      airState = {
        data: airEntry.data,
        cached: true,
        savedAt: airEntry.saved_at,
        error: true
      };
    }
  }

  function locationTitle() {
    if (!selectedLocation) { return config.location.name; }
    if (selectedLocation.source === "default") {
      return selectedLocation.name +
        (config.location.city ? ", " + config.location.city : "") + " (przybliżona)";
    }
    return selectedLocation.name + " (wynik przybliżony)";
  }

  function updateLocationSettings() {
    var current = byId("location-current");
    var results = byId("location-results");
    var i;
    var result;
    var button;
    if (current) {
      current.textContent = locationTitle();
    }
    if (!results) { return; }
    while (results.firstChild) { results.removeChild(results.firstChild); }
    for (i = 0; i < locationResults.length; i += 1) {
      result = locationResults[i];
      button = document.createElement("button");
      button.type = "button";
      button.className = "location-result";
      button.textContent = result.name +
        (result.admin1 ? ", " + result.admin1 : "") +
        (result.country ? ", " + result.country : "") + " (przybliżona)";
      button.onclick = (function (selectedResult) {
        return function () {
          var safeName;
          if (!locationStore) { return; }
          safeName = selectedResult.admin1 ?
            selectedResult.admin1 + ", " + selectedResult.country : "Lokalizacja indywidualna";
          if (!locationStore.save({
            latitude: selectedResult.latitude,
            longitude: selectedResult.longitude,
            name: safeName
          }, "geocoding")) {
            text("location-message", "Nie udało się zapisać lokalizacji na tym urządzeniu.");
            return;
          }
          locationResults = [];
          activateLocation(locationStore.getCurrent());
          text("location-message", "Lokalizacja zapisana. Dane są odświeżane.");
        };
      }(result));
      results.appendChild(button);
    }
  }

  function activateLocation(location) {
    selectedLocation = location;
    config.location.name = location.name;
    config.location.latitude = location.latitude;
    config.location.longitude = location.longitude;
    config.location.approximate = location.source === "default";
    locationRevision += 1;
    refreshing = false;
    cacheWarning = "";
    loadCachedData();
    updateLocationSettings();
    render();
    refresh();
  }

  function searchLocation() {
    var input = byId("location-query");
    var button = byId("location-search-button");
    var query;
    if (!input || locationSearchRunning) { return; }
    query = input.value;
    input.value = "";
    locationResults = [];
    updateLocationSettings();
    if (!query.replace(/^\s+|\s+$/g, "")) {
      text("location-message", "Wpisz nazwę miejscowości lub adres do wyszukania.");
      return;
    }
    locationSearchRunning = true;
    if (button) { button.disabled = true; }
    text("location-message",
      "Wysyłanie zapytania do Open-Meteo. Wynik może wskazywać tylko przybliżone miejsce.");
    KWSGeocoding.search(query, function (error, found) {
      locationSearchRunning = false;
      if (button) { button.disabled = false; }
      if (error) {
        text("location-message", "Nie udało się wyszukać lokalizacji. Spróbuj ponownie.");
        return;
      }
      locationResults = found;
      if (!locationResults.length) {
        text("location-message", "Nie znaleziono pasujących miejsc w Polsce.");
        updateLocationSettings();
        return;
      }
      text("location-message",
        "Wybierz wynik. Open-Meteo może nie rozpoznawać dokładnego numeru budynku.");
      updateLocationSettings();
    });
    query = "";
  }

  function setupLocationSettings() {
    var toggle = byId("location-settings-toggle");
    var panel = byId("location-settings");
    var searchButton = byId("location-search-button");
    var resetButton = byId("location-reset-button");
    if (toggle && panel) {
      toggle.onclick = function () {
        var hidden = /(^|\s)hidden(\s|$)/.test(panel.className);
        panel.className = hidden ?
          panel.className.replace(/(^|\s)hidden(?=\s|$)/, " ") :
          panel.className + " hidden";
        toggle.setAttribute("aria-expanded", hidden ? "true" : "false");
      };
    }
    if (searchButton) {
      searchButton.onclick = searchLocation;
    }
    if (resetButton) {
      resetButton.onclick = resetLocation;
    }
    updateLocationSettings();
  }

  function resetLocation() {
    if (!locationStore || !locationStore.reset()) {
      text("location-message", "Nie udało się przywrócić lokalizacji domyślnej.");
      return false;
    }
    locationResults = [];
    activateLocation(locationStore.getCurrent());
    text("location-message", "Przywrócono przybliżoną lokalizację Praga-Południe.");
    return true;
  }

  function start(loadedConfig, injectedStorage) {
    var storage = injectedStorage;
    var location;
    config = loadedConfig;
    if (document.body) {
      document.body.className = document.body.className.replace(/\bkws-landscape(?:-rotated)?\b/g, "");
      if (config.display.orientation === "landscape") {
        document.body.className += (root.innerWidth > root.innerHeight ?
          " kws-landscape" : " kws-landscape-rotated");
      }
    }
    if (typeof injectedStorage === "undefined") {
      try {
        storage = root.localStorage;
      } catch (error) {
        storage = null;
        text("refresh-message", "Pamięć lokalna jest niedostępna.");
      }
    }
    cache = KWSCache.create(storage, "kws-v1-");
    locationStore = root.KWSLocation.create(storage, config.location);
    location = locationStore.getCurrent();
    selectedLocation = location;
    config.location.name = location.name;
    config.location.latitude = location.latitude;
    config.location.longitude = location.longitude;
    config.location.approximate = location.source === "default";
    text("location-name", locationTitle());
    setupLocationSettings();
    loadCachedData();
    render();
    if (byId("refresh-button")) {
      byId("refresh-button").onclick = refresh;
    }
    refresh();
    scheduleRefresh(refresh, config.refresh.interval_minutes, root);
    root.setInterval(updateClockAndAges, 60000);
  }

  function selectLocation(location) {
    if (!config || !locationStore || !locationStore.save(location, "geocoding")) {
      return false;
    }
    locationResults = [];
    activateLocation(locationStore.getCurrent());
    return true;
  }

  function initialize(initialConfig, injectedStorage) {
    var validation;
    var message;
    if (initialConfig && initialConfig.app && initialConfig.location) {
      validation = KWSConfig.validate(initialConfig);
      if (!validation.valid) {
        text("connection-status", "Nieprawidłowa konfiguracja.");
        text("refresh-message", validation.errors.join(" "));
        return;
      }
      start(validation.config, injectedStorage);
      return;
    }
    KWSConfig.load(function (error, result) {
      if (error) {
        text("connection-status", "Błąd wczytywania konfiguracji.");
        text("refresh-message", "Sprawdź plik config.json i uruchom stronę przez serwer HTTP.");
        return;
      }
      validation = result;
      if (!validation.valid) {
        message = validation.errors.join(" ");
        text("connection-status", "Nieprawidłowa konfiguracja.");
        text("refresh-message", message);
        return;
      }
      start(validation.config);
    });
  }

  function scheduleRefresh(callback, intervalMinutes, timerHost) {
    return timerHost.setInterval(callback, intervalMinutes * 60000);
  }

  root.KWSApp = {
    initialize: initialize,
    render: render,
    refresh: refresh,
    scheduleRefresh: scheduleRefresh,
    selectLocation: selectLocation,
    resetLocation: resetLocation,
    weatherSymbol: weatherSymbol
  };
  if (!root.KWS_APP_DISABLE_AUTOSTART &&
      document.getElementById("refresh-button") && document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initialize);
  } else if (!root.KWS_APP_DISABLE_AUTOSTART && document.getElementById("refresh-button")) {
    initialize();
  }
}(this));