(function (root) {
  "use strict";

  function parts(value) {
    var match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?/.exec(value || "");
    if (!match) { return null; }
    return {
      year: parseInt(match[1], 10),
      month: parseInt(match[2], 10) - 1,
      day: parseInt(match[3], 10),
      hour: parseInt(match[4], 10),
      minute: parseInt(match[5], 10),
      second: parseInt(match[6] || "0", 10)
    };
  }

  function wallEpoch(value) {
    var dateParts = parts(value);
    if (!dateParts) { return null; }
    return Date.UTC(dateParts.year, dateParts.month, dateParts.day,
      dateParts.hour, dateParts.minute, dateParts.second);
  }

  function lastSunday(year, month) {
    var lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    var weekday = new Date(Date.UTC(year, month, lastDay)).getUTCDay();
    return lastDay - weekday;
  }

  function warsawOffset(timestamp) {
    var year = new Date(timestamp).getUTCFullYear();
    var daylightStart = Date.UTC(year, 2, lastSunday(year, 2), 1, 0, 0);
    var daylightEnd = Date.UTC(year, 9, lastSunday(year, 9), 1, 0, 0);
    return timestamp >= daylightStart && timestamp < daylightEnd ? 7200 : 3600;
  }

  function offsetAt(timestamp, timezone, fallbackOffset) {
    if (timezone === "Europe/Warsaw") {
      return warsawOffset(timestamp);
    }
    return typeof fallbackOffset === "number" && isFinite(fallbackOffset) ?
      fallbackOffset : 0;
  }

  function possibleInstants(value, timezone, fallbackOffset) {
    var wall = wallEpoch(value);
    var offsets;
    var candidates = [];
    var i;
    var candidate;
    if (wall === null) { return candidates; }
    if (timezone !== "Europe/Warsaw") {
      return [{ timestamp: wall - offsetAt(wall, timezone, fallbackOffset) * 1000,
        offset: offsetAt(wall, timezone, fallbackOffset) }];
    }

    offsets = [3600, 7200];
    for (i = 0; i < offsets.length; i += 1) {
      candidate = wall - offsets[i] * 1000;
      if (warsawOffset(candidate) === offsets[i]) {
        candidates.push({ timestamp: candidate, offset: offsets[i] });
      }
    }
    candidates.sort(function (left, right) {
      return left.timestamp - right.timestamp;
    });
    return candidates;
  }

  function parseLocal(value, timezone, fallbackOffset, previousTimestamp, preferOffset) {
    var candidates = possibleInstants(value, timezone, fallbackOffset);
    var i;
    if (!candidates.length) { return null; }
    if (typeof previousTimestamp === "number") {
      for (i = 0; i < candidates.length; i += 1) {
        if (candidates[i].timestamp > previousTimestamp) {
          return candidates[i].timestamp;
        }
      }
      return candidates[candidates.length - 1].timestamp;
    }
    if (preferOffset && typeof fallbackOffset === "number") {
      for (i = 0; i < candidates.length; i += 1) {
        if (candidates[i].offset === fallbackOffset) {
          return candidates[i].timestamp;
        }
      }
    }
    return candidates[0].timestamp;
  }

  function parseSeries(values, timezone, fallbackOffset) {
    var result = [];
    var previous = null;
    var i;
    var timestamp;
    for (i = 0; values && i < values.length; i += 1) {
      timestamp = parseLocal(values[i], timezone, fallbackOffset, previous, false);
      result.push(timestamp);
      if (timestamp !== null) { previous = timestamp; }
    }
    return result;
  }

  function localParts(timestamp, timezone, fallbackOffset) {
    var shifted = new Date(timestamp +
      offsetAt(timestamp, timezone, fallbackOffset) * 1000);
    return {
      year: shifted.getUTCFullYear(),
      month: shifted.getUTCMonth() + 1,
      day: shifted.getUTCDate(),
      hour: shifted.getUTCHours(),
      minute: shifted.getUTCMinutes(),
      second: shifted.getUTCSeconds()
    };
  }

  root.KWSApiTime = {
    wallEpoch: wallEpoch,
    parseLocal: parseLocal,
    parseSeries: parseSeries,
    offsetAt: offsetAt,
    localParts: localParts
  };
}(this));
