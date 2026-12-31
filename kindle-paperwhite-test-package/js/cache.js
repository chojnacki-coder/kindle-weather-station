(function (root) {
  "use strict";

  function create(storage, prefix) {
    var keyPrefix = prefix || "kws-v1-";
    return {
      save: function (name, data, timestamp) {
        var entry;
        if (!storage || !data || typeof data !== "object") {
          return false;
        }
        entry = {
          data: data,
          saved_at: timestamp || new Date().getTime()
        };
        try {
          storage.setItem(keyPrefix + name, JSON.stringify(entry));
          return true;
        } catch (error) {
          return false;
        }
      },
      read: function (name) {
        var raw;
        var entry;
        if (!storage) { return null; }
        try {
          raw = storage.getItem(keyPrefix + name);
          if (!raw) { return null; }
          entry = JSON.parse(raw);
          if (!entry || !entry.data || typeof entry.saved_at !== "number" ||
              !isFinite(entry.saved_at)) {
            return null;
          }
          return entry;
        } catch (error) {
          return null;
        }
      }
    };
  }

  root.KWSCache = { create: create };
}(this));
