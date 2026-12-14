"""Mazání projektů v dočasném profilu Chromia včetně restartu PWA bez sítě."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
from shutil import copytree, which
from tempfile import TemporaryDirectory
from threading import Thread

from playwright.sync_api import expect, sync_playwright


class Static(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def start(browser, profile, url, errors, offline=False):
    ctx = browser.launch_persistent_context(
        profile, executable_path=which("chromium"), has_touch=True, is_mobile=True,
        viewport=dict(width=800, height=480))
    ctx.set_offline(offline)
    page = ctx.pages[0]
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.set_default_timeout(6000)
    page.goto(url)
    return page


def stored(page):
    return page.evaluate("JSON.parse(localStorage.getItem('herni-dilna-v1'))")


def confirm(page):
    page.tap("#confirmRemove")
    expect(page.locator("#remove")).not_to_be_visible()


def run(browser, folder, url):
    errors = []
    profile = folder / "profile"
    page = start(browser, profile, url, errors)
    page.get_by_role("button", name="Přeskočit", exact=True).tap()
    expect(page.locator("#status")).to_have_text("✓ Uloženo")
    page.evaluate("navigator.serviceWorker.ready.then(r=>r.scope)")
    first = stored(page)["items"][0]
    first.update(name="Dvojče", world=4)
    other = dict(first, world=6)
    last = dict(first, name="<b>Poslední</b>", world=2)
    seed = dict(items=[first, other, last], current=1, tour=0)
    page.evaluate("d=>localStorage.setItem('herni-dilna-v1',JSON.stringify(d))", seed)
    page.reload()
    page.fill("#name", "Otevřená")
    expect(page.locator("#status")).to_have_text("✓ Uloženo")
    page.tap("#library")
    trash = page.locator("#list .trash")
    expect(trash).to_have_count(3)
    trash.last.tap()
    expect(page.locator("#removeName")).to_have_text(last["name"])
    assert not page.locator("#removeName b").count()
    expect(page.locator("#keep")).to_be_focused()
    page.tap("#keep")
    other["name"] = "Otevřená"
    assert stored(page) == seed

    # Záloha i odstranění se musí týkat vybrané hry, přestože je otevřená jiná.
    trash.first.tap()
    with page.expect_download() as downloaded:
        page.tap("#backupGame")
    backup = folder / "zaloha.json"
    assert downloaded.value.suggested_filename == "Dvojče.json"
    downloaded.value.save_as(backup)
    assert json.loads(backup.read_bytes()) == first
    assert stored(page) == seed
    rows = page.locator("#list .gameRow")
    confirm(page)
    expect(rows).to_have_count(2)
    assert stored(page) == dict(items=[other, last], current=0, tour=0)
    page.tap("#close")
    page.tap("#undo")
    expect(page.locator("#name")).to_have_value("Dvojče")
    expect(page.locator("#status")).to_have_text("✓ Uloženo")
    other["name"] = "Dvojče"
    page.tap("#library")
    page.set_input_files("#file", backup)
    expect(page.locator("#name")).to_have_value("Dvojče")
    expect(page.locator("#status")).to_have_text("✓ Uloženo")
    page.tap("#library")
    # Dvě stejnojmenné hry. Smaž otevřenou kopii, druhá musí přežít.
    trash.last.tap()
    expect(page.locator("#removeInfo")).to_contain_text("Právě otevřená")
    confirm(page)
    assert stored(page) == dict(items=[other, last], current=1, tour=0)
    page.context.close()

    page = start(browser, profile, url, errors, offline=True)
    expect(page.locator("#name")).to_have_value(last["name"])
    page.tap("#library")
    trash = page.locator("#list .trash")
    expect(trash).to_have_count(2)
    trash.last.tap()
    confirm(page)
    assert stored(page)["items"] == [other]
    trash.first.tap()
    expect(page.locator("#removeInfo")).to_contain_text("Poslední v knihovně")
    confirm(page)
    expect(page.locator("#empty")).to_be_visible()
    assert stored(page)["items"] == []
    page.context.close()

    page = start(browser, profile, url, errors, offline=True)
    expect(page.locator("#empty")).to_be_visible()
    page.tap("#create")
    page.tap("#wizard nav:first-child button:last-child")
    expect(page.locator("#empty")).to_be_visible()
    page.set_input_files("#file", backup)
    expect(page.locator("#status")).to_have_text("✓ Uloženo")
    assert stored(page)["items"] == [first]

    # Neúspěšný zápis nesmí skrýt hru ani změnit uložená data.
    page.tap("#library")
    page.tap(".trash")
    page.evaluate("() => {Storage.prototype.setItem=()=>{throw new DOMException('QuotaExceededError')}}")
    page.tap("#confirmRemove")
    expect(page.locator("#removeError")).to_be_visible()
    page.tap("#keep")
    expect(page.locator(".trash")).to_have_count(1)
    assert stored(page)["items"] == [first]
    page.reload()
    page.tap("#library")
    page.tap(".trash")
    second = page.context.new_page()
    second.goto(url)
    second.fill("#name", "Změna v jiné kartě")
    expect(second.locator("#status")).to_have_text("✓ Uloženo")
    page.bring_to_front()
    page.tap("#confirmRemove")
    expect(page.locator("#removeError")).to_contain_text("Hry se změnily jinde")
    assert stored(page)["items"][0]["name"] == "Změna v jiné kartě"
    second.close()
    page.reload()
    page.tap("#library")
    page.tap(".trash")
    confirm(page)
    page.tap("#create")
    page.get_by_role("button", name="Přeskočit", exact=True).tap()
    expect(page.locator("#status")).to_have_text("✓ Uloženo")
    assert len(stored(page)["items"]) == 1
    assert not errors, errors
    page.context.close()


with TemporaryDirectory() as work, sync_playwright() as pw:
    folder = Path(work)
    site = folder / "site"
    copytree(Path(__file__).resolve().parents[1] / "studio", site / "games/studio")
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(Static, directory=site)) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            run(pw.chromium, folder, f"http://127.0.0.1:{server.server_port}/games/studio/")
        finally:
            server.shutdown()
    print("Knihovna, smazání, zálohy i dva restarty bez sítě prošly.")
