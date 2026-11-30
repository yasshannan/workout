"""Makes tests/fixtures/phone-db-<app version>.json: the phone app's database as the
current version stores it, filled the way you use the app (templates, an exported
and a finished workout, a running workout, body weight, measurements, settings,
since 1.2 days of the "Heute" part: ticked tasks, a prayer, study time, an exam,
and since 1.3 your own plan: times, prayer minutes, hidden / renamed / own tasks,
gym days, a study goal, the Quran page, an exam with target hours, a cardio distance).

Run it once for every release that changes how data is stored, and keep every
file: test_data_safety.py checks that the newest app still opens all of them
without losing a single record. Never edit an existing fixture.

    python tests/make_fixture.py
"""
import json, re, sys
from playwright.sync_api import sync_playwright, expect
from browser_db import ROOT, start_server, launch, dump

version = re.search(r"APP_VERSION = '([\d.]+)'", (ROOT / "phone/js/version.js").read_text()).group(1)
BASE = start_server() + "phone/"
with sync_playwright() as p:
    b = launch(p)
    ctx = b.new_context(viewport={"width": 393, "height": 798}, is_mobile=True, has_touch=True, accept_downloads=True)
    ctx.add_init_script("try { localStorage.setItem('lr.boot', 'off'); } catch (e) {}")   # no boot text
    page = ctx.new_page()
    page.goto(BASE + "#/home")
    expect(page.get_by_role("heading", name="Training")).to_be_visible()
    page.locator("#intro").wait_for(state="detached")
    # sample data: templates, a custom exercise, workouts, body weights
    page.goto(BASE + "#/backup")
    page.locator('input[type="file"]').set_input_files(str(ROOT / "shared/sample-data.json"))
    page.get_by_role("button", name="Importieren", exact=True).click()
    expect(page.get_by_text("Import fertig")).to_be_visible()
    # settings and a measurement
    page.goto(BASE + "#/settings")
    page.get_by_role("button", name="Dunkel", exact=True).click()
    page.goto(BASE + "#/measurements")
    page.get_by_label("Taille in cm").fill("81")
    page.get_by_role("button", name="Speichern").click()
    expect(page.get_by_text("Heute (korrigieren)")).to_be_visible()
    page.wait_for_timeout(300)
    # an export that is confirmed: workouts move to the archive, records stay
    page.goto(BASE + "#/backup")
    page.get_by_role("button", name="Exportieren", exact=True).click()
    with page.expect_download():
        page.get_by_role("button", name="Datei teilen / speichern").click()
    page.get_by_role("button", name=re.compile("angekommen")).click()
    page.wait_for_timeout(500)
    # one finished workout that is not exported yet, and one that is running
    for finish in (True, False):
        page.goto(BASE + "#/home")
        page.get_by_role("button", name="Training starten").click()
        page.get_by_role("button", name="+ Übung hinzufügen").click()
        page.get_by_placeholder("Übung suchen").fill("Bench")
        page.locator(".overlay .list-item").first.click()
        card = page.locator("#open-entry")
        card.get_by_label("Gewicht (kg)", exact=True).fill("60")
        card.get_by_label("Wiederholungen", exact=True).fill("8")
        page.get_by_role("button", name="✓ Satz speichern").click()
        page.wait_for_timeout(300)
        if finish and version >= "1.3":
            page.get_by_role("button", name="+ Übung hinzufügen").click()
            page.get_by_placeholder("Übung suchen").fill("Incline Treadmill")
            page.locator(".overlay .list-item").first.click()
            card = page.locator("#open-entry")
            card.get_by_label("Minuten", exact=True).fill("30")
            card.get_by_label("Distanz (km, freiwillig)", exact=True).fill("2,4")
            page.get_by_role("button", name="✓ Satz speichern").click()
            page.wait_for_timeout(300)
        if finish:
            page.get_by_role("button", name="Training beenden").click()
            page.locator(".sheet").get_by_role("button", name="Beenden").click()
            page.wait_for_timeout(300)
    # the Heute part: two tasks, a prayer, study time, an exam
    page.goto(BASE + "#/today")
    page.locator(".lr-item", has_text="Duschen").click()
    page.locator(".lr-item", has_text="Bett machen").click()
    page.locator(".lr-pc", has_text="Isha").click()
    page.locator(".lr-item", has_text="Lernen").click()
    page.locator(".sheet").get_by_label("Wann").fill("05:00")
    page.locator(".sheet").get_by_label("Fach").fill("Physik")
    page.locator(".sheet").get_by_role("button", name="✓  Speichern").click()
    page.locator("#lr-exams").get_by_role("button", name="+ Prüfung").click()
    page.locator(".sheet").get_by_label("Fach").fill("Physik")
    page.locator(".sheet").get_by_role("button", name="Speichern").click()
    page.wait_for_timeout(500)
    if version >= "1.3":
        page.evaluate("""async () => {
          const L = await import('/phone/js/life/core.js');
          const k = L.todayKey();
          await L.savePlan({ times: { wake: '06:30' }, offsets: { fajr: 2, isha: -3 }, hidden: { schach: k }, renamed: { duschen: 'Kalt duschen' },
            custom: [{ id: 'own-fixture1', text: 'Dehnen 10 Min', kind: 'core', sec: 'abend', attr: 'vit', since: k, custom: true }],
            gym: [{ from: k, gymO: [1, 4], gymU: [3, 6] }], ramadan: 'auto' });
          await L.changeStudy(k, (r) => { r.study.push({ at: '16:00', min: 50, sub: 'Mathe', ok: true, goal: 'Kapitel 3' }); });
          await L.setQuranPage(42);
          await L.addExam('Mathe', L.addDays(k, 30), 20);
        }""")
        page.wait_for_timeout(300)
    data = dump(page)
    data["stores"]["meta"]["records"] = [r for r in data["stores"]["meta"]["records"] if r["key"] != "updateBackup"]
    ctx.close(); b.close()
counts = {k: len(v["records"]) for k, v in data["stores"].items()}
out = ROOT / "tests/fixtures" / f"phone-db-{version}.json"
out.write_text(json.dumps({"appVersion": version, **data}, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
print("wrote", out.name, counts)
