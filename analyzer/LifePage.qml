import QtQuick
import QtQuick.Layouts
import Workout

// LifePage ("Alltag") : the "Heute" part of the phone (daily plan from Life
// Reset): how the days went, study time, prayers, every task, and how training
// goes together with the rest of the day. Follows the date range of the bar on
// top (the exercise and muscle filters do not apply here).
//
//   Tage                  calendar, result per week, XP added up
//   Lernen                hours per week, subjects, time of day, weekday
//   Gebete und Aufgaben   the five prayers, morning / day / evening, every task
//   Zusammenhänge         week by week side by side, days with and without training, attributes
DashPage {
    id: page
    minimumHeight: empty ? 400 : 2560 + Math.max(260, tasks.length * 24 + 70)

    readonly property var weekdayNames: ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"]
    readonly property var weekdayLong: ["Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag", "Sonntag"]
    readonly property var statusText: ({ full: "starker Tag", min: "Minimum geschafft", miss: "verpasst", open: "läuft noch" })
    readonly property var sectionText: ({ morgen: "Morgen", tag: "Tag", abend: "Abend" })
    readonly property var kindText: ({ min: "MIN", core: "", bonus: "Bonus" })

    property var totals: ({})
    property var days: []
    property var weeks: []
    property var xpRows: []
    property var subjects: []
    property var hours: []
    property var weekday: []
    property var prayers: []
    property var tasks: []
    property var sections: []
    property var attrs: []
    property var balance: []
    property var gymEffect: []
    readonly property bool empty: !(totals.days > 0)

    onRefresh: {
        totals = backend.rows("v_life_totals")[0] || {}
        days = backend.rows("v_life_days")
        weeks = backend.rows("v_life_status_week")
        xpRows = backend.rows("v_life_xp")
        subjects = backend.rows("v_life_subjects")
        hours = backend.rows("v_life_study_hours")
        weekday = backend.rows("v_life_study_weekday")
        prayers = backend.rows("v_life_prayers")
        tasks = backend.rows("v_life_tasks")
        sections = backend.rows("v_life_sections_week")
        attrs = backend.rows("v_life_attrs")
        balance = backend.rows("v_life_balance_week")
        gymEffect = backend.rows("v_life_gym_effect")
    }

    function n1(value) { return Theme.num(value, 1).replace(",0", "") }
    function plural(count, one, many) { return n1(count) + " " + (count === 1 ? one : many) }
    function pct(value) { return Theme.num(value || 0, 0) + " %" }
    function hours1(minutes) { return n1((minutes || 0) / 60) + " Std" }
    function weekLabel(iso) { return Theme.day(iso) }

    // ---------- the calendar: one row per weekday, one column per week ----------
    readonly property var calColumns: weeks.map(function (w) { return weekLabel(w.week_start) })
    readonly property var calRows: buildCalendar()
    function statusCell(d) {
        var tip = Theme.dayYear(d.day) + ": " + page.statusText[d.status] + ", " + d.xp + " XP"
                  + (d.study_min > 0 ? ", " + Theme.duration(d.study_min) + " gelernt" : "")
                  + (d.prayers_total > 0 ? ", Gebete " + d.prayers_done + "/" + d.prayers_total : "")
                  + (d.gym ? ", Training" : "")
        if (d.status === "full") return { color: Theme.ok, strength: 1, tip: tip }
        if (d.status === "min") return { color: Theme.warn, strength: 0.75, tip: tip }
        if (d.status === "miss") return { color: Theme.high, strength: 0.55, tip: tip }
        return { color: Theme.accent, strength: 0.25, tip: tip }
    }
    function buildCalendar() {
        var rows = []
        for (var r = 0; r < 7; r++)
            rows.push({ label: weekdayNames[r], cells: [] })
        var byWeek = {}
        for (var i = 0; i < days.length; i++) {
            var d = days[i]
            if (!byWeek[d.week_start]) byWeek[d.week_start] = {}
            byWeek[d.week_start][d.weekday] = d
        }
        for (var w = 0; w < weeks.length; w++) {
            var week = byWeek[weeks[w].week_start] || {}
            for (var k = 0; k < 7; k++) {
                var day = week[k + 1]
                rows[k].cells.push(day ? statusCell(day) : { empty: true, color: Theme.line, strength: 0, tip: "" })
            }
        }
        return rows
    }

    // ---------- morning / day / evening week by week ----------
    readonly property var sectionRows: buildSections()
    function buildSections() {
        var order = ["morgen", "tag", "abend"], rows = []
        for (var s = 0; s < order.length; s++) {
            var row = { label: sectionText[order[s]], cells: [] }
            for (var w = 0; w < weeks.length; w++) {
                var found = null
                for (var i = 0; i < sections.length; i++)
                    if (sections[i].section === order[s] && sections[i].week_start === weeks[w].week_start) found = sections[i]
                row.cells.push(found ? { color: Theme.ok, strength: 0.15 + 0.85 * found.pct / 100,
                                         tip: sectionText[order[s]] + ", Woche ab " + weekLabel(weeks[w].week_start) + ": "
                                              + found.done + " von " + found.tasks + " erledigt (" + pct(found.pct) + ")" }
                                     : { empty: true, color: Theme.line, strength: 0, tip: "" })
            }
            rows.push(row)
        }
        return rows
    }

    // ---------- week by week side by side ----------
    readonly property var balanceRows: buildBalance()
    function maxOf(key) {
        var m = 0
        for (var i = 0; i < balance.length; i++) m = Math.max(m, balance[i][key] || 0)
        return m
    }
    function buildBalance() {
        var defs = [
            { label: "Trainings", key: "workouts", color: Theme.high, scale: Math.max(1, maxOf("workouts")),
              text: function (b) { return plural(b.workouts, "Training", "Trainings") } },
            { label: "Lernzeit", key: "study_min", color: Theme.cyber ? Theme.cyan : Theme.accent, scale: Math.max(1, maxOf("study_min")),
              text: function (b) { return hours1(b.study_min) + " gelernt" } },
            { label: "Gebete", key: "prayers_pct", color: Theme.cyber ? Theme.soul : Theme.gold, scale: 100,
              text: function (b) { return "Gebete " + pct(b.prayers_pct) } },
            { label: "Aufgaben", key: "tasks_pct", color: Theme.ok, scale: 100,
              text: function (b) { return "Aufgaben " + pct(b.tasks_pct) } },
            { label: "Serie gehalten", key: "kept_days", color: Theme.warn, scale: 7,
              text: function (b) { return b.kept_days + " von " + b.days + " Tagen gehalten, " + b.full_days + " stark" } }
        ]
        var rows = []
        for (var k = 0; k < defs.length; k++) {
            var def = defs[k], row = { label: def.label, cells: [] }
            for (var w = 0; w < balance.length; w++) {
                var b = balance[w], v = b[def.key] || 0
                row.cells.push(v > 0 ? { color: def.color, strength: 0.18 + 0.82 * Math.min(1, v / def.scale),
                                         tip: "Woche ab " + weekLabel(b.week_start) + ": " + def.text(b) }
                                     : { empty: true, color: Theme.line, strength: 0, tip: "Woche ab " + weekLabel(b.week_start) + ": " + def.text(b) })
            }
            rows.push(row)
        }
        return rows
    }

    function effectRow(trained) {
        for (var i = 0; i < gymEffect.length; i++)
            if (gymEffect[i].trained === trained) return gymEffect[i]
        return null
    }
    readonly property var effectModel: buildEffect()
    function buildEffect() {
        var on = effectRow(1), off = effectRow(0), list = []
        var add = function (label, row, key, extra) {
            if (row) list.push({ label: label, value: row[key] || 0, valueText: pct(row[key]),
                                 tip: label + ": " + pct(row[key]) + " (" + plural(row.days, "Tag", "Tage") + ")" + (extra || "") })
        }
        add("Serie gehalten · mit Training", on, "kept_pct")
        add("Serie gehalten · ohne", off, "kept_pct")
        add("Starker Tag · mit Training", on, "strong_pct")
        add("Starker Tag · ohne", off, "strong_pct")
        add("Gebete · mit Training", on, "prayers_pct")
        add("Gebete · ohne", off, "prayers_pct")
        return list
    }

    ColumnLayout {
        anchors.fill: parent
        spacing: 16

        Card {
            visible: page.empty
            Layout.fillWidth: true
            Layout.preferredHeight: 150
            title: "Noch keine Daten aus dem Heute-Teil"
            Text {
                anchors.fill: parent
                wrapMode: Text.WordWrap
                color: Theme.muted
                font.pixelSize: 14
                text: "Ab Version 1.2 hat die iPhone-App den Bereich „Heute“: Tagesplan, Gebete und Lernzeit. "
                      + "Exportiere am iPhone und importiere die Datei auf der Seite „Daten“. "
                      + "Dann siehst du hier, wie deine Tage laufen, wie viel du lernst und wie Training und Alltag zusammenhängen. "
                      + "Liegt der gewählte Zeitraum vor deinen ersten Tagen, wähle oben einen anderen."
            }
        }

        // ---------- the numbers on top ----------
        RowLayout {
            visible: !page.empty
            Layout.fillWidth: true
            spacing: 16
            StatTile { Layout.fillWidth: true; label: "Serie gehalten"; value: page.totals.success_pct || 0; suffix: " %"
                       note: (page.totals.strong_days || 0) + " stark · " + (page.totals.min_days || 0) + " Minimum · " + (page.totals.missed_days || 0) + " verpasst" }
            StatTile { Layout.fillWidth: true; label: "Längste Serie"; value: page.totals.best_run || 0; suffix: " Tage"
                       note: "ohne Lücke · auf dem iPhone: " + (page.totals.best_streak_phone || 0) }
            StatTile { Layout.fillWidth: true; label: "Gelernt"; value: (page.totals.study_min || 0) / 60; decimals: 1; suffix: " Std"
                       note: "im Schnitt " + Theme.duration(page.totals.study_avg_min || 0) + " pro Tag" }
            StatTile { Layout.fillWidth: true; label: "Gebete"; value: page.totals.prayers_pct || 0; suffix: " %"; note: "der Gebete abgehakt" }
            StatTile { Layout.fillWidth: true; label: "XP"; value: page.totals.xp || 0
                       note: (page.totals.gym_days || 0) + " Trainingstage · " + (page.totals.days || 0) + " Tage" }
        }

        // ================= Tage =================
        Text { visible: !page.empty; text: "Tage"; color: Theme.text; font.pixelSize: 20; font.weight: Font.Bold }
        Card {
            visible: !page.empty
            Layout.fillWidth: true
            Layout.preferredHeight: 250
            title: "Kalender"
            note: "grün = stark · gelb = Minimum · rot = verpasst"
            MatrixChart { anchors.fill: parent; columns: page.calColumns; rows: page.calRows }
        }
        RowLayout {
            visible: !page.empty
            Layout.fillWidth: true
            Layout.preferredHeight: 290
            spacing: 16
            Card {
                Layout.fillWidth: true; Layout.fillHeight: true; Layout.preferredWidth: 100
                title: "So liefen die Wochen"
                StackedBarChart {
                    anchors.fill: parent
                    series: [ { name: "Stark", color: Theme.ok }, { name: "Minimum", color: Theme.warn }, { name: "Verpasst", color: Theme.high } ]
                    model: page.weeks.map(function (w) {
                        return { label: page.weekLabel(w.week_start), values: [w.full_days, w.min_days, w.miss_days], faded: w.open_days > 0,
                                 tip: "Woche ab " + page.weekLabel(w.week_start) + ": " + w.full_days + " stark, " + w.min_days + " Minimum, "
                                      + w.miss_days + " verpasst" + (w.open_days > 0 ? ", " + w.open_days + " offen" : "") + " · " + w.xp + " XP" }
                    })
                }
            }
            Card {
                Layout.fillWidth: true; Layout.fillHeight: true; Layout.preferredWidth: 100
                title: "XP aufsummiert"
                note: page.xpRows.length > 0 ? page.xpRows[page.xpRows.length - 1].total_xp + " XP" : ""
                LineChart {
                    anchors.fill: parent
                    fromZero: true
                    markers: page.xpRows.length <= 45
                    points: page.xpRows.map(function (r) {
                        return { x: Theme.dayNumber(r.day), y: r.total_xp, label: Theme.day(r.day), gold: r.status === "full",
                                 tip: Theme.dayYear(r.day) + ": +" + r.xp + " XP (" + page.statusText[r.status] + "), zusammen " + r.total_xp + " XP" }
                    })
                }
            }
        }

        // ================= Lernen =================
        Text { visible: !page.empty; text: "Lernen"; color: Theme.text; font.pixelSize: 20; font.weight: Font.Bold }
        RowLayout {
            visible: !page.empty
            Layout.fillWidth: true
            Layout.preferredHeight: 290
            spacing: 16
            Card {
                Layout.fillWidth: true; Layout.fillHeight: true; Layout.preferredWidth: 100
                title: "Lernstunden pro Woche"
                note: "Linie: 2 Std pro Tag"
                BarChart {
                    anchors.fill: parent
                    bandMin: 14; bandMax: 14
                    model: page.weeks.map(function (w) {
                        return { label: page.weekLabel(w.week_start), value: Math.round(w.study_min / 6) / 10, faded: w.open_days > 0,
                                 tip: "Woche ab " + page.weekLabel(w.week_start) + ": " + page.hours1(w.study_min)
                                      + " (" + Theme.duration(w.study_min / Math.max(1, w.days)) + " pro Tag)" }
                    })
                }
            }
            Card {
                Layout.fillWidth: true; Layout.fillHeight: true; Layout.preferredWidth: 100
                title: "Fächer"
                DonutChart {
                    anchors.fill: parent
                    unit: "Std"
                    model: page.subjects.slice(0, 6).map(function (s, i) {
                        return { label: s.subject, value: Math.round(s.minutes / 6) / 10, color: Theme.seriesColor(i),
                                 tip: s.subject + ": " + page.hours1(s.minutes) + " in " + page.plural(s.sessions, "Einheit", "Einheiten") + " (" + page.pct(s.share_pct) + ")" }
                    })
                }
            }
        }
        RowLayout {
            visible: !page.empty
            Layout.fillWidth: true
            Layout.preferredHeight: 290
            spacing: 16
            Card {
                Layout.fillWidth: true; Layout.fillHeight: true; Layout.preferredWidth: 100
                title: "Wann du lernst (Beginn, Minuten)"
                BarChart {
                    anchors.fill: parent
                    model: page.hours.map(function (r) {
                        return { label: r.hour + " h", value: r.minutes,
                                 tip: r.hour + ":00 bis " + r.hour + ":59 Uhr begonnen: " + page.plural(r.sessions, "Einheit", "Einheiten") + ", " + Theme.duration(r.minutes) }
                    })
                }
            }
            Card {
                Layout.fillWidth: true; Layout.fillHeight: true; Layout.preferredWidth: 100
                title: "Lernzeit nach Wochentag (Schnitt, Minuten)"
                BarChart {
                    anchors.fill: parent
                    model: page.weekday.map(function (r) {
                        return { label: page.weekdayNames[r.weekday - 1], value: Math.round(r.avg_min),
                                 tip: page.weekdayLong[r.weekday - 1] + ": im Schnitt " + Theme.duration(r.avg_min) + " (" + page.plural(r.days, "Tag", "Tage")
                                      + ", Serie an " + r.kept_days + " gehalten)" }
                    })
                }
            }
        }

        // ================= Gebete und Aufgaben =================
        Text { visible: !page.empty; text: "Gebete und Aufgaben"; color: Theme.text; font.pixelSize: 20; font.weight: Font.Bold }
        RowLayout {
            visible: !page.empty
            Layout.fillWidth: true
            Layout.preferredHeight: 290
            spacing: 16
            Card {
                Layout.fillWidth: true; Layout.fillHeight: true; Layout.preferredWidth: 100
                title: "Die fünf Gebete"
                HBarChart {
                    anchors.fill: parent
                    model: page.prayers.map(function (p) {
                        return { label: p.name, value: p.pct, valueText: page.pct(p.pct), color: Theme.cyber ? Theme.soul : Theme.gold,
                                 tip: p.name + ": an " + p.done + " von " + p.days + " Tagen (" + page.pct(p.pct) + ")" }
                    })
                }
            }
            Card {
                Layout.fillWidth: true; Layout.fillHeight: true; Layout.preferredWidth: 100
                title: "Morgen, Tag und Abend"
                note: "je voller, desto mehr erledigt"
                MatrixChart { anchors.fill: parent; columns: page.calColumns; rows: page.sectionRows }
            }
        }
        Card {
            visible: !page.empty
            Layout.fillWidth: true
            Layout.preferredHeight: Math.max(260, page.tasks.length * 24 + 70)
            title: "Jede Aufgabe: wie oft erledigt"
            note: "an den Tagen, an denen sie im Plan steht"
            HBarChart {
                anchors.fill: parent
                model: page.tasks.map(function (t) {
                    var color = t.kind === "min" ? Theme.warn : t.kind === "bonus" ? (Theme.cyber ? Theme.violet : Theme.muted)
                              : t.attr === "sel" ? (Theme.cyber ? Theme.soul : Theme.gold) : Theme.ok
                    return { label: t.text + (page.kindText[t.kind] ? "  · " + page.kindText[t.kind] : ""), value: t.pct, valueText: page.pct(t.pct), color: color,
                             tip: t.text + " (" + page.sectionText[t.section] + "): an " + t.done + " von " + t.days + " Tagen" }
                })
            }
        }

        // ================= Zusammenhänge =================
        Text { visible: !page.empty; text: "Zusammenhänge"; color: Theme.text; font.pixelSize: 20; font.weight: Font.Bold }
        Card {
            visible: !page.empty
            Layout.fillWidth: true
            Layout.preferredHeight: 230
            title: "Woche für Woche nebeneinander"
            note: "je voller die Farbe, desto mehr in dieser Woche"
            MatrixChart { anchors.fill: parent; columns: page.balance.map(function (b) { return page.weekLabel(b.week_start) }); rows: page.balanceRows }
        }
        RowLayout {
            visible: !page.empty
            Layout.fillWidth: true
            Layout.preferredHeight: 290
            spacing: 16
            Card {
                Layout.fillWidth: true; Layout.fillHeight: true; Layout.preferredWidth: 100
                title: "Tage mit und ohne Training"
                note: {
                    var on = page.effectRow(1), off = page.effectRow(0)
                    return on && off ? "Lernzeit: " + Theme.duration(on.avg_study_min) + " mit, " + Theme.duration(off.avg_study_min) + " ohne" : ""
                }
                HBarChart { anchors.fill: parent; model: page.effectModel }
            }
            Card {
                Layout.fillWidth: true; Layout.fillHeight: true; Layout.preferredWidth: 100
                title: "Attribute (XP im Zeitraum)"
                HBarChart {
                    anchors.fill: parent
                    model: page.attrs.map(function (a, i) {
                        var colors = ["#4FB3BF", "#B0454F", "#5E9E80", "#B04C7C", "#C9A24A", "#E2D9C4"]
                        return { label: a.short + "  " + a.name, value: a.xp, valueText: a.xp + " XP", color: colors[i % colors.length],
                                 tip: a.name + ": " + a.xp + " XP" + (a.attr === "int" ? " (mit Lernzeit)" : a.attr === "str" ? " (mit harten Sätzen)" : "") }
                    })
                }
            }
        }
    }
}
