(function (root) {
  "use strict";

  var currentFields = "temperature_2m,apparent_temperature,relative_humidity_2m," +
    "surface_pressure,wind_speed_10m,wind_direction_10m,wind_gusts_10m," +
    "cloud_cover,precipitation,weather_code,is_day";
  var hourlyFields = "temperature_2m,precipitation_probability,weather_code," +
    "wind_speed_10m,wind_gusts_10m,uv_index,is_day";
  var dailyFields = "temperature_2m_min,temperature_2m_max,weather_code," +
    "precipitation_probability_max,uv_index_max,sunrise,sunset";

  function numberOrNull(value) {
    return typeof value === "number" && isFinite(value) ? value : null;
  }

  function describeCode(code) {
    if (code === 0) { return "Bezchmurnie"; }
    if (code === 1) { return "Przeważnie pogodnie"; }
    if (code === 2) { return "Częściowe zachmurzenie"; }
    if (code === 3) { return "Pochmurno"; }
    if (code === 45 || code === 48) { return "Mgła"; }
    if (code >= 51 && code <= 57) { return "Mżawka"; }
    if (code >= 61 && code <= 67) { return "Deszcz"; }
    if (code >= 71 && code <= 77) { return "Śnieg"; }
    if (code >= 80 && code <= 82) { return "Przelotny deszcz"; }
    if (code >= 85 && code <= 86) { return "Przelotny śnieg"; }
    if (code === 95 || code === 96 || code === 99) { return "Burza"; }
    return "Brak opisu";
  }

  function parseLocalTime(value) {
    return root.KWSApiTime.wallEpoch(value);
  }

  function mapData(raw, hoursCount, daysCount, now, timezone) {
    var current;
    var hourly;
    var daily;
    var start = -1;
    var currentTime;
    var hourlyItems = [];
    var dailyItems = [];
    var i;
    var code;
    var hourlyTimestamps;
    var currentTimezone;

    if (!raw || !raw.current || !raw.hourly || !raw.daily ||
        Object.prototype.toString.call(raw.hourly.time) !== "[object Array]" ||
        Object.prototype.toString.call(raw.daily.time) !== "[object Array]" ||
        numberOrNull(raw.current.temperature_2m) === null) {
      throw new Error("Weather API returned incomplete data.");
    }
    current = raw.current;
    hourly = raw.hourly;
    daily = raw.daily;
    currentTimezone = timezone || raw.timezone;
    currentTime = root.KWSApiTime.parseLocal(
      current.time, currentTimezone, raw.utc_offset_seconds, null, true
    );
    if (currentTime === null) {
      throw new Error("Weather API returned an invalid current time.");
    }
    hourlyTimestamps = root.KWSApiTime.parseSeries(
      hourly.time, currentTimezone, raw.utc_offset_seconds
    );
    for (i = 0; i < hourlyTimestamps.length; i += 1) {
      if (hourlyTimestamps[i] === null) {
        throw new Error("Weather API returned an invalid hourly time.");
      }
    }
    for (i = 0; i < hourly.time.length; i += 1) {
      if (hourlyTimestamps[i] !== null && hourlyTimestamps[i] >= currentTime) {
        start = i;
        break;
      }
    }
    if (start < 0) {
      throw new Error("Weather API returned no hourly forecast after current time.");
    }
    for (i = start; i < hourly.time.length && hourlyItems.length < hoursCount; i += 1) {
      code = numberOrNull(hourly.weather_code && hourly.weather_code[i]);
      hourlyItems.push({
        time: hourly.time[i],
        temperature: numberOrNull(hourly.temperature_2m && hourly.temperature_2m[i]),
        precipitation_probability: numberOrNull(
          hourly.precipitation_probability && hourly.precipitation_probability[i]
        ),
        weather_code: code,
        is_day: numberOrNull(hourly.is_day && hourly.is_day[i]),
        description: describeCode(code),
        wind_speed: numberOrNull(hourly.wind_speed_10m && hourly.wind_speed_10m[i]),
        wind_gusts: numberOrNull(hourly.wind_gusts_10m && hourly.wind_gusts_10m[i]),
        uv_index: numberOrNull(hourly.uv_index && hourly.uv_index[i])
      });
      if (hourlyItems[hourlyItems.length - 1].temperature === null) {
        throw new Error("Weather API returned a missing hourly temperature.");
      }
    }
    if (hourlyItems.length < hoursCount) {
      throw new Error("Weather API returned fewer hourly forecast entries than requested.");
    }
    for (i = 0; i < daily.time.length && dailyItems.length < daysCount; i += 1) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(daily.time[i] || "")) {
        throw new Error("Weather API returned an invalid daily date.");
      }
      code = numberOrNull(daily.weather_code && daily.weather_code[i]);
      dailyItems.push({
        date: daily.time[i],
        temperature_min: numberOrNull(daily.temperature_2m_min && daily.temperature_2m_min[i]),
        temperature_max: numberOrNull(daily.temperature_2m_max && daily.temperature_2m_max[i]),
        weather_code: code,
        description: describeCode(code),
        precipitation_probability: numberOrNull(
          daily.precipitation_probability_max && daily.precipitation_probability_max[i]
        ),
        uv_index_max: numberOrNull(daily.uv_index_max && daily.uv_index_max[i]),
        sunrise: daily.sunrise && daily.sunrise[i] || null,
        sunset: daily.sunset && daily.sunset[i] || null
      });
      if (dailyItems[dailyItems.length - 1].temperature_min === null ||
          dailyItems[dailyItems.length - 1].temperature_max === null) {
        throw new Error("Weather API returned missing daily temperatures.");
      }
    }
    if (dailyItems.length < daysCount) {
      throw new Error("Weather API returned fewer daily forecast entries than requested.");
    }
    return {
      current: {
        time: current.time || null,
        temperature: numberOrNull(current.temperature_2m),
        apparent_temperature: numberOrNull(current.apparent_temperature),
        humidity: numberOrNull(current.relative_humidity_2m),
        pressure: numberOrNull(current.surface_pressure),
        wind_speed: numberOrNull(current.wind_speed_10m),
        wind_direction: numberOrNull(current.wind_direction_10m),
        wind_gusts: numberOrNull(current.wind_gusts_10m),
        cloud_cover: numberOrNull(current.cloud_cover),
        precipitation: numberOrNull(current.precipitation),
        weather_code: numberOrNull(current.weather_code),
        is_day: numberOrNull(current.is_day),
        description: describeCode(numberOrNull(current.weather_code))
      },
      hourly: hourlyItems,
      daily: dailyItems,
      utc_offset_seconds: numberOrNull(raw.utc_offset_seconds),
      timezone: currentTimezone || null,
      updated_at: now || new Date().getTime()
    };
  }

  function request(url, callback) {
    var completed = false;
    var timer = root.setTimeout(function () {
      if (!completed) {
        completed = true;
        callback(new Error("Weather request timed out."));
      }
    }, 15000);
    function finish(error, data) {
      if (completed) { return; }
      completed = true;
      root.clearTimeout(timer);
      callback(error, data);
    }
    if (typeof root.fetch === "function") {
      root.fetch(url).then(function (response) {
        if (!response.ok) {
          throw new Error("Weather API request failed (HTTP " + response.status + ").");
        }
        return response.json();
      }).then(function (data) {
        finish(null, data);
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
        finish(new Error("Weather API request failed (HTTP " + xhr.status + ")."));
        return;
      }
      try {
        finish(null, JSON.parse(xhr.responseText));
      } catch (error) {
        finish(error);
      }
    };
    xhr.onerror = function () { finish(new Error("Weather API network request failed.")); };
    xhr.send();
  }

  function getData(config, callback) {
    var url = "https://api.open-meteo.com/v1/forecast" +
      "?latitude=" + encodeURIComponent(config.location.latitude) +
      "&longitude=" + encodeURIComponent(config.location.longitude) +
      "&current=" + encodeURIComponent(currentFields) +
      "&hourly=" + encodeURIComponent(hourlyFields) +
      "&daily=" + encodeURIComponent(dailyFields) +
      "&temperature_unit=celsius&wind_speed_unit=kmh&pressure_unit=hPa" +
      "&timezone=" + encodeURIComponent(config.location.timezone) +
      "&forecast_days=" + encodeURIComponent(config.forecast.days);
    request(url, function (error, raw) {
      if (error) { callback(error); return; }
      try {
        callback(null, mapData(
          raw, config.forecast.hourly_hours, config.forecast.days, null,
          config.location.timezone
        ));
      } catch (mappingError) {
        callback(mappingError);
      }
    });
  }

  root.KWSWeather = {
    getData: getData,
    mapData: mapData,
    describeCode: describeCode,
    parseLocalTime: parseLocalTime
  };
}(this));