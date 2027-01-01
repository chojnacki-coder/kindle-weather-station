BEGIN {
    FS = ","
    section = ""
    headers = 0
    current_valid = 0
    forecast_count = 0
}

$1 == "time" && $2 ~ /^temperature_2m/ {
    headers++
    if (headers == 1) {
        section = "current"
    } else if (headers == 2) {
        section = "hourly"
    } else {
        section = ""
    }
    next
}

section == "current" && !current_valid {
    if (NF < 5 || !valid_time($1) || !is_number($2) ||
        !is_number($3) || !is_number($4) || !is_number($5)) {
        failed = 1
        next
    }
    current_time = $1
    current_temp = $2
    current_feels = $3
    current_humidity = $4
    current_code = $5
    current_valid = 1
    next
}

section == "hourly" && $1 ~ /^[0-9]/ {
    if (NF < 4 || !valid_time($1) || !is_number($2) || !is_number($4)) {
        next
    }
    if ($1 > current_time && forecast_count < 2) {
        forecast_time[++forecast_count] = $1
        forecast_temp[forecast_count] = $2
        forecast_rain[forecast_count] = is_number($3) ? $3 : "--"
    }
}

function is_number(value) {
    return value ~ /^-?[0-9]+([.][0-9]+)?$/
}

function valid_time(value) {
    return value ~ /^[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]T[0-9][0-9]:[0-9][0-9]$/
}

function describe_code(code) {
    if (code == 0) return "Bezchmurnie"
    if (code == 1) return "Pogodnie"
    if (code == 2) return "Czesc. zachmurzenie"
    if (code == 3) return "Pochmurno"
    if (code == 45 || code == 48) return "Mgliscie"
    if (code >= 51 && code <= 57) return "Mzawka"
    if (code >= 61 && code <= 67) return "Deszcz"
    if (code >= 71 && code <= 77) return "Snieg"
    if (code >= 80 && code <= 82) return "Przelotny deszcz"
    if (code >= 85 && code <= 86) return "Przelotny snieg"
    if (code >= 95 && code <= 99) return "Burza"
    return "Warunki nieznane"
}

END {
    if (failed || !current_valid || forecast_count < 2) {
        print "Incomplete or invalid Open-Meteo CSV response." > "/dev/stderr"
        exit 1
    }

    printf "Pogoda %s %s\n", substr(current_time, 12, 5), describe_code(current_code)
    printf "%sC odcz%sC wilg%s\n",
        current_temp, current_feels, current_humidity
    for (i = 1; i <= forecast_count; i++) {
        if (i > 1) printf " "
        printf "%sh %sC op%s",
            substr(forecast_time[i], 12, 2), forecast_temp[i], forecast_rain[i]
    }
    printf "\n"
}
