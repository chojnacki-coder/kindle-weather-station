(function (root) {
  "use strict";

  var config = null;
  var cache;
  var weatherState = { data: null, cached: false, savedAt: null, error: false };
  var airState = { data: null, cached: false, savedAt: null, error: false };
  var refreshing = false;
  var cacheWarning = "";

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
      row.appendChild(makeCell("daily-weather", item.description || "Brak opisu"));
      row.appendChild(makeCell("daily-range",
        formatNumber(item.temperature_min, "°") + " / " + formatNumber(item.temperature_max, "°")));
      row.appendChild(makeCell("daily-rain", formatNumber(item.precipitation_probability, "%")));
      container.appendChild(row);
    }
  }

  function render() {
    var current;
    var data;
    var daily;
    var statusParts = [];
    if (!config) { return; }
    text("location-name", config.location.name);

    if (weatherState.data) {
      data = weatherState.data;
      current = data.current;
      text("temperature", formatNumber(current.temperature, "°"));
      text("feels-like", formatNumber(current.apparent_temperature, "°"));
      text("condition", current.description);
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
      statusParts.push(weatherState.error ? "Pogoda: offline/cache" : "Pogoda: online");
    } else {
      statusParts.push("Pogoda: brak danych");
    }

    if (config.air_quality.enabled && airState.data) {
      text("aqi-value", formatNumber(airState.data.european_aqi, ""));
      text("aqi-category", airState.data.category);
      text("pm25-value", formatNumber(airState.data.pm2_5, " µg/m³", 1));
      text("pm10-value", formatNumber(airState.data.pm10, " µg/m³", 1));
      statusParts.push(airState.error ? "Powietrze: offline/cache" : "Powietrze: online");
    } else if (config.air_quality.enabled) {
      text("aqi-category", airState.error ? "Dane niedostępne" : "Pobieranie…");
      statusParts.push("Powietrze: brak danych");
    } else {
      text("aqi-category", "Wyłączone w konfiguracji");
      statusParts.push("Powietrze: wyłączone");
    }
    text("connection-status", statusParts.join(" · "));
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
    if (refreshing || !config) { return; }
    refreshing = true;
    remaining = config.air_quality.enabled ? 2 : 1;
    text("refresh-message", "Aktualizuję dane…");
    byId("refresh-button").disabled = true;

    function completeOne() {
      remaining -= 1;
      if (remaining === 0) {
        refreshing = false;
        byId("refresh-button").disabled = false;
        render();
        text("refresh-message", cacheWarning || " ");
        cacheWarning = "";
      }
    }

    KWSWeather.getData(config, function (error, data) {
      var savedAt;
      if (!error && validWeather(data)) {
        savedAt = new Date().getTime();
        if (cache.save("weather", data, savedAt)) {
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

    if (config.air_quality.enabled) {
      KWSAirQuality.getData(config, function (error, data) {
        var savedAt;
        if (!error && validAir(data)) {
          savedAt = new Date().getTime();
          if (cache.save("air", data, savedAt)) {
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
    var weatherEntry = cache.read("weather");
    var airEntry = cache.read("air");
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

  function start(loadedConfig) {
    config = loadedConfig;
    try {
      cache = KWSCache.create(root.localStorage, "kws-v1-");
    } catch (error) {
      cache = KWSCache.create(null, "kws-v1-");
      text("refresh-message", "Pamięć lokalna jest niedostępna.");
    }
    text("location-name", config.location.name);
    loadCachedData();
    render();
    byId("refresh-button").onclick = refresh;
    refresh();
    scheduleRefresh(refresh, config.refresh.interval_minutes, root);
    root.setInterval(updateClockAndAges, 60000);
  }

  function initialize() {
    var validation;
    var message;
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
    scheduleRefresh: scheduleRefresh
  };
  if (document.getElementById("refresh-button") && document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initialize);
  } else if (document.getElementById("refresh-button")) {
    initialize();
  }
}(this));