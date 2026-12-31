(function () {
  "use strict";

  function assert(condition, message) {
    if (!condition) { throw new Error(message); }
  }

  function fixture() {
    return {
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

  function testAirApi() {
    var oldFetch = window.fetch;
    var now = new Date();
    var time = now.getFullYear() + "-" + String(now.getMonth() + 1).replace(/^(\d)$/, "0$1") +
      "-" + String(now.getDate()).replace(/^(\d)$/, "0$1") + "T" +
      String(now.getHours()).replace(/^(\d)$/, "0$1") + ":00";
    window.fetch = function (url) {
      assert(url.indexOf("european_aqi,pm2_5,pm10") !== -1, "pollutant fields missing");
      return Promise.resolve({
        ok: true,
        json: function () {
          return Promise.resolve({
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

  function testCache() {
    var values = {};
    var storage = {
      setItem: function (key, value) { values[key] = value; },
      getItem: function (key) { return values[key] || null; }
    };
    var cache = KWSCache.create(storage, "test-");
    assert(cache.save("weather", { current: { temperature: 1 } }, 123), "cache save failed");
    assert(cache.read("weather").saved_at === 123, "cache timestamp was not retained");
    values["test-broken"] = "{";
    assert(cache.read("broken") === null, "corrupt cache was not rejected");
  }

  function testDashboardMarkup() {
    return new Promise(function (resolve, reject) {
      var request = new XMLHttpRequest();
      request.open("GET", "../index.html", true);
      request.onreadystatechange = function () {
        if (request.readyState !== 4) { return; }
        try {
          assert(request.status === 200, "dashboard HTML could not be loaded");
          assert(request.responseText.indexOf('id="temperature"') !== -1, "current conditions missing");
          assert(request.responseText.indexOf('id="hourly-list"') !== -1, "hourly forecast missing");
          assert(request.responseText.indexOf('id="daily-list"') !== -1, "daily forecast missing");
          assert(request.responseText.indexOf('id="pm25-value"') !== -1, "air quality missing");
          resolve();
        } catch (error) { reject(error); }
      };
      request.onerror = function () { reject(new Error("dashboard HTML request failed")); };
      request.send();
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
        return true;
      }
    },
    {
      name: "Mapowanie pogody, prognoz i brakujących danych",
      run: function () {
        var data = KWSWeather.mapData(fixture(), 6, 5, 123);
        assert(data.current.pressure === 1008, "pressure was not mapped");
        assert(data.hourly[1].description === "Deszcz", "weather code was not interpreted");
        assert(data.daily[0].sunrise === "2026-12-31T07:45", "sunrise was not mapped");
        assert(KWSWeather.mapData(fixture(), 6, 5).current.humidity === 70, "humidity missing");
        assert(KWSWeather.describeCode(777) === "Brak opisu", "unknown code was not handled");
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
          hourly: {
            time: ["2026-12-31T12:00"], european_aqi: [42], pm2_5: [8.4], pm10: [14]
          }
        }, new Date(2026, 11, 31, 12, 30).getTime());
        assert(air.pm2_5 === 8.4 && air.pm10 === 14, "PM values not mapped");
        return true;
      }
    },
    { name: "Pobieranie pogody (mock API)", run: testApiSuccess },
    { name: "Obsługa błędu HTTP API", run: testApiFailure },
    { name: "Pobieranie AQI i PM (mock API)", run: testAirApi },
    { name: "Obsługa błędu HTTP jakości powietrza", run: testAirApiFailure },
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
