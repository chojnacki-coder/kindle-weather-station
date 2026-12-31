(function (root) {
  "use strict";

  function finite(value) {
    return typeof value === "number" && isFinite(value) ? value : null;
  }

  function category(value) {
    if (typeof value !== "number" || !isFinite(value) || value < 0) {
      return "Brak danych";
    }
    if (value < 20) { return "Dobra"; }
    if (value < 40) { return "Zadowalająca"; }
    if (value < 60) { return "Umiarkowana"; }
    if (value < 80) { return "Zła"; }
    if (value <= 100) { return "Bardzo zła"; }
    return "Ekstremalnie zła";
  }

  function parseLocalTime(value) {
    var match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(value || "");
    if (!match) { return null; }
    return Date.UTC(
      parseInt(match[1], 10), parseInt(match[2], 10) - 1,
      parseInt(match[3], 10), parseInt(match[4], 10), parseInt(match[5], 10)
    );
  }

  function mapData(raw, now) {
    var data;
    var target = (typeof now === "number" ? now : new Date().getTime()) +
      (typeof raw.utc_offset_seconds === "number" ? raw.utc_offset_seconds * 1000 : 0);
    var index = -1;
    var i;
    var value;
    if (!raw || !raw.hourly || !raw.hourly.time || !raw.hourly.european_aqi ||
        !raw.hourly.pm2_5 || !raw.hourly.pm10) {
      throw new Error("Air quality API returned incomplete data.");
    }
    data = raw.hourly;
    for (i = 0; i < data.time.length; i += 1) {
      value = parseLocalTime(data.time[i]);
      if (value !== null && value <= target) {
        index = i;
      }
    }
    if (index < 0 && data.time.length) { index = 0; }
    if (index < 0 || finite(data.european_aqi[index]) === null ||
        finite(data.pm2_5[index]) === null || finite(data.pm10[index]) === null ||
        data.european_aqi[index] < 0 || data.pm2_5[index] < 0 || data.pm10[index] < 0) {
      throw new Error("Air quality API returned no complete measurements.");
    }
    return {
      time: data.time[index],
      european_aqi: finite(data.european_aqi[index]),
      category: category(finite(data.european_aqi[index])),
      pm2_5: finite(data.pm2_5[index]),
      pm10: finite(data.pm10[index]),
      unit: "µg/m³",
      updated_at: now || new Date().getTime()
    };
  }

  function getData(config, callback) {
    var url = "https://air-quality-api.open-meteo.com/v1/air-quality" +
      "?latitude=" + encodeURIComponent(config.location.latitude) +
      "&longitude=" + encodeURIComponent(config.location.longitude) +
      "&hourly=european_aqi,pm2_5,pm10" +
      "&timezone=" + encodeURIComponent(config.location.timezone);
    var completed = false;
    var timer = root.setTimeout(function () {
      if (!completed) {
        completed = true;
        callback(new Error("Air quality request timed out."));
      }
    }, 15000);
    function finish(error, raw) {
      if (completed) { return; }
      completed = true;
      root.clearTimeout(timer);
      if (error) { callback(error); return; }
      try {
        callback(null, mapData(raw));
      } catch (mappingError) {
        callback(mappingError);
      }
    }
    if (typeof root.fetch === "function") {
      root.fetch(url).then(function (response) {
        if (!response.ok) {
          throw new Error("Air quality API request failed (HTTP " + response.status + ").");
        }
        return response.json();
      }).then(function (raw) {
        finish(null, raw);
      }).catch(function (error) {
        finish(error);
      });
      return;
    }
    var xhr = new XMLHttpRequest();
    xhr.open("GET", url, true);
    xhr.onreadystatechange = function () {
      if (xhr.readyState !== 4) { return; }
      if (xhr.status < 200 || xhr.status >= 300) {
        finish(new Error("Air quality API request failed (HTTP " + xhr.status + ")."));
        return;
      }
      try {
        finish(null, JSON.parse(xhr.responseText));
      } catch (error) {
        finish(error);
      }
    };
    xhr.onerror = function () { finish(new Error("Air quality API network request failed.")); };
    xhr.send();
  }

  root.KWSAirQuality = {
    getData: getData,
    mapData: mapData,
    category: category,
    parseLocalTime: parseLocalTime
  };
}(this));