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
        wind_speed_10m: [5, 6, 7, 8, 7, 6],
        wind_gusts_10m: [8, 12, 14, 16, 13, 10],
        uv_index: [1, 1, 2, 2, 1, 0]
      },
      daily: {
        time: ["2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03", "2027-01-04"],
        temperature_2m_min: [-1, 0, 1, -2, -3],
        temperature_2m_max: [5, 6, 7, 3, 2],
        weather_code: [0, 61, 3, 2, 1],
        precipitation_probability_max: [10, 70, 30, 20, 5],
        uv_index_max: [1, 2, 2, 3, 2],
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
      location: {
        name: "Test", city: "Warszawa", country: "Polska",
        latitude: 52.2, longitude: 21.0, timezone: "Europe/Warsaw"
      },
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

  function storageFixture() {
    var values = {};
    return {
      values: values,
      getItem: function (key) {
        return Object.prototype.hasOwnProperty.call(values, key) ? values[key] : null;
      },
      setItem: function (key, value) { values[key] = String(value); },
      removeItem: function (key) { delete values[key]; }
    };
  }

  function cachedWeather(temperature) {
    var hourly = [];
    var daily = [];
    var i;
    for (i = 0; i < 6; i += 1) {
      hourly.push({
        time: "2026-12-31T" + (12 + i) + ":00",
        temperature: temperature + i,
        precipitation_probability: 0,
        description: "Test"
      });
    }
    for (i = 0; i < 5; i += 1) {
      daily.push({
        date: "2026-12-" + (31 - i),
        temperature_min: temperature - i,
        temperature_max: temperature + i,
        precipitation_probability: 0,
        description: "Test"
      });
    }
    return {
      current: {
        temperature: temperature, apparent_temperature: temperature,
        humidity: 50, pressure: 1000, wind_speed: 4, wind_direction: 90,
        wind_gusts: 8, cloud_cover: 20, description: "Test"
      },
      hourly: hourly,
      daily: daily
    };
  }

  function testLocationDefaultAndMissing() {
    var config = configFixture();
    var store = storageFixture();
    var location = KWSLocation.create(store, config.location).getCurrent();
    assert(location.source === "default", "missing saved location did not use default");
    assert(location.latitude === config.location.latitude &&
      location.longitude === config.location.longitude, "default coordinates were not used");
    assert(location.name === "Test", "default name was not used");
  }

  function testLocationSaveAndRead() {
    var store = storageFixture();
    var locationStore = KWSLocation.create(store, configFixture().location);
    var restartedStore;
    var selected = {
      latitude: 52.25, longitude: 21.1, name: "Mazowieckie, Polska"
    };
    assert(locationStore.save(selected, "geocoding"), "valid location was not saved");
    assert(store.getItem("kws-v1-location-source") === "geocoding",
      "location source was not saved");
    assert(locationStore.getCurrent().latitude === selected.latitude &&
      locationStore.getCurrent().longitude === selected.longitude,
      "saved coordinates were not read");
    assert(locationStore.getCurrent().name === selected.name,
      "saved display name was not read");
    restartedStore = KWSLocation.create(store, configFixture().location).getCurrent();
    assert(restartedStore.latitude === selected.latitude &&
      restartedStore.longitude === selected.longitude && restartedStore.source === "geocoding",
      "saved location did not survive reinitialization");
    assert(Object.keys(JSON.parse(store.getItem("kws-v1-location"))).length === 3,
      "unexpected data was persisted with location coordinates");
  }

  function testCorruptLocationFallback() {
    var store = storageFixture();
    var fallback = configFixture().location;
    store.setItem("kws-v1-location", "{");
    store.setItem("kws-v1-location-source", "geocoding");
    var current = KWSLocation.create(store, fallback).getCurrent();
    assert(current.source === "default" && current.latitude === fallback.latitude &&
      current.longitude === fallback.longitude, "corrupt saved location did not fall back");
  }

  function testGeocodingSuccess() {
    var oldFetch = window.fetch;
    var capturedUrl = "";
    window.fetch = function (url) {
      capturedUrl = url;
      return Promise.resolve({
        ok: true,
        json: function () {
          return Promise.resolve({
            results: [{
              name: "Łódź", latitude: 51.7592, longitude: 19.456,
              admin1: "Łódzkie", country: "Polska"
            }]
          });
        }
      });
    };
    return new Promise(function (resolve, reject) {
      KWSGeocoding.search("Łódź", function (error, results) {
        window.fetch = oldFetch;
        try {
          assert(!error && results.length === 1, "geocoding result was not returned");
          assert(capturedUrl.indexOf("%C5%81%C3%B3d%C5%BA") !== -1,
            "Polish characters were not URL-encoded");
          assert(capturedUrl.indexOf("countryCode=PL") !== -1,
            "geocoding was not restricted to Poland");
          assert(results[0].latitude === 51.7592, "geocoding coordinates were not mapped");
          resolve();
        } catch (testError) { reject(testError); }
      });
    });
  }

  function testGeocodingNoResults() {
    var oldFetch = window.fetch;
    window.fetch = function () {
      return Promise.resolve({ ok: true, json: function () {
        return Promise.resolve({ results: [] });
      } });
    };
    return new Promise(function (resolve, reject) {
      KWSGeocoding.search("Nieznane miejsce", function (error, results) {
        window.fetch = oldFetch;
        if (!error && results.length === 0) {
          resolve();
        } else {
          reject(new Error("empty geocoding response was not handled"));
        }
      });
    });
  }

  function testGeocodingMultipleResults() {
    var oldFetch = window.fetch;
    window.fetch = function () {
      return Promise.resolve({ ok: true, json: function () {
        return Promise.resolve({
          results: [
            { name: "Warszawa", latitude: 52.23, longitude: 21.0, country: "Polska" },
            { name: "Warszawa", latitude: 52.24, longitude: 21.1, country: "Polska" },
            { name: "Błędny wynik", latitude: 200, longitude: 0 }
          ]
        });
      } });
    };
    return new Promise(function (resolve, reject) {
      KWSGeocoding.search("Warszawa", function (error, results) {
        window.fetch = oldFetch;
        if (!error && results.length === 2) {
          resolve();
        } else {
          reject(new Error("multiple geocoding results were not selectable"));
        }
      });
    });
  }

  function testGeocodingDuplicateRequest() {
    var oldFetch = window.fetch;
    var calls = 0;
    var resolveFetch;
    var duplicateError = null;
    window.fetch = function () {
      calls += 1;
      return new Promise(function (resolve) { resolveFetch = resolve; });
    };
    return new Promise(function (resolve, reject) {
      KWSGeocoding.search("Warszawa", function (error) {
        window.fetch = oldFetch;
        if (error || calls !== 1 || !duplicateError) {
          reject(new Error("duplicate geocoding request was sent"));
        } else {
          resolve();
        }
      });
      KWSGeocoding.search("Warszawa", function (error) {
        duplicateError = error;
      });
      resolveFetch({
        ok: true,
        json: function () { return Promise.resolve({ results: [] }); }
      });
    });
  }

  function testGeocodingNetworkError() {
    var oldFetch = window.fetch;
    window.fetch = function () { return Promise.reject(new Error("network down")); };
    return new Promise(function (resolve, reject) {
      KWSGeocoding.search("Warszawa", function (error) {
        window.fetch = oldFetch;
        if (error) { resolve(); } else { reject(new Error("geocoding network error was hidden")); }
      });
    });
  }

  function testGeocodingHttpError() {
    var oldFetch = window.fetch;
    window.fetch = function () {
      return Promise.resolve({ ok: false, status: 400 });
    };
    return new Promise(function (resolve, reject) {
      KWSGeocoding.search("Warszawa", function (error) {
        window.fetch = oldFetch;
        if (error) { resolve(); } else { reject(new Error("geocoding HTTP error was hidden")); }
      });
    });
  }

  function testGeocodingTimeout() {
    var oldFetch = window.fetch;
    var oldSetTimeout = window.setTimeout;
    var oldClearTimeout = window.clearTimeout;
    var fetchCalled = false;
    window.fetch = function () {
      fetchCalled = true;
      return new Promise(function () {});
    };
    window.setTimeout = function (callback) {
      callback();
      return 1;
    };
    return new Promise(function (resolve, reject) {
      KWSGeocoding.search("Warszawa", function (error) {
        window.fetch = oldFetch;
        window.setTimeout = oldSetTimeout;
        window.clearTimeout = oldClearTimeout;
        if (error && !fetchCalled) {
          resolve();
        } else {
          reject(new Error("geocoding timeout was not enforced"));
        }
      });
    });
  }

  function testGeocodingXhrFallback() {
    var oldFetch = window.fetch;
    var oldXhr = window.XMLHttpRequest;
    function MockXhr() {}
    MockXhr.prototype.open = function (method, url) { this.url = url; };
    MockXhr.prototype.send = function () {
      this.status = 200;
      this.readyState = 4;
      this.responseText = JSON.stringify({
        results: [{ name: "Warszawa", latitude: 52.23, longitude: 21.0 }]
      });
      this.onreadystatechange();
    };
    window.fetch = null;
    window.XMLHttpRequest = MockXhr;
    return new Promise(function (resolve, reject) {
      KWSGeocoding.search("Warszawa", function (error, results) {
        window.fetch = oldFetch;
        window.XMLHttpRequest = oldXhr;
        if (!error && results.length === 1) {
          resolve();
        } else {
          reject(new Error("geocoding XHR fallback failed"));
        }
      });
    });
  }

  function testLocationResetAndCacheScope() {
    var store = storageFixture();
    var defaultLocation = configFixture().location;
    var locationStore = KWSLocation.create(store, defaultLocation);
    var custom = {
      latitude: 52.25, longitude: 21.1, name: "Mazowieckie, Polska"
    };
    assert(locationStore.save(custom, "geocoding"), "custom location could not be saved");
    assert(locationStore.cacheName("weather", custom) !==
      locationStore.cacheName("weather", defaultLocation),
      "different locations share the same weather cache key");
    assert(locationStore.cacheName("air", custom) !==
      locationStore.cacheName("air", defaultLocation),
      "different locations share the same air cache key");
    assert(locationStore.reset(), "location reset failed");
    assert(locationStore.getCurrent().source === "default",
      "reset did not return to default location");
    assert(store.getItem("kws-v1-location") === null &&
      store.getItem("kws-v1-location-source") === null,
      "reset did not remove the custom location");
  }

  function testLocationPrivacy() {
    var oldFetch = window.fetch;
    var oldLog = window.console.log;
    var oldWarn = window.console.warn;
    var oldError = window.console.error;
    var storage = storageFixture();
    var locationStore = KWSLocation.create(storage, configFixture().location);
    var query = "Warszawa centrum";
    var logCalls = 0;
    window.console.log = function () { logCalls += 1; };
    window.console.warn = function () { logCalls += 1; };
    window.console.error = function () { logCalls += 1; };
    window.fetch = function () {
      return Promise.resolve({ ok: false, status: 503 });
    };
    return new Promise(function (resolve, reject) {
      KWSGeocoding.search(query, function (error) {
        var saved;
        window.fetch = oldFetch;
        window.console.log = oldLog;
        window.console.warn = oldWarn;
        window.console.error = oldError;
        try {
          assert(error && error.message.indexOf(query) === -1,
            "geocoding diagnostic included the submitted query");
          assert(logCalls === 0, "geocoding wrote a diagnostic to the console");
          assert(locationStore.save({
            latitude: 52.25, longitude: 21.1, name: "Mazowieckie, Polska"
          }, "geocoding"), "privacy fixture location could not be saved");
          saved = JSON.stringify(storage.values);
          assert(saved.indexOf(query) === -1, "submitted query was persisted");
          resolve();
        } catch (testError) { reject(testError); }
      });
    });
  }

  function testLocationAppRefreshAndCache() {
    var originalWeather = KWSWeather.getData;
    var originalAir = KWSAirQuality.getData;
    var originalLoad = KWSConfig.load;
    var storage = storageFixture();
    var config = configFixture();
    var defaultLocation;
    var locationStore;
    var cache;
    var weatherRequests = [];
    var airRequests = [];
    var custom = {
      latitude: 52.26, longitude: 21.12, name: "Mazowieckie, Polska"
    };
    var oldWeather = cachedWeather(11);
    var oldAir = { european_aqi: 22, category: "Zadowalająca", pm2_5: 5, pm10: 10 };
    config.location.name = "Praga-Południe";
    config.location.latitude = 52.244562;
    config.location.longitude = 21.083991;
    config.refresh.interval_minutes = 1440;
    defaultLocation = config.location;
    locationStore = KWSLocation.create(storage, defaultLocation);
    cache = KWSCache.create(storage, "kws-v1-");
    cache.save(locationStore.cacheName("weather", defaultLocation), oldWeather, 1000);
    cache.save(locationStore.cacheName("air", defaultLocation), oldAir, 1000);
    KWSWeather.getData = function (requestConfig, callback) {
      weatherRequests.push({ config: requestConfig, callback: callback });
    };
    KWSAirQuality.getData = function (requestConfig, callback) {
      airRequests.push({ config: requestConfig, callback: callback });
    };
    KWSConfig.load = function (callback) {
      callback(null, KWSConfig.validate(config));
    };
    try {
      KWSApp.initialize(config, storage);
      assert(document.getElementById("temperature").textContent === "11°",
        "default-location cache was not loaded");
      assert(document.getElementById("connection-status").textContent.indexOf(
        "Pogoda: cache (odświeżanie)") !== -1,
        "cached weather was not distinguished while refreshing");
      assert(weatherRequests.length === 1 && airRequests.length === 1,
        "startup did not refresh both APIs");
      assert(KWSApp.selectLocation(custom), "custom location selection failed");
      assert(weatherRequests.length === 2 && airRequests.length === 2,
        "location change did not refresh both APIs");
      assert(weatherRequests[1].config.location.latitude === custom.latitude &&
        weatherRequests[1].config.location.longitude === custom.longitude &&
        airRequests[1].config.location.latitude === custom.latitude &&
        airRequests[1].config.location.longitude === custom.longitude,
        "weather and air quality did not use the same new coordinates");
      weatherRequests[0].callback(null, cachedWeather(99));
      airRequests[0].callback(null, {
        european_aqi: 99, category: "Test", pm2_5: 9, pm10: 19
      });
      assert(document.getElementById("temperature").textContent === "—",
        "old-location response or cache was shown for the new location");
      weatherRequests[1].callback(new Error("offline"));
      airRequests[1].callback(new Error("offline"));
      assert(document.getElementById("condition").textContent ===
        "Dane pogodowe niedostępne",
        "weather failure without cache was not shown clearly");
      assert(document.getElementById("connection-status").textContent.indexOf(
        "Pogoda: błąd pobierania") !== -1,
        "weather failure status was not shown");
      assert(document.getElementById("aqi-category").textContent === "Dane niedostępne",
        "new location incorrectly retained old air-quality cache");
      assert(KWSApp.resetLocation(), "app-level location reset failed");
      assert(weatherRequests.length === 3 && airRequests.length === 3,
        "reset did not refresh both APIs");
      assert(weatherRequests[2].config.location.latitude === defaultLocation.latitude &&
        airRequests[2].config.location.longitude === defaultLocation.longitude,
        "reset did not use the shared default coordinates");
      weatherRequests[2].callback(new Error("offline"));
      airRequests[2].callback(new Error("offline"));
      return true;
    } finally {
      KWSWeather.getData = originalWeather;
      KWSAirQuality.getData = originalAir;
      KWSConfig.load = originalLoad;
    }
  }

  function testWeatherDisplayStates() {
    var originalWeather = KWSWeather.getData;
    var originalAir = KWSAirQuality.getData;
    var storage = storageFixture();
    var config = configFixture();
    var cachedStorage;
    var cachedConfig;
    var cachedLocation;
    var weatherRequests = [];
    var airRequests = [];
    config.refresh.interval_minutes = 1440;
    KWSWeather.getData = function (requestConfig, callback) {
      weatherRequests.push(callback);
    };
    KWSAirQuality.getData = function (requestConfig, callback) {
      airRequests.push(callback);
    };
    try {
      KWSApp.initialize(config, storage);
      assert(document.getElementById("condition").textContent === "Pobieranie pogody…",
        "loading state was not shown");
      assert(document.getElementById("connection-status").textContent.indexOf(
        "Pogoda: pobieranie") !== -1,
        "loading status was not shown");
      weatherRequests[0](new Error("offline"));
      airRequests[0](new Error("offline"));
      assert(document.getElementById("condition").textContent ===
        "Dane pogodowe niedostępne",
        "failed weather request was not distinguished from loading");

      KWSApp.refresh();
      assert(document.getElementById("condition").textContent === "Pobieranie pogody…",
        "retry did not return to the loading state");
      weatherRequests[1](null, cachedWeather(7));
      airRequests[1](null, {
        european_aqi: 22, category: "Zadowalająca", pm2_5: 5, pm10: 10
      });
      assert(document.getElementById("connection-status").textContent.indexOf(
        "Pogoda: online") !== -1,
        "successfully loaded weather was not distinguished");

      cachedStorage = storageFixture();
      cachedConfig = configFixture();
      cachedLocation = KWSLocation.create(cachedStorage, cachedConfig.location).getCurrent();
      KWSCache.create(cachedStorage, "kws-v1-").save(
        KWSLocation.create(cachedStorage, cachedConfig.location).cacheName(
          "weather", cachedLocation
        ),
        cachedWeather(9),
        new Date().getTime()
      );
      KWSApp.initialize(cachedConfig, cachedStorage);
      assert(document.getElementById("connection-status").textContent.indexOf(
        "Pogoda: cache (odświeżanie)") !== -1,
        "cached data was not identified during refresh");
      weatherRequests[2](new Error("offline"));
      airRequests[2](new Error("offline"));
      assert(document.getElementById("connection-status").textContent.indexOf(
        "Pogoda: cache (offline)") !== -1,
        "cached data was not identified after refresh failure");
      return true;
    } finally {
      KWSWeather.getData = originalWeather;
      KWSAirQuality.getData = originalAir;
    }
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
          assert(data.hourly[1].wind_gusts === 12 && data.hourly[1].uv_index === 1,
            "hourly gust or UV data was not mapped");
          assert(data.daily[0].uv_index_max === 1, "daily maximum UV was not mapped");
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

  function testWeatherSymbols() {
    assert(KWSApp.weatherSymbol(0, 1) === "☀", "day clear icon incorrect");
    assert(KWSApp.weatherSymbol(0, 0) === "☾", "night clear icon incorrect");
    assert(KWSApp.weatherSymbol(3, 1) === "☁", "overcast icon incorrect");
    assert(KWSApp.weatherSymbol(61, 1) === "☂", "rain icon incorrect");
    assert(KWSApp.weatherSymbol(71, 1) === "❄", "snow icon incorrect");
    assert(KWSApp.weatherSymbol(95, 1) === "⚡", "thunderstorm icon incorrect");
    assert(KWSApp.weatherSymbol(777, 1) === "·", "unknown code fallback incorrect");
  }

  function testRecommendationsSafetyAndMissingData() {
    var weather = KWSWeather.mapData(fixture(), 6, 5);
    var air = {
      european_aqi: 18,
      category: "Dobra",
      pm2_5: 4,
      pm10: 8
    };
    var recommendation = KWSRecommendations.evaluate(weather, air);
    var blockedWeather;
    var blocked;
    var timeChangeWeather;
    var limitedOutdoor;
    var incomplete = {
      current: { temperature: null, apparent_temperature: null },
      hourly: [],
      daily: []
    };
    var noScore = KWSRecommendations.evaluate(incomplete, null);

    assert(typeof recommendation.running.score === "number" &&
      recommendation.running.score >= 0 && recommendation.running.score <= 100,
      "complete weather did not produce a bounded running score");
    assert(!recommendation.running.blocked,
      "ordinary weather incorrectly triggered a safety override");
    assert(recommendation.outfit.items.indexOf("kurtka") !== -1,
      "cold conditions did not recommend a jacket");

    timeChangeWeather = KWSWeather.mapData(fixture(), 6, 5);
    timeChangeWeather.hourly = [
      { time: "2026-12-31T09:00", temperature: 3 },
      { time: "2026-12-31T11:00", temperature: 4 },
      { time: "2026-12-31T13:00", temperature: 8 },
      { time: "2026-12-31T15:00", temperature: 10 }
    ];
    assert(KWSRecommendations.evaluate(timeChangeWeather, air)
      .outfit.temperatureChange.indexOf("cieplej niż rano") !== -1,
      "morning-to-afternoon temperature difference was not surfaced");

    limitedOutdoor = KWSRecommendations.evaluate(weather, null).outdoor;
    assert(limitedOutdoor.category === "Ocena ograniczona" &&
      limitedOutdoor.warning.indexOf("jakości powietrza") !== -1,
      "missing air quality was presented as a complete outdoor assessment");

    blockedWeather = KWSWeather.mapData(fixture(), 6, 5);
    blockedWeather.current.weather_code = 95;
    blocked = KWSRecommendations.evaluate(blockedWeather, air);
    assert(blocked.running.blocked && blocked.running.score === 0 &&
      blocked.running.category === "Niekorzystne",
      "thunderstorm did not override the positive score");

    blocked = KWSRecommendations.evaluate(weather, {
      european_aqi: 80,
      category: "Bardzo zła",
      pm2_5: 40,
      pm10: 80
    });
    assert(blocked.running.blocked && blocked.running.category === "Niekorzystne",
      "poor air quality did not override the running recommendation");
    assert(noScore.running.score === null && noScore.running.category === "Brak oceny",
      "missing data was incorrectly represented as a zero score");

    blockedWeather = KWSWeather.mapData(fixture(), 6, 5);
    blockedWeather.current.wind_gusts = 60;
    assert(KWSRecommendations.evaluate(blockedWeather, air).running.blocked,
      "dangerous wind gusts did not override the running recommendation");
    blockedWeather = KWSWeather.mapData(fixture(), 6, 5);
    blockedWeather.daily[0].uv_index_max = 8;
    assert(KWSRecommendations.evaluate(blockedWeather, air).running.blocked,
      "very high UV did not override the running recommendation");
    blockedWeather = KWSWeather.mapData(fixture(), 6, 5);
    blockedWeather.daily[0].temperature_max = 35;
    assert(KWSRecommendations.evaluate(blockedWeather, air).running.blocked,
      "extreme temperature did not override the running recommendation");

    assert(KWSRecommendations.categoryForScore(85) === "Bardzo dobre" &&
      KWSRecommendations.categoryForScore(70) === "Dobre" &&
      KWSRecommendations.categoryForScore(50) === "Umiarkowane" &&
      KWSRecommendations.categoryForScore(30) === "Trudne",
      "running score category boundaries are incorrect");
  }

  function testRenderCachedDashboard() {
    var ids = ["hourly-list", "daily-list", "wind-direction", "weather-age", "air-age"];
    var holder = document.createElement("div");
    var config = configFixture();
    var empty = { data: null, cached: false, savedAt: null, error: false };
    var i;
    var element;
    holder.style.display = "none";
    for (i = 0; i < ids.length; i += 1) {
      element = document.createElement("div");
      element.id = ids[i];
      holder.appendChild(element);
    }
    document.body.appendChild(holder);
    try {
      KWSRender.dashboard(config, {
        data: cachedWeather(5), cached: true,
        savedAt: new Date().getTime() - 7200000, error: true
      }, empty, false);
      assert(document.getElementById("hourly-list").children.length === 6,
        "hourly forecast was not rendered");
      assert(document.getElementById("daily-list").children.length === 5,
        "daily forecast was not rendered");
      assert(document.getElementById("wind-direction").textContent === "E (90°)",
        "wind direction format changed");
      assert(document.getElementById("weather-age").textContent === "2 godz. temu (cache)",
        "cache age format changed");
      assert(document.getElementById("air-age").textContent === "brak danych",
        "missing air data was not reported");
      KWSRender.dashboard(config, empty, empty, false);
      assert(document.getElementById("hourly-list").children.length === 0,
        "old forecast was not cleared");
    } finally {
      document.body.removeChild(holder);
    }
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
            "location-name", "location-settings-toggle", "location-settings",
            "location-current", "location-query", "location-search-button",
            "location-reset-button", "location-message", "location-results",
            "date", "clock", "last-update", "temperature", "current-weather-icon",
            "feels-like", "condition", "humidity", "pressure", "wind-speed",
            "wind-direction", "wind-gusts", "cloud-cover", "hourly-list",
            "daily-list", "aqi-value", "aqi-category", "pm25-value", "pm10-value",
            "sunrise", "sunset", "connection-status", "weather-age", "air-age",
            "today-min", "today-max", "precipitation-probability", "today-summary",
            "outfit-items", "outfit-advice", "outfit-rain", "running-score",
            "running-category", "running-warning", "running-reason",
            "running-confidence", "outdoor-category", "outdoor-warning",
            "outfit-temperature-change"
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
          assert(result.config.location.name === "Praga-Południe" &&
            result.config.location.city === "Warszawa" &&
            result.config.location.country === "Polska" &&
            result.config.location.latitude > 52.23 &&
            result.config.location.latitude < 52.24 &&
            result.config.location.longitude > 21.07 &&
            result.config.location.longitude < 21.08 &&
            result.config.location.approximate, "approximate default location is invalid");
          assert(!Object.prototype.hasOwnProperty.call(
            JSON.parse(request.responseText).location, "address"
          ), "configuration contains an address field");
          resolve();
        } catch (error) { reject(error); }
      };
      request.onerror = function () { reject(new Error("project config request failed")); };
      request.send();
    });
  }

  function testLocalConfig() {
    var originalConfig = window.KWS_LOCAL_CONFIG;
    var originalFetch = window.fetch;
    var originalXhr = window.XMLHttpRequest;
    var fetchCalls = 0;
    var xhrCalls = 0;
    window.KWS_LOCAL_CONFIG = configFixture();
    window.fetch = function () {
      fetchCalls += 1;
      throw new Error("local configuration should not use fetch");
    };
    window.XMLHttpRequest = function () {
      xhrCalls += 1;
      throw new Error("local configuration should not use XMLHttpRequest");
    };
    return new Promise(function (resolve, reject) {
      KWSConfig.load(function (error, result) {
        window.KWS_LOCAL_CONFIG = originalConfig;
        window.fetch = originalFetch;
        window.XMLHttpRequest = originalXhr;
        try {
          assert(!error && result && result.valid,
            "local configuration did not validate");
          assert(result.config.location.name === "Test",
            "local configuration was not used");
          assert(fetchCalls === 0 && xhrCalls === 0,
            "local configuration used a network request");
          resolve();
        } catch (testError) { reject(testError); }
      });
    });
  }

  function testInvalidLocalConfig() {
    var originalConfig = window.KWS_LOCAL_CONFIG;
    var originalFetch = window.fetch;
    var originalXhr = window.XMLHttpRequest;
    var invalidConfig = configFixture();
    var fetchCalls = 0;
    var xhrCalls = 0;
    invalidConfig.location.latitude = 91;
    window.KWS_LOCAL_CONFIG = invalidConfig;
    window.fetch = function () {
      fetchCalls += 1;
      throw new Error("invalid local configuration must not fall back to fetch");
    };
    window.XMLHttpRequest = function () {
      xhrCalls += 1;
      throw new Error("invalid local configuration must not fall back to XMLHttpRequest");
    };
    return new Promise(function (resolve, reject) {
      KWSConfig.load(function (error, result) {
        window.KWS_LOCAL_CONFIG = originalConfig;
        window.fetch = originalFetch;
        window.XMLHttpRequest = originalXhr;
        try {
          assert(!error && result && !result.valid,
            "invalid local configuration was accepted");
          assert(fetchCalls === 0 && xhrCalls === 0,
            "invalid local configuration fell back to a network request");
          resolve();
        } catch (testError) { reject(testError); }
      });
    });
  }

  function testConfigJsonFetchFallback() {
    var originalConfig = window.KWS_LOCAL_CONFIG;
    var originalFetch = window.fetch;
    var requestedUrl = null;
    window.KWS_LOCAL_CONFIG = undefined;
    if (typeof originalFetch !== "function") {
      window.KWS_LOCAL_CONFIG = originalConfig;
      return Promise.reject(new Error("fetch is required for the JSON fallback test"));
    }
    window.fetch = function (url) {
      requestedUrl = url;
      return originalFetch("../config.json");
    };
    return new Promise(function (resolve, reject) {
      KWSConfig.load(function (error, result) {
        window.KWS_LOCAL_CONFIG = originalConfig;
        window.fetch = originalFetch;
        try {
          assert(!error && result && result.valid,
            "config.json fetch fallback did not validate");
          assert(requestedUrl === "config.json",
            "config.json fallback requested an unexpected URL");
          resolve();
        } catch (testError) { reject(testError); }
      });
    });
  }

  function testConfigXhrFallback() {
    var originalConfig = window.KWS_LOCAL_CONFIG;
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
    window.KWS_LOCAL_CONFIG = undefined;
    window.fetch = null;
    window.XMLHttpRequest = MockXhr;
    return new Promise(function (resolve, reject) {
      KWSConfig.load(function (error, result) {
        window.KWS_LOCAL_CONFIG = originalConfig;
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
        var landscape = configFixture();
        assert(valid.valid, "valid configuration was rejected");
        assert(valid.config.display.orientation === "portrait",
          "missing display orientation did not default to portrait");
        landscape.display.orientation = "landscape";
        assert(KWSConfig.validate(landscape).valid,
          "landscape display orientation was rejected");
        invalid.display.orientation = "sideways";
        assert(!KWSConfig.validate(invalid).valid,
          "unsupported display orientation was accepted");
        invalid = configFixture();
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
    { name: "Domyślna lokalizacja i brak zapisu", run: testLocationDefaultAndMissing },
    { name: "Zapis i odczyt wybranej lokalizacji", run: testLocationSaveAndRead },
    { name: "Uszkodzony zapis wraca do domyślnej lokalizacji", run: testCorruptLocationFallback },
    { name: "Geokodowanie z polskimi znakami (mock API)", run: testGeocodingSuccess },
    { name: "Geokodowanie bez wyników", run: testGeocodingNoResults },
    { name: "Wybór spośród wielu wyników geokodowania", run: testGeocodingMultipleResults },
    { name: "Blokada zduplikowanego żądania geokodowania", run: testGeocodingDuplicateRequest },
    { name: "Błąd sieci geokodowania", run: testGeocodingNetworkError },
    { name: "Błąd HTTP geokodowania", run: testGeocodingHttpError },
    { name: "Timeout geokodowania", run: testGeocodingTimeout },
    { name: "Fallback XMLHttpRequest geokodowania", run: testGeocodingXhrFallback },
    { name: "Reset lokalizacji i rozdzielenie cache", run: testLocationResetAndCacheScope },
    { name: "Prywatność zapytania i komunikatów diagnostycznych", run: testLocationPrivacy },
    { name: "Zmiana lokalizacji odświeża oba API i izoluje cache", run: testLocationAppRefreshAndCache },
    { name: "Stany ładowania, błędu i poprawnej pogody", run: testWeatherDisplayStates },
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
    { name: "Konfiguracja lokalna bez fetch i XMLHttpRequest", run: testLocalConfig },
    { name: "Błędna konfiguracja lokalna nie używa fallbacku", run: testInvalidLocalConfig },
    { name: "Odczyt config.json i zachowanie współrzędnych", run: testConfigFile },
    { name: "Fallback fetch do config.json", run: testConfigJsonFetchFallback },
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
    { name: "Mapowanie monochromatycznych ikon pogody", run: testWeatherSymbols },
    { name: "Lokalne rekomendacje, blokady bezpieczeństwa i brak danych",
      run: testRecommendationsSafetyAndMissingData },
    { name: "Renderowanie cache i braku danych",
      run: function () { testRenderCachedDashboard(); return true; } },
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
