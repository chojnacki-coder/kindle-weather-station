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

  var byId = root.KWSRender.byId;
  var text = root.KWSRender.text;

  function render() {
    if (!config) { return; }
    text("location-name", locationTitle());
    root.KWSRender.dashboard(config, weatherState, airState, refreshing);
  }

  function updateClockAndAges() {
    root.KWSRender.clockAndAges(config, weatherState, airState);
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
    weatherSymbol: root.KWSRender.weatherSymbol
  };
  if (!root.KWS_APP_DISABLE_AUTOSTART &&
      document.getElementById("refresh-button") && document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initialize);
  } else if (!root.KWS_APP_DISABLE_AUTOSTART && document.getElementById("refresh-button")) {
    initialize();
  }
}(this));