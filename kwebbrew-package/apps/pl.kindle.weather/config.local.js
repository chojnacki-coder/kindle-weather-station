(function (root) {
  "use strict";

  root.KWS_LOCAL_CONFIG = {
    "app": {
      "name": "Kindle Weather Station",
      "version": "0.2.0",
      "language": "pl"
    },
    "location": {
      "name": "Praga-Południe",
      "city": "Warszawa",
      "country": "Polska",
      "latitude": 52.237,
      "longitude": 21.071,
      "timezone": "Europe/Warsaw",
      "approximate": true
    },
    "display": {
      "width": 600,
      "height": 800,
      "orientation": "landscape",
      "temperature_unit": "celsius",
      "wind_speed_unit": "kmh",
      "pressure_unit": "hPa"
    },
    "refresh": {
      "interval_minutes": 30
    },
    "forecast": {
      "days": 5,
      "hourly_hours": 6
    },
    "air_quality": {
      "enabled": true,
      "index": "european_aqi",
      "pollutants": [
        "pm2_5",
        "pm10"
      ]
    }
  };
}(this));
