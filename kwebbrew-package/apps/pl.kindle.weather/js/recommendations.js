(function (root) {
  "use strict";

  var weights = {
    temperature: 25,
    wind: 20,
    precipitation: 20,
    air: 20,
    uv: 15
  };

  function number(value) {
    return typeof value === "number" && isFinite(value) ? value : null;
  }

  function maxKnown(values) {
    var result = null;
    var i;
    for (i = 0; i < values.length; i += 1) {
      if (number(values[i]) !== null && (result === null || values[i] > result)) {
        result = values[i];
      }
    }
    return result;
  }

  function morningAfternoonSummary(hours) {
    var morningTotal = 0;
    var morningCount = 0;
    var afternoonTotal = 0;
    var afternoonCount = 0;
    var match;
    var hour;
    var temp;
    var change;
    var i;
    for (i = 0; i < hours.length; i += 1) {
      match = /T(\d{2}):/.exec(hours[i].time || "");
      temp = number(hours[i].temperature);
      if (!match || temp === null) { continue; }
      hour = parseInt(match[1], 10);
      if (hour >= 6 && hour < 12) {
        morningTotal += temp;
        morningCount += 1;
      } else if (hour >= 12 && hour < 18) {
        afternoonTotal += temp;
        afternoonCount += 1;
      }
    }
    if (!morningCount || !afternoonCount) { return ""; }
    change = Math.round(afternoonTotal / afternoonCount - morningTotal / morningCount);
    if (Math.abs(change) < 3) { return ""; }
    return "Po południu około " + Math.abs(change) + "° " +
      (change > 0 ? "cieplej" : "chłodniej") + " niż rano.";
  }

  function minKnown(values) {
    var result = null;
    var i;
    for (i = 0; i < values.length; i += 1) {
      if (number(values[i]) !== null && (result === null || values[i] < result)) {
        result = values[i];
      }
    }
    return result;
  }

  function temperatureScore(value) {
    if (value <= -10 || value >= 35) { return 20; }
    if (value < 0 || value > 30) { return 40; }
    if (value < 5 || value > 25) { return 60; }
    if (value < 10 || value > 22) { return 80; }
    return 100;
  }

  function windScore(value) {
    if (value >= 50) { return 20; }
    if (value >= 40) { return 40; }
    if (value >= 30) { return 60; }
    if (value >= 20) { return 80; }
    return 100;
  }

  function precipitationScore(value) {
    if (value >= 80) { return 20; }
    if (value >= 60) { return 40; }
    if (value >= 40) { return 60; }
    if (value >= 20) { return 80; }
    return 100;
  }

  function airScore(value) {
    if (value >= 80) { return 20; }
    if (value >= 60) { return 40; }
    if (value >= 40) { return 65; }
    if (value >= 20) { return 85; }
    return 100;
  }

  function uvScore(value) {
    if (value >= 8) { return 20; }
    if (value >= 6) { return 45; }
    if (value >= 3) { return 75; }
    return 100;
  }

  function categoryForScore(score) {
    if (score >= 85) { return "Bardzo dobre"; }
    if (score >= 70) { return "Dobre"; }
    if (score >= 50) { return "Umiarkowane"; }
    if (score >= 30) { return "Trudne"; }
    return "Niekorzystne";
  }

  function evaluate(weather, air) {
    var current = weather && weather.current ? weather.current : {};
    var hours = weather && weather.hourly ? weather.hourly : [];
    var day = weather && weather.daily && weather.daily.length ? weather.daily[0] : {};
    var temp = number(current.apparent_temperature);
    var actualTemp = number(current.temperature);
    var dayMin = number(day.temperature_min);
    var dayMax = number(day.temperature_max);
    var hourlyRain = [];
    var hourlyWind = [];
    var hourlyGusts = [];
    var hourlyUv = [];
    var hourlyCodes = [];
    var wind;
    var gust;
    var precipitation;
    var aqi = air ? number(air.european_aqi) : null;
    var uv;
    var factors = [];
    var availableWeight = 0;
    var weightedTotal = 0;
    var score = null;
    var confidence = "Brak danych";
    var hazards = [];
    var warnings = [];
    var missingOutdoor = [];
    var codes = [];
    var i;
    var code;
    var temperatureChange = "";
    var outfitItems = [];
    var outfitAdvice;
    var rainAdvice;
    var reasons = [];
    var running;
    var outdoor;
    var description = current.description || "";
    var summary;

    for (i = 0; i < hours.length; i += 1) {
      hourlyRain.push(hours[i].precipitation_probability);
      hourlyWind.push(hours[i].wind_speed);
      hourlyGusts.push(hours[i].wind_gusts);
      hourlyUv.push(hours[i].uv_index);
      hourlyCodes.push(hours[i].weather_code);
    }

    if (temp === null) { temp = actualTemp; }
    wind = maxKnown([current.wind_speed].concat(hourlyWind));
    gust = maxKnown([current.wind_gusts].concat(hourlyGusts));
    precipitation = maxKnown(
      hourlyRain.concat([day.precipitation_probability, current.precipitation_probability])
    );
    uv = maxKnown(hourlyUv.concat([day.uv_index_max, current.uv_index]));

    if (temp !== null) {
      factors.push({ name: "Temperatura", score: temperatureScore(temp), weight: weights.temperature });
    }
    if (wind !== null || gust !== null) {
      factors.push({
        name: "Wiatr",
        score: windScore(maxKnown([wind, gust])),
        weight: weights.wind
      });
    }
    if (precipitation !== null) {
      factors.push({
        name: "Opady",
        score: precipitationScore(precipitation),
        weight: weights.precipitation
      });
    }
    if (aqi !== null) {
      factors.push({ name: "Jakość powietrza", score: airScore(aqi), weight: weights.air });
    }
    if (uv !== null) {
      factors.push({ name: "UV", score: uvScore(uv), weight: weights.uv });
    }

    for (i = 0; i < factors.length; i += 1) {
      availableWeight += factors[i].weight;
      weightedTotal += factors[i].score * factors[i].weight;
      if (factors[i].score < 80) {
        reasons.push(factors[i].name + " obniża komfort");
      }
    }
    if (availableWeight >= 60) {
      score = Math.round(weightedTotal / availableWeight);
      confidence = availableWeight === 100 ? "Wysoka" :
        (availableWeight >= 80 ? "Średnia" : "Niska");
    } else if (availableWeight > 0) {
      confidence = "Niska — za mało danych do oceny";
    }

    codes.push(current.weather_code, day.weather_code);
    for (i = 0; i < hourlyCodes.length; i += 1) {
      codes.push(hourlyCodes[i]);
    }
    for (i = 0; i < codes.length; i += 1) {
      code = number(codes[i]);
      if (code !== null && code >= 95 && code <= 99) {
        hazards.push("Burza w prognozie");
        break;
      }
    }
    if (aqi !== null && aqi >= 80) { hazards.push("Bardzo zła jakość powietrza"); }
    if (gust !== null && gust >= 60) { hazards.push("Porywy wiatru co najmniej 60 km/h"); }
    if ((dayMin !== null && dayMin <= -10) ||
        (dayMax !== null && dayMax >= 35) ||
        (actualTemp !== null && (actualTemp <= -10 || actualTemp >= 35))) {
      hazards.push("Ekstremalna temperatura");
    }
    if (uv !== null && uv >= 8) { hazards.push("Bardzo wysokie UV"); }

    if (temp !== null) {
      if (temp <= 0) {
        outfitItems.push("ciepła kurtka", "czapka", "rękawiczki");
        outfitAdvice = "Odczuwalny chłód — osłoń dłonie i głowę.";
      } else if (temp <= 7) {
        outfitItems.push("kurtka", "czapka");
        outfitAdvice = "Chłodno; przyda się dodatkowa warstwa.";
      } else if (temp <= 14) {
        outfitItems.push("lekka kurtka");
        outfitAdvice = "Ubierz się warstwowo na zmienną temperaturę.";
      } else if (temp >= 25) {
        outfitItems.push("lekkie ubranie");
        outfitAdvice = "Wybierz przewiewne ubranie i unikaj przegrzania.";
      } else {
        outfitItems.push("lekka warstwa");
        outfitAdvice = "Dopasuj warstwę do własnego komfortu.";
      }
    } else {
      outfitItems.push("brak oceny");
      outfitAdvice = "Brak danych o temperaturze odczuwalnej.";
    }
    if (gust !== null && gust >= 30) {
      outfitItems.push("warstwa wiatroszczelna");
    }
    rainAdvice = precipitation === null ? "Opady: brak danych." :
      (precipitation >= 50 ? "Parasol lub kurtka przeciwdeszczowa." :
        (precipitation >= 25 ? "Parasol może się przydać." : "Parasol raczej zbędny."));

    temperatureChange = morningAfternoonSummary(hours);
    if (description && dayMin !== null && dayMax !== null) {
      summary = description + ", " + Math.round(dayMin) + "–" +
        Math.round(dayMax) + "°C dziś. " + outfitAdvice;
    } else if (description) {
      summary = description + ". " + outfitAdvice;
    } else {
      summary = "Brak danych do podsumowania pogody.";
    }

    if (precipitation !== null && precipitation >= 70) {
      warnings.push("Duże prawdopodobieństwo opadów");
    }
    if (gust !== null && gust >= 50) { warnings.push("Silne porywy wiatru"); }
    if (minKnown([dayMin, actualTemp]) !== null &&
        minKnown([dayMin, actualTemp]) <= -5) { warnings.push("Bardzo zimno"); }
    if (maxKnown([dayMax, actualTemp]) !== null &&
        maxKnown([dayMax, actualTemp]) >= 30) { warnings.push("Wysoka temperatura"); }
    if (aqi !== null && aqi >= 60) { warnings.push("Zła jakość powietrza"); }
    if (uv !== null && uv >= 6) { warnings.push("Wysokie UV"); }
    if (temp === null) { missingOutdoor.push("temperatury"); }
    if (wind === null && gust === null) { missingOutdoor.push("wiatru"); }
    if (precipitation === null) { missingOutdoor.push("opadów"); }
    if (aqi === null) { missingOutdoor.push("jakości powietrza"); }
    if (uv === null) { missingOutdoor.push("UV"); }

    running = {
      score: hazards.length ? 0 : score,
      category: hazards.length ? "Niekorzystne" :
        (score === null ? "Brak oceny" : categoryForScore(score)),
      blocked: hazards.length > 0,
      warning: hazards.join(". "),
      reason: reasons.length ? reasons.slice(0, 2).join("; ") :
        (score === null ? "Brak wystarczających danych." : "Warunki sprzyjające."),
      confidence: confidence
    };
    if (running.blocked && confidence === "Brak danych") {
      running.confidence = "Niska — wykryto zagrożenie, brakuje pozostałych danych";
    }

    if (hazards.length) {
      outdoor = { category: "Niekorzystne", warning: hazards.join(". ") };
    } else if (warnings.length) {
      outdoor = { category: "Zachowaj ostrożność", warning: warnings.join(". ") };
    } else if (score === null) {
      outdoor = {
        category: "Brak pełnej oceny",
        warning: "Brak danych: " + missingOutdoor.join(", ") + "."
      };
    } else if (missingOutdoor.length) {
      outdoor = {
        category: "Ocena ograniczona",
        warning: "Brak danych: " + missingOutdoor.join(", ") + "."
      };
    } else {
      outdoor = {
        category: score >= 70 ? "Dobre warunki" :
          (score >= 50 ? "Umiarkowane warunki" : "Trudne warunki"),
        warning: aqi === null ? "Brak aktualnych danych jakości powietrza." :
          "Nie wykryto istotnych zagrożeń w dostępnych danych."
      };
    }

    return {
      dayMin: dayMin,
      dayMax: dayMax,
      precipitationProbability: precipitation,
      summary: summary,
      outfit: {
        items: outfitItems.join(", "),
        advice: outfitAdvice,
        rain: rainAdvice,
        temperatureChange: temperatureChange
      },
      running: running,
      outdoor: outdoor
    };
  }

  root.KWSRecommendations = {
    evaluate: evaluate,
    categoryForScore: categoryForScore
  };
}(this));
