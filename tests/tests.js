(function () {
  "use strict";

  function assert(condition, message) {
    if (!condition) { throw new Error(message); }
  }

  function fixture() {
    return {
      timezone: "Europe/Warsaw",
      utc_offset_seconds: 3600,
      current: {
        time: "2026-12-31T12:00", temperature_2m: 4.5,
        apparent_temperature: 2, relative_humidity_2m: 70,
        surface_pressure: 1008, wind_speed_10m: 12, wind_direction_10m: 90,
        wind_gusts_10m: 20, cloud_cover: 50, precipitation: 0,
        weather_code: 3, is_day: 1
      },
      hourly: {
        time: ["2026-12-31T12:00", "2026-12-31T13:00", "2026-12-31T14:00",
          "2026-12-31T15:00", "2026-12-31T16:00", "2026-12-31T17:00"],
        temperature_2m: [5, 6, 7, 8, 7, 6],
        precipitation_probability: [0, 20, 40, 35, 10, 0],
        weather_code: [0, 61, 3, 2, 1, 0],
        wind_speed_10m: [5, 6, 7, 8, 7, 6]
      },
      daily: {
        time: ["2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03", "2027-01-04"],
        temperature_2m_min: [-1, 0, 1, -2, -3],
        temperature_2m_max: [5, 6, 7, 3, 2],
        weather_code: [0, 61, 3, 2, 1],
        precipitation_probability_max: [10, 70, 30, 20, 5],
        sunrise: ["2026-12-31T07:45", "2027-01-01T07:45", "2027-01-02T07:45",
          "2027-01-03T07:45", "2027-01-04T07:45"],
        sunset: ["2026-12-31T15:30", "2027-01-01T15:30", "2027-01-02T15:30",
          "2027-01-03T15:30", "2027-01-04T15:30"]
      }
    };
  }

  function configFixture() {
    return {
      app: { name: "Test", version: "1.0" },
      location: { name: "Test", latitude: 52.2, longitude: 21.0, timezone: "Europe/Warsaw" },
      display: { temperature_unit: "celsius", wind_speed_unit: "kmh", pressure_unit: "hPa" },
      refresh: { interval_minutes: 30 },
      forecast: { days: 5, hourly_hours: 6 },
      air_quality: { enabled: true, index: "european_aqi", pollutants: ["pm2_5", "pm10"] }
    };
  }

  function localApiHour(timestamp) {
    var parts = KWSApiTime.localParts(timestamp, "Europe/Warsaw", 3600);
    return parts.year + "-" + String(parts.month).replace(/^(\d)$/, "0$1") +
      "-" + String(parts.day).replace(/^(\d)$/, "0$1") + "T" +
      String(parts.hour).replace(/^(\d)$/, "0$1") + ":00";
  }

  function testApiSuccess() {
    var oldFetch = window.fetch;
    var raw = fixture();
    window.fetch = function (url) {
      assert(url.indexOf("wind_speed_unit=kmh") !== -1, "wind speed unit missing");
      assert(url.indexOf("timezone=Europe%2FWarsaw") !== -1, "timezone missing");
      return Promise.resolve({ ok: true, json: function () { return Promise.resolve(raw); } });
    };
    return new Promise(function (resolve, reject) {
      KWSWeather.getData(KWSConfig.validate(configFixture()).config, function (error, data) {
        window.fetch = oldFetch;
        try {
          assert(!error, "weather API mock returned an error");
          assert(data.hourly.length === 6, "six-hour forecast was not mapped");
          assert(data.daily.length === 5, "five-day forecast was not mapped");
          assert(data.current.temperature === 4.5, "current temperature was not mapped");
          resolve();
        } catch (testError) { reject(testError); }
      });
    });
  }

  function testApiFailure() {
    var oldFetch = window.fetch;
    window.fetch = function () {
      return Promise.resolve({ ok: false, status: 503 });
    };
    return new Promise(function (resolve, reject) {
      KWSWeather.getData(KWSConfig.validate(configFixture()).config, function (error) {
        window.fetch = oldFetch;
        if (error) { resolve(); } else { reject(new Error("HTTP error was not surfaced")); }
      });
    });
  }

  function testWeatherNetworkError() {
    var oldFetch = window.fetch;
    window.fetch = function () { return Promise.reject(new Error("network down")); };
    return new Promise(function (resolve, reject) {
      KWSWeather.getData(KWSConfig.validate(configFixture()).config, function (error) {
        window.fetch = oldFetch;
        if (error && error.message === "network down") {
          resolve();
        } else {
          reject(new Error("weather network error was not surfaced"));
        }
      });
    });
  }

  function testWeatherTimeout() {
    var oldFetch = window.fetch;
    var oldSetTimeout = window.setTimeout;
    var oldClearTimeout = window.clearTimeout;
    window.fetch = function () {
      return new Promise(function () {});
    };
    window.setTimeout = function (callback) {
      callback();
      return 1;
    };
    return new Promise(function (resolve, reject) {
      KWSWeather.getData(KWSConfig.validate(configFixture()).config, function (error) {
        window.fetch = oldFetch;
        window.setTimeout = oldSetTimeout;
        window.clearTimeout = oldClearTimeout;
        if (error && error.message.indexOf("timed out") !== -1) {
          resolve();
        } else {
          reject(new Error("weather timeout was not surfaced"));
        }
      });
    });
  }

  function testXhrFallback() {
    var oldFetch = window.fetch;
    var oldXhr = window.XMLHttpRequest;
    function MockXhr() {}
    MockXhr.prototype.open = function (method, url) { this.url = url; };
    MockXhr.prototype.send = function () {
      this.status = 200;
      this.readyState = 4;
      this.responseText = JSON.stringify(fixture());
      this.onreadystatechange();
    };
    window.fetch = null;
    window.XMLHttpRequest = MockXhr;
    return new Promise(function (resolve, reject) {
      KWSWeather.getData(KWSConfig.validate(configFixture()).config, function (error, data) {
        window.fetch = oldFetch;
        window.XMLHttpRequest = oldXhr;
        if (error || !data || data.hourly.length !== 6) {
          reject(new Error("weather XHR fallback failed"));
        } else {
          resolve();
        }
      });
    });
  }

  function testAirApi() {
    var oldFetch = window.fetch;
    var now = new Date().getTime();
    var offset = KWSApiTime.offsetAt(now, "Europe/Warsaw", 3600);
    var time = localApiHour(now);
    window.fetch = function (url) {
      assert(url.indexOf("european_aqi,pm2_5,pm10") !== -1, "pollutant fields missing");
      return Promise.resolve({
        ok: true,
        json: function () {
          return Promise.resolve({
            timezone: "Europe/Warsaw",
            utc_offset_seconds: offset,
            hourly: { time: [time], european_aqi: [18], pm2_5: [4.1], pm10: [9.2] }
          });
        }
      });
    };
    return new Promise(function (resolve, reject) {
      KWSAirQuality.getData(KWSConfig.validate(configFixture()).config, function (error, data) {
        window.fetch = oldFetch;
        try {
          assert(!error, "air quality API mock returned an error");
          assert(data.european_aqi === 18 && data.pm2_5 === 4.1 && data.pm10 === 9.2,
            "air quality values were not mapped");
          resolve();
        } catch (testError) { reject(testError); }
      });
    });
  }

  function testAirApiFailure() {
    var oldFetch = window.fetch;
    window.fetch = function () {
      return Promise.resolve({ ok: false, status: 502 });
    };
    return new Promise(function (resolve, reject) {
      KWSAirQuality.getData(KWSConfig.validate(configFixture()).config, function (error) {
        window.fetch = oldFetch;
        if (error) { resolve(); } else { reject(new Error("air quality HTTP error was not surfaced")); }
      });
    });
  }

  function testAirNetworkError() {
    var oldFetch = window.fetch;
    window.fetch = function () { return Promise.reject(new Error("network down")); };
    return new Promise(function (resolve, reject) {
      KWSAirQuality.getData(KWSConfig.validate(configFixture()).config, function (error) {
        window.fetch = oldFetch;
        if (error && error.message === "network down") {
          resolve();
        } else {
          reject(new Error("air quality network error was not surfaced"));
        }
      });
    });
  }

  function testAirTimeout() {
    var oldFetch = window.fetch;
    var oldSetTimeout = window.setTimeout;
    var oldClearTimeout = window.clearTimeout;
    window.fetch = function () {
      return new Promise(function () {});
    };
    window.setTimeout = function (callback) {
      callback();
      return 1;
    };
    return new Promise(function (resolve, reject) {
      KWSAirQuality.getData(KWSConfig.validate(configFixture()).config, function (error) {
        window.fetch = oldFetch;
        window.setTimeout = oldSetTimeout;
        window.clearTimeout = oldClearTimeout;
        if (error && error.message.indexOf("timed out") !== -1) {
          resolve();
        } else {
          reject(new Error("air quality timeout was not surfaced"));
        }
      });
    });
  }

  function testAirXhrFallback() {
    var oldFetch = window.fetch;
    var oldXhr = window.XMLHttpRequest;
    function MockXhr() {}
    MockXhr.prototype.open = function (method, url) { this.url = url; };
    MockXhr.prototype.send = function () {
      var now = new Date().getTime();
      var response = {
        timezone: "Europe/Warsaw",
        utc_offset_seconds: KWSApiTime.offsetAt(now, "Europe/Warsaw", 3600),
        hourly: {
          time: [localApiHour(now)],
          european_aqi: [21],
          pm2_5: [5],
          pm10: [10]
        }
      };
      this.status = 200;
      this.readyState = 4;
      this.responseText = JSON.stringify(response);
      this.onreadystatechange();
    };
    window.fetch = null;
    window.XMLHttpRequest = MockXhr;
    return new Promise(function (resolve, reject) {
      KWSAirQuality.getData(KWSConfig.validate(configFixture()).config, function (error, data) {
        window.fetch = oldFetch;
        window.XMLHttpRequest = oldXhr;
        if (error || !data || data.european_aqi !== 21) {
          reject(new Error("air quality XHR fallback failed"));
        } else {
          resolve();
        }
      });
    });
  }

  function testCache() {
    var values = {};
    var storage = {
      setItem: function (key, value) { values[key] = value; },
      getItem: function (key) { return values[key] || null; }
    };
    var cache = KWSCache.create(storage, "test-");
    assert(cache.save("weather", { current: { temperature: 1 } }, 123), "cache save failed");
    assert(cache.save("air", { european_aqi: 22 }, 124), "air cache save failed");
    assert(cache.read("weather").saved_at === 123, "cache timestamp was not retained");
    assert(KWSCache.create(storage, "test-").read("weather").saved_at === 123,
      "cache did not survive a new module instance");
    assert(cache.read("air").data.european_aqi === 22, "independent air cache read failed");
    values["test-broken"] = "{";
    assert(cache.read("broken") === null, "corrupt cache was not rejected");
    values["test-invalid-time"] = JSON.stringify({ data: {}, saved_at: "invalid" });
    assert(cache.read("invalid-time") === null, "invalid cache timestamp was accepted");
  }

  function testDashboardMarkup() {
    return new Promise(function (resolve, reject) {
      var request = new XMLHttpRequest();
      request.open("GET", "../index.html", true);
      request.onreadystatechange = function () {
        if (request.readyState !== 4) { return; }
        try {
          assert(request.status === 200, "dashboard HTML could not be loaded");
          var requiredIds = [
            "location-name", "date", "clock", "last-update", "temperature",
            "feels-like", "condition", "humidity", "pressure", "wind-speed",
            "wind-direction", "wind-gusts", "cloud-cover", "hourly-list",
            "daily-list", "aqi-value", "aqi-category", "pm25-value", "pm10-value",
            "sunrise", "sunset", "connection-status", "weather-age", "air-age"
          ];
          var i;
          for (i = 0; i < requiredIds.length; i += 1) {
            assert(request.responseText.indexOf('id="' + requiredIds[i] + '"') !== -1,
              "dashboard section missing: " + requiredIds[i]);
          }
          resolve();
        } catch (error) { reject(error); }
      };
      request.onerror = function () { reject(new Error("dashboard HTML request failed")); };
      request.send();
    });
  }

  function testConfigFile() {
    return new Promise(function (resolve, reject) {
      var request = new XMLHttpRequest();
      request.open("GET", "../config.json", true);
      request.onreadystatechange = function () {
        var result;
        if (request.readyState !== 4) { return; }
        if (request.status !== 200) {
          reject(new Error("project config could not be loaded"));
          return;
        }
        try {
          result = KWSConfig.validate(JSON.parse(request.responseText));
          assert(result.valid, "project config did not validate");
          assert(result.config.location.latitude === 52.2401 &&
            result.config.location.longitude === 21.080677, "configured coordinates changed");
          resolve();
        } catch (error) { reject(error); }
      };
      request.onerror = function () { reject(new Error("project config request failed")); };
      request.send();
    });
  }

  function testConfigXhrFallback() {
    var oldFetch = window.fetch;
    var oldXhr = window.XMLHttpRequest;
    function MockXhr() {}
    MockXhr.prototype.open = function (method, url) { this.url = url; };
    MockXhr.prototype.send = function () {
      this.status = 200;
      this.readyState = 4;
      this.responseText = JSON.stringify(configFixture());
      this.onreadystatechange();
    };
    window.fetch = null;
    window.XMLHttpRequest = MockXhr;
    return new Promise(function (resolve, reject) {
      KWSConfig.load(function (error, result) {
        window.fetch = oldFetch;
        window.XMLHttpRequest = oldXhr;
        if (error || !result || !result.valid) {
          reject(new Error("config XHR fallback failed"));
        } else {
          resolve();
        }
      });
    });
  }

  var tests = [
    {
      name: "Konfiguracja i kontrola współrzędnych",
      run: function () {
        var valid = KWSConfig.validate(configFixture());
        var invalid = configFixture();
        assert(valid.valid, "valid configuration was rejected");
        invalid.location.latitude = 91;
        assert(!KWSConfig.validate(invalid).valid, "invalid latitude was accepted");
        invalid = configFixture();
        invalid.refresh.interval_minutes = 0;
        assert(!KWSConfig.validate(invalid).valid, "zero refresh interval was accepted");
        invalid = configFixture();
        invalid.location.longitude = -181;
        assert(!KWSConfig.validate(invalid).valid, "invalid longitude was accepted");
        invalid = configFixture();
        invalid.display.temperature_unit = "fahrenheit";
        assert(!KWSConfig.validate(invalid).valid, "unsupported units were accepted");
        return true;
      }
    },
    {
      name: "Czas API niezależny od strefy hosta i DST Warszawy",
      run: function () {
        var spring = KWSApiTime.parseSeries([
          "2026-03-29T01:00", "2026-03-29T03:00"
        ], "Europe/Warsaw", 7200);
        var autumn = KWSApiTime.parseSeries([
          "2026-10-25T01:00", "2026-10-25T02:00",
          "2026-10-25T02:00", "2026-10-25T03:00"
        ], "Europe/Warsaw", 3600);
        var firstTwo = KWSApiTime.parseLocal(
          "2026-10-25T02:00", "Europe/Warsaw", 7200, null, true
        );
        var secondTwo = KWSApiTime.parseLocal(
          "2026-10-25T02:00", "Europe/Warsaw", 3600, null, true
        );
        var local = KWSApiTime.localParts(
          Date.UTC(2026, 2, 29, 1, 30), "Europe/Warsaw", 3600
        );
        assert(KWSApiTime.wallEpoch("2026-03-29T02:30") ===
          Date.UTC(2026, 2, 29, 2, 30), "wall time depends on host timezone");
        assert(spring[0] === Date.UTC(2026, 2, 29, 0) &&
          spring[1] === Date.UTC(2026, 2, 29, 1), "spring DST jump was mapped incorrectly");
        assert(autumn[0] === Date.UTC(2026, 9, 24, 23) &&
          autumn[1] === Date.UTC(2026, 9, 25, 0) &&
          autumn[2] === Date.UTC(2026, 9, 25, 1) &&
          autumn[3] === Date.UTC(2026, 9, 25, 2), "repeated autumn hour was not disambiguated");
        assert(firstTwo !== secondTwo && secondTwo - firstTwo === 3600000,
          "ambiguous local hour did not respect API UTC offset");
        assert(local.hour === 3 && local.minute === 30,
          "Warsaw daylight offset was not applied");
        return true;
      }
    },
    {
      name: "Wybór właściwej godziny podczas zmiany czasu",
      run: function () {
        var raw = fixture();
        var hourlyTimes = [
          "2026-10-25T01:00", "2026-10-25T02:00", "2026-10-25T02:00",
          "2026-10-25T03:00", "2026-10-25T04:00", "2026-10-25T05:00",
          "2026-10-25T06:00", "2026-10-25T07:00"
        ];
        var weatherData;
        var airData;
        raw.current.time = "2026-10-25T02:00";
        raw.utc_offset_seconds = 3600;
        raw.hourly.time = hourlyTimes;
        raw.hourly.temperature_2m = [10, 20, 30, 40, 50, 60, 70, 80];
        raw.hourly.precipitation_probability = [0, 0, 0, 0, 0, 0, 0, 0];
        raw.hourly.weather_code = [0, 0, 0, 0, 0, 0, 0, 0];
        raw.hourly.wind_speed_10m = [1, 1, 1, 1, 1, 1, 1, 1];
        weatherData = KWSWeather.mapData(raw, 6, 5);
        assert(weatherData.hourly[0].temperature === 30,
          "weather selected the first (summer-time) duplicate hour");
        airData = KWSAirQuality.mapData({
          timezone: "Europe/Warsaw",
          utc_offset_seconds: 3600,
          hourly: {
            time: ["2026-10-25T01:00", "2026-10-25T02:00",
              "2026-10-25T02:00", "2026-10-25T03:00"],
            european_aqi: [10, 20, 30, 40],
            pm2_5: [1, 2, 3, 4],
            pm10: [5, 6, 7, 8]
          }
        }, Date.UTC(2026, 9, 25, 1, 30));
        assert(airData.european_aqi === 30,
          "air quality selected the wrong repeated local hour");
        return true;
      }
    },
    { name: "Odczyt config.json i zachowanie współrzędnych", run: testConfigFile },
    { name: "Fallback XMLHttpRequest konfiguracji", run: testConfigXhrFallback },
    {
      name: "Mapowanie pogody, prognoz i brakujących danych",
      run: function () {
        var data = KWSWeather.mapData(fixture(), 6, 5, 123);
        assert(data.current.pressure === 1008, "pressure was not mapped");
        assert(data.hourly[1].description === "Deszcz", "weather code was not interpreted");
        assert(data.daily[0].sunrise === "2026-12-31T07:45", "sunrise was not mapped");
        var missingOptional = fixture();
        var missingHour = fixture();
        var missingDay = fixture();
        var badAir = {
          timezone: "Europe/Warsaw",
          utc_offset_seconds: 3600,
          hourly: {
            time: ["2026-12-31T12:00"],
            european_aqi: [42],
            pm2_5: [null],
            pm10: [14]
          }
        };
        missingOptional.current.relative_humidity_2m = null;
        assert(KWSWeather.mapData(missingOptional, 6, 5).current.humidity === null,
          "missing optional current value was not preserved as null");
        assert(KWSWeather.describeCode(777) === "Brak opisu", "unknown code was not handled");
        missingHour.hourly.temperature_2m[2] = null;
        missingDay.daily.temperature_2m_max[2] = null;
        try {
          KWSWeather.mapData(missingHour, 6, 5);
          throw new Error("missing hourly temperature was accepted");
        } catch (error) {
          assert(error.message !== "missing hourly temperature was accepted", error.message);
        }
        try {
          KWSWeather.mapData(missingDay, 6, 5);
          throw new Error("missing daily temperature was accepted");
        } catch (error) {
          assert(error.message !== "missing daily temperature was accepted", error.message);
        }
        missingHour = fixture();
        missingHour.hourly.time[2] = "not-a-time";
        try {
          KWSWeather.mapData(missingHour, 6, 5);
          throw new Error("invalid hourly timestamp was accepted");
        } catch (error) {
          assert(error.message !== "invalid hourly timestamp was accepted", error.message);
        }
        try {
          KWSAirQuality.mapData(badAir, Date.UTC(2026, 11, 31, 11, 30));
          throw new Error("missing PM data was accepted");
        } catch (error) {
          assert(error.message !== "missing PM data was accepted", error.message);
        }
        try {
          KWSWeather.mapData({ current: {}, hourly: {}, daily: {} }, 6, 5);
          throw new Error("incomplete weather data was accepted");
        } catch (error) {
          assert(error.message !== "incomplete weather data was accepted", error.message);
        }
        return true;
      }
    },
    {
      name: "Kategorie European AQI i PM",
      run: function () {
        assert(KWSAirQuality.category(19) === "Dobra", "AQI 19 category incorrect");
        assert(KWSAirQuality.category(20) === "Zadowalająca", "AQI 20 boundary overlaps");
        assert(KWSAirQuality.category(40) === "Umiarkowana", "AQI 40 boundary overlaps");
        assert(KWSAirQuality.category(60) === "Zła", "AQI 60 boundary overlaps");
        assert(KWSAirQuality.category(80) === "Bardzo zła", "AQI 80 boundary overlaps");
        assert(KWSAirQuality.category(101) === "Ekstremalnie zła", "AQI >100 incorrect");
        var air = KWSAirQuality.mapData({
          timezone: "Europe/Warsaw",
          utc_offset_seconds: 3600,
          hourly: {
            time: ["2026-12-31T12:00"], european_aqi: [42], pm2_5: [8.4], pm10: [14]
          }
        }, Date.UTC(2026, 11, 31, 11, 30));
        assert(air.pm2_5 === 8.4 && air.pm10 === 14, "PM values not mapped");
        return true;
      }
    },
    { name: "Pobieranie pogody (mock API)", run: testApiSuccess },
    { name: "Obsługa błędu HTTP API", run: testApiFailure },
    { name: "Obsługa błędu sieci Weather API", run: testWeatherNetworkError },
    { name: "Timeout Weather API", run: testWeatherTimeout },
    { name: "Fallback XMLHttpRequest pogody", run: testXhrFallback },
    { name: "Pobieranie AQI i PM (mock API)", run: testAirApi },
    { name: "Obsługa błędu HTTP jakości powietrza", run: testAirApiFailure },
    { name: "Obsługa błędu sieci Air Quality API", run: testAirNetworkError },
    { name: "Timeout Air Quality API", run: testAirTimeout },
    { name: "Fallback XMLHttpRequest jakości powietrza", run: testAirXhrFallback },
    {
      name: "Zapis i odczyt cache",
      run: function () { testCache(); return true; }
    },
    {
      name: "Automatyczne odświeżanie co 30 minut",
      run: function () {
        var called = false;
        var host = {
          setInterval: function (callback, delay) {
            called = callback === testRefresh && delay === 1800000;
            return 7;
          }
        };
        function testRefresh() {}
        KWSApp.scheduleRefresh(testRefresh, 30, host);
        assert(called, "refresh interval was not set to 30 minutes");
        return true;
      }
    },
    { name: "Obecność sekcji dashboardu", run: testDashboardMarkup }
  ];

  var current = 0;
  var passed = 0;
  var results = document.getElementById("results");
  var summary = document.getElementById("summary");

  function record(name, error) {
    var item = document.createElement("li");
    item.className = error ? "fail" : "pass";
    item.textContent = (error ? "BŁĄD — " : "OK — ") + name +
      (error ? ": " + error.message : "");
    results.appendChild(item);
    if (!error) { passed += 1; }
    current += 1;
    next();
  }

  function next() {
    var result;
    if (current >= tests.length) {
      summary.textContent = passed + " / " + tests.length + " testów zakończonych powodzeniem.";
      return;
    }
    try {
      result = tests[current].run();
      if (result && typeof result.then === "function") {
        result.then(function () { record(tests[current].name, null); },
          function (error) { record(tests[current].name, error); });
      } else {
        record(tests[current].name, null);
      }
    } catch (error) {
      record(tests[current].name, error);
    }
  }

  next();
}());
