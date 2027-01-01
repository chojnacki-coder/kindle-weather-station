(function (root) {
  "use strict";

  function isNumber(value) {
    return typeof value === "number" && isFinite(value);
  }

  function validate(raw) {
    var errors = [];
    var config;

    if (!raw || typeof raw !== "object") {
      return { valid: false, errors: ["Configuration must be a JSON object."] };
    }
    if (!raw.app || !raw.app.name || !raw.app.version) {
      errors.push("Application name and version are required.");
    }
    if (!raw.location || !raw.location.name) {
      errors.push("Location name is required.");
    }
    if (!raw.location || !isNumber(raw.location.latitude) ||
        raw.location.latitude < -90 || raw.location.latitude > 90) {
      errors.push("Latitude must be a number between -90 and 90.");
    }
    if (!raw.location || !isNumber(raw.location.longitude) ||
        raw.location.longitude < -180 || raw.location.longitude > 180) {
      errors.push("Longitude must be a number between -180 and 180.");
    }
    if (!raw.location || typeof raw.location.timezone !== "string" ||
        !raw.location.timezone.replace(/^\s+|\s+$/g, "")) {
      errors.push("A timezone is required.");
    }
    if (raw.display) {
      if (raw.display.temperature_unit && raw.display.temperature_unit !== "celsius") {
        errors.push("Only Celsius temperature units are supported.");
      }
      if (raw.display.wind_speed_unit && raw.display.wind_speed_unit !== "kmh") {
        errors.push("Only km/h wind speed units are supported.");
      }
      if (raw.display.pressure_unit && raw.display.pressure_unit !== "hPa") {
        errors.push("Only hPa pressure units are supported.");
      }
      if (typeof raw.display.orientation !== "undefined" &&
          raw.display.orientation !== "portrait" && raw.display.orientation !== "landscape") {
        errors.push("Display orientation must be portrait or landscape.");
      }
      if (typeof raw.display.width !== "undefined" &&
          (!isNumber(raw.display.width) || raw.display.width < 1)) {
        errors.push("Display width must be a positive number.");
      }
      if (typeof raw.display.height !== "undefined" &&
          (!isNumber(raw.display.height) || raw.display.height < 1)) {
        errors.push("Display height must be a positive number.");
      }
    }
    if (raw.refresh && typeof raw.refresh.interval_minutes !== "undefined" &&
        (!isNumber(raw.refresh.interval_minutes) || raw.refresh.interval_minutes < 1)) {
      errors.push("Refresh interval must be a positive number of minutes.");
    }
    if (raw.forecast && typeof raw.forecast.days !== "undefined" &&
        (!isNumber(raw.forecast.days) || raw.forecast.days < 1)) {
      errors.push("Forecast days must be a positive number.");
    }
    if (raw.forecast && typeof raw.forecast.hourly_hours !== "undefined" &&
        (!isNumber(raw.forecast.hourly_hours) || raw.forecast.hourly_hours < 1)) {
      errors.push("Hourly forecast length must be a positive number.");
    }
    if (raw.air_quality && typeof raw.air_quality.enabled !== "undefined" &&
        typeof raw.air_quality.enabled !== "boolean") {
      errors.push("Air quality enabled must be a boolean.");
    }
    if (raw.air_quality && raw.air_quality.index &&
        raw.air_quality.index !== "european_aqi") {
      errors.push("Only European AQI is supported.");
    }
    if (raw.air_quality && typeof raw.air_quality.pollutants !== "undefined" &&
        (!raw.air_quality.pollutants || !raw.air_quality.pollutants.length ||
         typeof raw.air_quality.pollutants.slice !== "function")) {
      errors.push("Air quality pollutants must be a non-empty array.");
    }
    if (errors.length) {
      return { valid: false, errors: errors };
    }

    config = {
      app: {
        name: raw.app.name,
        version: raw.app.version,
        language: raw.app.language || "pl"
      },
      location: {
        name: raw.location.name,
        city: raw.location.city || "",
        country: raw.location.country || "",
        latitude: raw.location.latitude,
        longitude: raw.location.longitude,
        timezone: raw.location.timezone,
        approximate: raw.location.approximate === true
      },
      display: {
        width: raw.display && raw.display.width || 800,
        height: raw.display && raw.display.height || 600,
        orientation: raw.display && raw.display.orientation || "portrait",
        temperature_unit: "celsius",
        wind_speed_unit: "kmh",
        pressure_unit: "hPa"
      },
      refresh: {
        interval_minutes: raw.refresh && raw.refresh.interval_minutes || 30
      },
      forecast: {
        days: raw.forecast && raw.forecast.days || 5,
        hourly_hours: raw.forecast && raw.forecast.hourly_hours || 6
      },
      air_quality: {
        enabled: !raw.air_quality || raw.air_quality.enabled !== false,
        index: raw.air_quality && raw.air_quality.index || "european_aqi",
        pollutants: raw.air_quality && raw.air_quality.pollutants ?
          raw.air_quality.pollutants.slice(0) : ["pm2_5", "pm10"]
      }
    };
    if (config.refresh.interval_minutes < 1 ||
        config.forecast.days < 1 || config.forecast.hourly_hours < 1) {
      return { valid: false, errors: ["Refresh and forecast settings must be positive."] };
    }
    return { valid: true, config: config, errors: [] };
  }

  function load(callback) {
    var request;
    if (typeof root.KWS_LOCAL_CONFIG !== "undefined") {
      root.setTimeout(function () {
        callback(null, validate(root.KWS_LOCAL_CONFIG));
      }, 0);
      return;
    }
    if (typeof root.fetch === "function") {
      root.fetch("config.json").then(function (response) {
        if (!response.ok) {
          throw new Error("Configuration request failed (HTTP " + response.status + ").");
        }
        return response.json();
      }).then(function (raw) {
        callback(null, validate(raw));
      }).catch(function (error) {
        callback(error);
      });
      return;
    }
    request = new XMLHttpRequest();
    request.open("GET", "config.json", true);
    request.onreadystatechange = function () {
      var result;
      if (request.readyState !== 4) {
        return;
      }
      if (request.status < 200 || request.status >= 300) {
        callback(new Error("Configuration request failed (HTTP " + request.status + ")."));
        return;
      }
      try {
        result = validate(JSON.parse(request.responseText));
        callback(null, result);
      } catch (error) {
        callback(error);
      }
    };
    request.onerror = function () {
      callback(new Error("Configuration request failed."));
    };
    request.send();
  }

  root.KWSConfig = { validate: validate, load: load };
}(this));