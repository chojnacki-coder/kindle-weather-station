(function (root) {
  "use strict";

  var locationKey = "kws-v1-location";
  var sourceKey = "kws-v1-location-source";

  function trim(value) {
    return value.replace(/^\s+|\s+$/g, "");
  }

  function validLocation(location) {
    return location && typeof location.latitude === "number" &&
      isFinite(location.latitude) && location.latitude >= -90 &&
      location.latitude <= 90 && typeof location.longitude === "number" &&
      isFinite(location.longitude) && location.longitude >= -180 &&
      location.longitude <= 180 && typeof location.name === "string" &&
      trim(location.name).length > 0 && trim(location.name).length <= 80 &&
      !/[\r\n]/.test(location.name);
  }

  function create(storage, defaultLocation) {
    var defaultLatitude = defaultLocation.latitude;
    var defaultLongitude = defaultLocation.longitude;
    var defaultName = defaultLocation.name;

    function defaultSelection() {
      return {
        latitude: defaultLatitude,
        longitude: defaultLongitude,
        name: defaultName,
        source: "default"
      };
    }

    function getCurrent() {
      var raw;
      var saved;
      var source;
      if (!storage) { return defaultSelection(); }
      try {
        raw = storage.getItem(locationKey);
        if (!raw) { return defaultSelection(); }
        saved = JSON.parse(raw);
        source = storage.getItem(sourceKey);
        if (!validLocation(saved) || source !== "geocoding") {
          return defaultSelection();
        }
        return {
          latitude: saved.latitude,
          longitude: saved.longitude,
          name: trim(saved.name),
          source: source
        };
      } catch (error) {
        return defaultSelection();
      }
    }

    function save(location, source) {
      var previousLocation;
      var previousSource;
      var saved;
      if (!storage || source !== "geocoding" || !validLocation(location)) {
        return false;
      }
      try {
        previousLocation = storage.getItem(locationKey);
        previousSource = storage.getItem(sourceKey);
        saved = {
          latitude: location.latitude,
          longitude: location.longitude,
          name: trim(location.name)
        };
        storage.setItem(locationKey, JSON.stringify(saved));
        storage.setItem(sourceKey, source);
        return true;
      } catch (error) {
        try {
          if (previousLocation === null || typeof previousLocation === "undefined") {
            storage.removeItem(locationKey);
          } else {
            storage.setItem(locationKey, previousLocation);
          }
          if (previousSource === null || typeof previousSource === "undefined") {
            storage.removeItem(sourceKey);
          } else {
            storage.setItem(sourceKey, previousSource);
          }
        } catch (restoreError) {
          return false;
        }
        return false;
      }
    }

    function reset() {
      var previousLocation;
      var previousSource;
      if (!storage) { return false; }
      try {
        previousLocation = storage.getItem(locationKey);
        previousSource = storage.getItem(sourceKey);
        storage.removeItem(locationKey);
        storage.removeItem(sourceKey);
        return true;
      } catch (error) {
        try {
          if (previousLocation !== null && typeof previousLocation !== "undefined") {
            storage.setItem(locationKey, previousLocation);
          }
          if (previousSource !== null && typeof previousSource !== "undefined") {
            storage.setItem(sourceKey, previousSource);
          }
        } catch (restoreError) {
          return false;
        }
        return false;
      }
    }

    function cacheName(kind, location) {
      if (!validLocation(location)) { return null; }
      return kind + "-" + encodeURIComponent(
        String(location.latitude) + "," + String(location.longitude)
      );
    }

    return {
      getCurrent: getCurrent,
      save: save,
      reset: reset,
      cacheName: cacheName
    };
  }

  root.KWSLocation = {
    create: create,
    isValid: validLocation
  };
}(this));
