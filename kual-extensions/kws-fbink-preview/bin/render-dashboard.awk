# Renders Open-Meteo forecast and air-quality CSV as an 800x600 landscape
# dashboard into a 600x800 PGM (rotated 90 degrees clockwise, matching how the
# KT4 is held).
# Required -v: PALETTE (16 gray bytes, black to white), FONT (font.dat), EPOCH.
# Optional: LOCATION, FETCHED (epoch of the shown data), OFFLINE, BATTERY.
# Colors are gray levels 0 (black) to 15 (white).

function gray(c) { return substr(PALETTE, c + 1, 1) }

function run(c, n,    s) {
    if ((c, n) in runs) return runs[c, n]
    s = gray(c)
    while (length(s) < n) s = s s
    return runs[c, n] = substr(s, 1, n)
}

# Writes a vertical run of pixels (bytes ordered bottom to top) with its upper
# end at landscape (x, y).
function put(x, y, seg,    n, p) {
    n = length(seg)
    if (x < 0 || x > 799 || y < 0 || y + n > 600) return
    p = 600 - y - n
    fb[x] = substr(fb[x], 1, p) seg substr(fb[x], p + n + 1)
}

function rect(x, y, w, h, c,    i, fill) {
    x = int(x); w = int(w)
    fill = run(c, int(h))
    for (i = x; i < x + w; i++) put(i, int(y), fill)
}

function mix(bg, c, part) { return int(bg + (c - bg) * part + 0.5) }

# Column from y0 to y1 with anti-aliased ends over background bg.
function span(x, y0, y1, c, bg,    a, b, seg) {
    a = int(y0); b = int(y1)
    if (b <= a) return
    seg = b - a > 1 ? run(c, b - a - 1) : ""
    seg = seg gray(mix(bg, c, 1 - (y0 - a)))
    if (y1 > b) seg = gray(mix(bg, c, y1 - b)) seg
    put(x, a, seg)
}

function disc(cx, cy, r, c,    x, dx, h) {
    for (x = int(cx - r); x <= int(cx + r); x++) {
        dx = x + 0.5 - cx
        if (dx * dx >= r * r) continue
        h = sqrt(r * r - dx * dx)
        span(x, cy - h, cy + h, c, 15)
    }
}

function rounded(x, y, w, h, r, c, bg,    i, d, inset) {
    for (i = 0; i < w; i++) {
        d = i < r ? r - i - 0.5 : (i >= w - r ? i - (w - r) + 0.5 : 0)
        inset = d > 0 ? r - sqrt(r * r - d * d) : 0
        span(x + i, y + inset, y + h - inset, c, bg)
    }
}

function card(x, y, w, h) {
    rounded(x, y, w, h, 10, 0, 15)
    rounded(x + 2, y + 2, w - 4, h - 4, 8, 15, 0)
}

# Line with round caps; only darkens, so crossing strokes stay solid.
function stroke(x0, y0, x1, y1, r, c,    x, y, dx, dy, len, t, ex, ey, part, v) {
    dx = x1 - x0; dy = y1 - y0
    len = dx * dx + dy * dy
    for (x = int((x0 < x1 ? x0 : x1) - r - 1); x <= int((x0 > x1 ? x0 : x1) + r + 1); x++)
        for (y = int((y0 < y1 ? y0 : y1) - r - 1); y <= int((y0 > y1 ? y0 : y1) + r + 1); y++) {
            t = len ? ((x + 0.5 - x0) * dx + (y + 0.5 - y0) * dy) / len : 0
            t = t < 0 ? 0 : (t > 1 ? 1 : t)
            ex = x + 0.5 - x0 - t * dx; ey = y + 0.5 - y0 - t * dy
            part = r + 0.5 - sqrt(ex * ex + ey * ey)
            if (part <= 0) continue
            v = mix(15, c, part > 1 ? 1 : part)
            if (v < index(PALETTE, substr(fb[x], 600 - y, 1)) - 1) put(x, y, gray(v))
        }
}

function load_font(    line, tok, n, ch) {
    while ((getline line < FONT) > 0) {
        n = split(line, tok, " ")
        if (n < 3) continue
        ch = tok[2] == "sp" ? " " : tok[2]
        advance[tok[1], ch] = tok[3] + 0
        glyphs[tok[1], ch] = line
        loaded++
    }
    close(FONT)
}

# UTF-8 aware: returns the next character of s that the font knows.
function next_char(s, i, f,    n, ch) {
    for (n = 1; n <= 3; n++) {
        ch = substr(s, i, n)
        if ((f, ch) in advance) return ch
    }
    return substr(s, i, 1)
}

function width(s, f,    i, ch, w) {
    for (i = 1; i <= length(s); i += length(ch)) {
        ch = next_char(s, i, f)
        w += advance[f, ch]
    }
    return w
}

# y is the text baseline. Returns the x position after the text.
function text(x, y, s, f,    i, ch, tok, n, k, part) {
    for (i = 1; i <= length(s); i += length(ch)) {
        ch = next_char(s, i, f)
        n = split(glyphs[f, ch], tok, " ")
        for (k = 4; k <= n; k++) {
            split(tok[k], part, ":")
            put(int(x + 0.5) + part[1], y + part[2], part[3])
        }
        x += advance[f, ch]
    }
    return x
}

function right(x, y, s, f) { text(x - width(s, f), y, s, f) }
function center(x, y, s, f) { text(x - width(s, f) / 2, y, s, f) }

# Splits s into lines[] no wider than w; returns the line count, or 0 when it
# needs more than max lines or a single word is too wide.
function wrap(s, f, w, max,    word, n, i, count, current, candidate) {
    n = split(s, word, " ")
    for (i = 1; i <= n; i++) {
        candidate = current == "" ? word[i] : current " " word[i]
        if (width(candidate, f) <= w) { current = candidate; continue }
        if (current == "" || width(word[i], f) > w) return 0
        lines[++count] = current
        current = word[i]
    }
    lines[++count] = current
    return count <= max ? count : 0
}

# Flat gray cloud about w pixels wide; pad grows it for a white halo.
function cloud(cx, cy, w, pad, c,    s, ox, oy, x, i, r, dx, h, top, bottom) {
    s = w / 90
    ox = cx - 49 * s; oy = cy - 41.5 * s
    for (x = int(ox + 4 * s - pad); x <= int(ox + 94 * s + pad); x++) {
        top = 10000; bottom = -10000
        for (i = 1; i <= 3; i++) {
            r = cloud_r[i] * s + pad
            dx = x + 0.5 - ox - cloud_x[i] * s
            if (dx * dx >= r * r) continue
            h = sqrt(r * r - dx * dx)
            if (oy + cloud_y[i] * s - h < top) top = oy + cloud_y[i] * s - h
            if (oy + cloud_y[i] * s + h > bottom) bottom = oy + cloud_y[i] * s + h
        }
        if (x + 0.5 >= ox + 21 * s && x + 0.5 <= ox + 75 * s) {
            if (oy + 53 * s < top) top = oy + 53 * s
            if (oy + 70 * s + pad > bottom) bottom = oy + 70 * s + pad
        }
        if (bottom > top) span(x, top, bottom, c, 15)
    }
}

function sun(cx, cy, s,    i, a) {
    disc(cx, cy, s * 0.21, 11)
    for (i = 0; i < 8; i++) {
        a = i * 0.7853981634
        stroke(cx + cos(a) * s * 0.31, cy + sin(a) * s * 0.31,
               cx + cos(a) * s * 0.40, cy + sin(a) * s * 0.40, s * 0.028, 7)
    }
}

function moon(cx, cy, s) {
    disc(cx, cy, s * 0.3, 10)
    disc(cx + s * 0.15, cy - s * 0.1, s * 0.26, 15)
}

function flake(x, y, r, t,    i, a) {
    for (i = 0; i < 3; i++) {
        a = i * 1.0471975512 + 1.5707963268
        stroke(x - cos(a) * r, y - sin(a) * r, x + cos(a) * r, y + sin(a) * r, t, 6)
    }
}

# s is the icon size in pixels, (cx, cy) its center.
function icon(code, day, cx, cy, s,    i, x, y, t) {
    t = s * 0.03
    if (t < 1.2) t = 1.2
    if (code <= 1) {
        if (day) sun(cx, cy, s * 1.1); else moon(cx, cy, s)
    } else if (code == 2) {
        if (day) sun(cx + s * 0.16, cy - s * 0.15, s * 0.74)
        else moon(cx + s * 0.18, cy - s * 0.16, s * 0.64)
        cloud(cx - s * 0.08, cy + s * 0.1, s * 0.78, s * 0.035 + 1, 15)
        cloud(cx - s * 0.08, cy + s * 0.1, s * 0.78, 0, 9)
    } else if (code == 3) {
        cloud(cx, cy, s * 0.96, 0, 9)
    } else if (code == 45 || code == 48) {
        for (i = 0; i < 4; i++) {
            x = cx + (i % 2 ? s * 0.07 : -s * 0.07)
            y = cy - s * 0.24 + i * s * 0.16
            stroke(x - s * 0.33, y, x + s * 0.33, y, t * 1.3, 9)
        }
    } else {
        cloud(cx, cy - s * 0.13, s * 0.88, 0, 9)
        if (code >= 95) {
            stroke(cx + s * 0.05, cy + s * 0.18, cx - s * 0.08, cy + s * 0.32, t * 1.3, 3)
            stroke(cx - s * 0.08, cy + s * 0.32, cx + s * 0.05, cy + s * 0.31, t * 1.3, 3)
            stroke(cx + s * 0.05, cy + s * 0.31, cx - s * 0.06, cy + s * 0.46, t * 1.3, 3)
        } else if ((code >= 71 && code <= 77) || code == 85 || code == 86) {
            flake(cx - s * 0.17, cy + s * 0.32, s * 0.09, t * 0.8)
            flake(cx + s * 0.17, cy + s * 0.32, s * 0.09, t * 0.8)
        } else {
            for (i = -1; i <= 1; i++) {
                x = cx + i * s * 0.21
                if (code < 60) disc(x, cy + s * 0.31, s * 0.045, 6)
                else stroke(x + s * 0.03, cy + s * 0.23, x - s * 0.05, cy + s * 0.41, t, 6)
            }
        }
    }
}

function describe(code) {
    if (code == 0) return "Bezchmurnie"
    if (code == 1) return "Prawie bezchmurnie"
    if (code == 2) return "Przejaśnienia"
    if (code == 3) return "Pochmurno"
    if (code == 45 || code == 48) return "Mgła"
    if (code >= 51 && code <= 57) return "Mżawka"
    if (code >= 61 && code <= 67) return "Deszcz"
    if (code >= 71 && code <= 77) return "Śnieg"
    if (code >= 80 && code <= 82) return "Przelotny deszcz"
    if (code == 85 || code == 86) return "Przelotny śnieg"
    if (code >= 95) return "Burza"
    return "Brak opisu"
}

function known(v) { return v ~ /^-?[0-9]+(\.[0-9]+)?$/ }
function round(v) { return v < 0 ? -int(-v + 0.5) : int(v + 0.5) }
function degrees(v) { return known(v) ? round(v) "°" : "–" }
function amount(v, unit) { return known(v) ? round(v) unit : "–" }

function higher(a, b) {
    if (!known(b)) return a
    return (a == "" || b + 0 > a + 0) ? b + 0 : a
}

# Calendar date of a local time given in seconds since 1970.
function local_time(t,    z, era, doe, yoe, doy, mp, y) {
    z = int(t / 86400) + 719468
    era = int(z / 146097)
    doe = z - era * 146097
    yoe = int((doe - int(doe / 1460) + int(doe / 36524) - int(doe / 146096)) / 365)
    doy = doe - (365 * yoe + int(yoe / 4) - int(yoe / 100))
    mp = int((5 * doy + 2) / 153)
    day_of_month = doy - int((153 * mp + 2) / 5) + 1
    month = mp < 10 ? mp + 3 : mp - 9
    y = yoe + era * 400 + (month <= 2)
    weekday = (int(t / 86400) + 4) % 7
    today = sprintf("%04d-%02d-%02d", y, month, day_of_month)
}

function hhmm(t) { return sprintf("%02d:%02d", int(t % 86400 / 3600), int(t % 3600 / 60)) }

# Same rules as apps/pl.kindle.weather/js/recommendations.js.
function recommend(    i, t, wind_max, gust_max, rain_max, uv_max, storm, total, sum, items, hazard) {
    t = known(feels) ? feels + 0 : temp + 0
    wind_max = higher("", wind); gust_max = higher("", gust)
    rain_max = higher("", pmax[first_day]); uv_max = higher("", uvmax[first_day])
    storm = (code >= 95) || (dcode[first_day] >= 95)
    for (i = first_hour; i <= hours && i < first_hour + 12; i++) {
        wind_max = higher(wind_max, hwind[i]); gust_max = higher(gust_max, hgust[i])
        rain_max = higher(rain_max, hrain[i]); uv_max = higher(uv_max, huv[i])
        if (hcode[i] >= 95) storm = 1
    }

    if (t <= 0) items = "Ciepła kurtka, czapka, rękawiczki"
    else if (t <= 7) items = "Kurtka, czapka"
    else if (t <= 14) items = "Lekka kurtka"
    else if (t >= 25) items = "Lekkie ubranie"
    else items = "Lekka warstwa"
    if (gust_max != "" && gust_max >= 30) items = items ", osłona od wiatru"
    if (rain_max != "" && rain_max >= 50) items = items ", parasol"
    outfit = items

    sum = 25 * (t <= -10 || t >= 35 ? 20 : t < 0 || t > 30 ? 40 : t < 5 || t > 25 ? 60 : t < 10 || t > 22 ? 80 : 100)
    total = 25
    i = higher(wind_max, gust_max)
    if (i != "") {
        sum += 20 * (i >= 50 ? 20 : i >= 40 ? 40 : i >= 30 ? 60 : i >= 20 ? 80 : 100); total += 20
    }
    if (rain_max != "") {
        sum += 20 * (rain_max >= 80 ? 20 : rain_max >= 60 ? 40 : rain_max >= 40 ? 60 : rain_max >= 20 ? 80 : 100); total += 20
    }
    if (known(aqi)) {
        sum += 20 * (aqi >= 80 ? 20 : aqi >= 60 ? 40 : aqi >= 40 ? 65 : aqi >= 20 ? 85 : 100); total += 20
    }
    if (uv_max != "") {
        sum += 15 * (uv_max >= 8 ? 20 : uv_max >= 6 ? 45 : uv_max >= 3 ? 75 : 100); total += 15
    }

    hazard = storm || (known(aqi) && aqi >= 80) || (gust_max != "" && gust_max >= 60) ||
        (known(dmin[first_day]) && dmin[first_day] <= -10) ||
        (known(dmax[first_day]) && dmax[first_day] >= 35) ||
        temp <= -10 || temp >= 35 || (uv_max != "" && uv_max >= 8)
    score = hazard ? 0 : (total >= 60 ? int(sum / total + 0.5) : "")
    verdict = hazard ? "niekorzystne" : score == "" ? "brak oceny" : \
        score >= 85 ? "bardzo dobre" : score >= 70 ? "dobre" : \
        score >= 50 ? "umiarkowane" : score >= 30 ? "trudne" : "niekorzystne"
}

function header(    x, status, level) {
    x = text(24, 38, LOCATION, "b28")
    text(x + 22, 38, weekday_name[weekday] ", " day_of_month " " month_name[month], "r20")
    status = (OFFLINE + 0 ? "brak sieci · dane z " : "zaktualizowano ") \
        hhmm((FETCHED + 0 ? FETCHED : EPOCH) + offset)
    if (known(BATTERY)) {
        level = BATTERY > 100 ? 100 : BATTERY + 0
        right(776, 37, round(level) "%", "b16")
        rect(690, 22, 38, 18, 0); rect(693, 25, 32, 12, 15)
        rect(728, 27, 4, 8, 0); rect(695, 27, 28 * level / 100, 8, 0)
        right(678, 37, status, "r16")
    } else right(776, 37, status, "r16")
    rect(24, 52, 752, 3, 0)
}

function detail(x, y, label, value) {
    text(x, y, label, "r16")
    text(x, y + 31, value, "b28")
}

function current_weather(    f, x, left, size_icon, room, n, i, y, s, extra, size) {
    s = round(temp) ""
    f = length(s) <= 2 ? "b120" : "b84"
    # Wide two-digit temperatures get a smaller icon to keep room for text.
    left = 180; size_icon = 150
    if (left + width(s "°", f) > 340) { left = 156; size_icon = 128 }
    icon(code, isday, left - size_icon / 2 - 5, 134, size_icon)
    x = text(left, 176, s "°", f) + 12
    if (x < 320) x = 320
    room = 494 - x

    s = describe(code)
    split("b28 b20 b16", size, " ")
    for (i = 1; i <= 3; i++) {
        f = size[i]
        n = wrap(s, f, room, 2)
        if (n) break
    }
    if (!n) { n = 1; lines[1] = s }
    y = n > 1 ? 100 : 114
    for (i = 1; i <= n; i++) { text(x, y, lines[i], f); y += 30 }
    extra = "odczuwalna " degrees(feels)
    text(x, y + 2, extra, width(extra, "r20") <= room ? "r20" : "r16")
    extra = "dziś " degrees(dmin[first_day]) " / " degrees(dmax[first_day])
    text(x, y + 32, extra, width(extra, "r20") <= room ? "r20" : "r16")

    detail(32, 228, "Wiatr", amount(wind, " km/h"))
    detail(196, 228, "Porywy", amount(gust, " km/h"))
    detail(360, 228, "Wilgotność", amount(humidity, "%"))
    detail(32, 292, "Opady", amount(hrain[first_hour], "%"))
    detail(196, 292, "Wschód", substr(rise[first_day], 12, 5))
    detail(360, 292, "Zachód", substr(set[first_day], 12, 5))
}

function air_card(    i, x, name, marker) {
    card(500, 66, 276, 132)
    text(514, 90, "Jakość powietrza", "b16")
    if (!known(aqi)) {
        text(514, 136, "brak danych", "b20")
        return
    }
    name = aqi < 20 ? "dobra" : aqi < 40 ? "zadowalająca" : aqi < 60 ? "umiarkowana" : \
        aqi < 80 ? "zła" : aqi <= 100 ? "bardzo zła" : "ekstremalnie zła"
    x = text(514, 138, round(aqi) "", "b46") + 12
    text(x, 136, name, width(name, "b20") <= 768 - x ? "b20" : "b16")
    for (i = 0; i < 5; i++) rect(514 + i * 50, 155, 50, 10, i == 4 ? 0 : 13 - i * 3)
    marker = 514 + 250 * (aqi > 100 ? 1 : aqi / 100)
    for (i = 0; i < 7; i++) rect(marker - 6 + i, 147 + i, 13 - 2 * i, 1, 0)
    text(514, 186, "PM2.5 " amount(pm25, "") "  PM10 " amount(pm10, "") " µg/m³", "r16")
}

function advice_cards(    n, i, rest, f) {
    card(500, 204, 276, 70)
    text(514, 226, "Co założyć?", "r16")
    n = wrap(outfit, "b16", 252, 2)
    if (!n) { wrap(outfit, "b16", 252, 9); n = 2 }
    for (i = 1; i <= n; i++) text(514, 228 + i * 19, lines[i], "b16")

    card(500, 280, 276, 54)
    # A blocked rating shows only the verdict; long ratings drop "/100".
    if (score == "" || score == 0) {
        text(514, 314, "Bieganie", "b20")
        right(764, 314, verdict, "r16")
        return
    }
    rest = "/100 · " verdict
    if (width("Bieganie", "b20") + width(score "", "b28") + width(rest, "r16") > 233)
        rest = "· " verdict
    f = width("Bieganie", "b20") + width(score "", "b28") + width(rest, "r16") > 233 ? "b16" : "b20"
    text(514, 314, "Bieganie", f)
    right(764, 314, rest, "r16")
    right(764 - width(rest, "r16") - 5, 314, score "", "b28")
}

function hour_strip(    i, n, x) {
    rect(24, 342, 752, 2, 0)
    for (n = 0; n < 6; n++) {
        i = first_hour + 1 + n
        if (i > hours) break
        x = 87 + n * 125
        center(x, 364, substr(htime[i], 12, 5), "r16")
        icon(hcode[i], hday[i], x - 22, 392, 54)
        text(x + 10, 402, degrees(htemp[i]), "b20")
        center(x, 434, "opad " amount(hrain[i], "%"), "r16")
    }
}

function day_strip(    i, n, x, label, high, low, start) {
    rect(24, 445, 752, 2, 0)
    for (n = 0; n < 5; n++) {
        i = first_day + n
        if (i > days) break
        x = 99 + n * 150
        if (n) rect(x - 76, 454, 2, 138, 12)
        label = n == 0 ? "Dziś" : n == 1 ? "Jutro" : short_name[(weekday + n) % 7]
        center(x, 472, label, "b20")
        icon(dcode[i], 1, x, 510, 68)
        high = degrees(dmax[i]); low = " " degrees(dmin[i])
        start = x - (width(high, "b20") + width(low, "r20")) / 2
        text(text(start, 566, high, "b20"), 566, low, "r20")
        center(x, 588, "opad " amount(pmax[i], "%"), "r16")
    }
}

BEGIN {
    FS = ","
    split("niedziela poniedziałek wtorek środa czwartek piątek sobota", list, " ")
    for (i = 1; i <= 7; i++) weekday_name[i - 1] = list[i]
    split("Nd. Pon. Wt. Śr. Czw. Pt. Sob.", list, " ")
    for (i = 1; i <= 7; i++) short_name[i - 1] = list[i]
    split("stycznia lutego marca kwietnia maja czerwca lipca sierpnia września października listopada grudnia", month_name, " ")
    split("21 47 75", cloud_x, " "); split("53 38 51", cloud_y, " "); split("17 25 19", cloud_r, " ")
}

{ sub(/\r$/, "") }
$0 == "" { section = ""; next }
$1 == "latitude" { section = "meta"; next }
$1 == "time" {
    if ($0 ~ /apparent_temperature/) section = "current"
    else if ($0 ~ /sunrise/) section = "daily"
    else if ($0 ~ /precipitation_probability/) section = "hourly"
    else if ($0 ~ /european_aqi/) section = "air"
    else section = ""
    next
}
section == "meta" { offset = $4 + 0 }
section == "current" && NF >= 8 {
    temp = $2; feels = $3; humidity = $4; code = $5 + 0; wind = $6; gust = $7; isday = $8 + 0
}
section == "hourly" && NF >= 8 {
    htime[++hours] = $1; htemp[hours] = $2; hrain[hours] = $3; hcode[hours] = $4 + 0
    hwind[hours] = $5; hgust[hours] = $6; huv[hours] = $7; hday[hours] = $8 + 0
}
section == "daily" && NF >= 8 {
    dtime[++days] = $1; dcode[days] = $2 + 0; dmax[days] = $3; dmin[days] = $4
    rise[days] = $5; set[days] = $6; pmax[days] = $7; uvmax[days] = $8
}
section == "air" && NF >= 4 { aqi = $2; pm25 = $3; pm10 = $4 }

END {
    if (!known(temp) || hours < 1 || days < 1) exit 1
    load_font()
    if (!loaded) exit 1

    # Older data (offline) is shifted to the current day and hour.
    local_time(EPOCH + offset)
    now_hour = today "T" substr(hhmm(EPOCH + offset), 1, 2)
    for (first_day = 1; first_day <= days; first_day++)
        if (dtime[first_day] >= today) break
    for (first_hour = 1; first_hour <= hours; first_hour++)
        if (substr(htime[first_hour], 1, 13) >= now_hour) break
    if (first_day > days || first_hour > hours) exit 1

    blank = run(15, 600)
    for (i = 0; i < 800; i++) fb[i] = blank
    recommend()
    header()
    current_weather()
    air_card()
    advice_cards()
    hour_strip()
    day_strip()

    printf "P5\n600 800\n255\n"
    for (i = 0; i < 800; i++) printf "%s", fb[i]
}
