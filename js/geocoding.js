(function (root) {
  "use strict";

  var endpoint = "https://geocoding-api.open-meteo.com/v1/search";
  var inFlight = false;

  function normalizeResults(raw) {
    var results = [];
    var source;
    var item;
    var i;
    if (!raw || Object.prototype.toString.call(raw.results) !== "[object Array]") {
      return results;
    }
    source = raw.results;
    for (i = 0; i < source.length; i += 1) {
      item = source[i];
      if (!item || typeof item.latitude !== "number" ||
          !isFinite(item.latitude) || item.latitude < -90 || item.latitude > 90 ||
          typeof item.longitude !== "number" || !isFinite(item.longitude) ||
          item.longitude < -180 || item.longitude > 180) {
        continue;
      }
      results.push({
        latitude: item.latitude,
        longitude: item.longitude,
        name: typeof item.name === "string" ? item.name : "Wynik " + (i + 1),
        admin1: typeof item.admin1 === "string" ? item.admin1 : "",
        admin2: typeof item.admin2 === "string" ? item.admin2 : "",
        country: typeof item.country === "string" ? item.country : "Polska"
      });
    }
    return results;
  }

  function request(url, callback) {
    var completed = false;
    var timer = root.setTimeout(function () {
      finish(new Error("Location search timed out."));
    }, 15000);

    function finish(error, data) {
      if (completed) { return; }
      completed = true;
      inFlight = false;
      root.clearTimeout(timer);
      callback(error, data);
    }

    if (completed) { return; }
    if (typeof root.fetch === "function") {
      try {
        root.fetch(url).then(function (response) {
          if (!response.ok) {
            throw new Error("Location search failed.");
          }
          return response.json();
        }).then(function (data) {
          if (!data || data.error) {
            finish(new Error("Location search failed."));
            return;
          }
          finish(null, data);
        }).catch(function () {
          finish(new Error("Location search failed."));
        });
      } catch (error) {
        finish(new Error("Location search failed."));
      }
      return;
    }

    var xhr = new XMLHttpRequest();
    try {
      xhr.open("GET", url, true);
      xhr.onreadystatechange = function () {
        var data;
        if (xhr.readyState !== 4) { return; }
        if (xhr.status < 200 || xhr.status >= 300) {
          finish(new Error("Location search failed."));
          return;
        }
        try {
          data = JSON.parse(xhr.responseText);
          if (!data || data.error) {
            finish(new Error("Location search failed."));
            return;
          }
          finish(null, data);
        } catch (error) {
          finish(new Error("Location search failed."));
        }
      };
      xhr.onerror = function () {
        finish(new Error("Location search failed."));
      };
      xhr.send();
    } catch (error) {
      finish(new Error("Location search failed."));
    }
  }

  function search(query, callback) {
    var term;
    var url;
    if (inFlight) {
      callback(new Error("A location search is already in progress."));
      return;
    }
    if (typeof query !== "string") {
      callback(new Error("Enter a location to search."));
      return;
    }
    term = query.replace(/^\s+|\s+$/g, "");
    if (term.length < 2) {
      callback(new Error("Enter at least two characters."));
      return;
    }
    url = endpoint + "?name=" + encodeURIComponent(term) +
      "&count=10&language=pl&format=json&countryCode=PL";
    term = "";
    inFlight = true;
    request(url, function (error, raw) {
      if (error) {
        callback(error);
        return;
      }
      callback(null, normalizeResults(raw));
    });
  }

  root.KWSGeocoding = { search: search };
}(this));
