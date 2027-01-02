(function (root) {
  "use strict";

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

  function pad(value) {
    return value < 10 ? "0" + value : String(value);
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

  function renderTodayGuidance(weather, air) {
    var day = weather && weather.daily && weather.daily.length ? weather.daily[0] : null;
    var guidance = KWSRecommendations.evaluate(weather, air);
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

  function renderDashboard(config, weatherState, airState, refreshing) {
    var current;
    var data;
    var daily;
    var statusParts = [];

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
    renderTodayGuidance(weatherState.data, airState.data);
    renderClockAndAges(config, weatherState, airState);
    daily = byId("daily-list");
    if (daily) { daily.setAttribute("aria-live", "off"); }
  }

  function renderClockAndAges(config, weatherState, airState) {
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

  root.KWSRender = {
    byId: byId,
    text: text,
    weatherSymbol: weatherSymbol,
    dashboard: renderDashboard,
    clockAndAges: renderClockAndAges
  };
}(this));
