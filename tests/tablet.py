"""Regrese PWA v izolovaném profilu a dočasné kopii webu. Vyžaduje Chromium a Playwright."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
from shutil import copytree, copy, which
import subprocess
import sys
from tempfile import TemporaryDirectory
from threading import Thread

from playwright.sync_api import expect, sync_playwright

root = Path(__file__).resolve().parents[1]
subprocess.run([sys.executable, root / "tests/release.py", "--check"], check=True)


class Static(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass

    def do_GET(self):
        # Různé verze ve stejné sekundě nesmějí sdílet Last-Modified.
        del self.headers["If-Modified-Since"]
        try:
            super().do_GET()
        except (BrokenPipeError, ConnectionResetError):
            pass  # Při neúspěšné kontrole integrity se ostatní požadavky zruší.


def resize_test(page):
    for w, h in [(568, 320), (640, 360), (800, 360), (800, 480), (960, 540),
                 (1024, 600), (1280, 720), (360, 740), (768, 1024)]:
        page.set_viewport_size(dict(width=w, height=h))
        page.evaluate("wizard()")
        for step in range(4):
            for scroll in [0, 5000]:
                assert page.evaluate("""y=>{
                  const box=document.querySelector('#wizard>section')
                  box.scrollTop=y
                  return Array.from(document.querySelectorAll('#wizard>nav:last-child button')).every(b=>{
                    const r=b.getBoundingClientRect()
                    return r.top>=0&&r.left>=0&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1&&
                      document.elementFromPoint(r.x+5,r.y+5)===b
                  })
                }""", scroll), (w, h, step)
            if step < 3:
                page.tap("#wizard .gold")
        expect(page.locator("#wizard .gold")).to_have_text("Dokončit")
        page.tap("#wizard>nav:last-child button:first-child")
        expect(page.locator("#wizard strong")).to_contain_text("3 / 4")
        page.tap("#wizard>nav:first-child button:last-child")
        if w > h:
            assert page.evaluate("""()=>{
              const r=document.querySelector('article canvas').getBoundingClientRect()
              return r.bottom<=innerHeight+1&&r.width>300&&document.body.scrollWidth<=innerWidth
            }"""), (w, h)
            page.evaluate("painter('A')")
            assert page.evaluate("""()=>{
              const r=document.querySelector('#pixels').getBoundingClientRect()
              return r.bottom<=innerHeight&&r.width>=innerHeight*.75&&
                     document.querySelector('#painter .gold').getBoundingClientRect().bottom<=innerHeight
            }"""), (w, h)
            page.evaluate("document.querySelector('#painter').close()")
    page.set_viewport_size(dict(width=800, height=480))


def test_app(ctx, url, site):
    page = ctx.pages[0]
    page.set_default_timeout(6000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    dev = ctx.new_cdp_session(page)
    dev.send("Page.enable")
    page.goto(url)
    manifest = dev.send("Page.getAppManifest")
    assert not manifest["errors"]
    assert manifest["manifest"]["startUrl"] == manifest["manifest"]["scope"] == url
    assert manifest["manifest"]["display"] == "kStandalone"
    page.locator("#wizard select").first.select_option("path")
    page.get_by_text("Přeskočit", exact=True).tap()
    expect(page.locator("#status")).to_have_text("✓ Uloženo")
    page.evaluate("navigator.serviceWorker.ready.then(r=>r.scope)")
    page.reload()
    assert page.evaluate("!!navigator.serviceWorker.controller")
    assert not dev.send("Page.getInstallabilityErrors")["installabilityErrors"]
    resize_test(page)
    for selector in ["header", "#painter", "#hud"]:
        if selector == "#painter":
            page.evaluate("painter('C')")
        if selector == "#hud":
            page.tap("#play")
        btn = page.locator(selector + " [data-full]")
        for state in ["true", "false"]:
            btn.tap()
            expect(btn).to_have_attribute("aria-pressed", state)
        if selector == "#painter":
            page.tap("#pixels")
            page.tap("#painter .gold")
        if selector == "#hud":
            page.tap("#back")
    page.fill("#name", "Moje kresba")
    expect(page.locator("#status")).to_have_text("✓ Uloženo")
    read = "localStorage.getItem('herni-dilna-v1')"
    page.wait_for_function("""()=>JSON.parse(localStorage.getItem('herni-dilna-v1')).items[0].name==='Moje kresba'""")
    saved = page.evaluate(read)
    assert json.loads(saved)["items"][0]["art"]
    page.evaluate("caches.open('jina-aplikace').then(()=>true)")
    initial = page.evaluate("caches.keys()")
    ctx.set_offline(True)
    page.reload()
    expect(page.locator("#name")).to_have_value("Moje kresba")
    assert page.evaluate(read) == saved
    ctx.set_offline(False)
    page.wait_for_load_state("networkidle")

    # Simulace neúplného nasazení a následné opravy bez zavření editoru.
    html = site / "studio/index.html"
    html.write_text(html.read_text().replace("<title>", "<title>Aktualizace – "))
    subprocess.run([sys.executable, site / "tests/release.py"], check=True)
    js = site / "studio/editor.js"
    original = js.read_bytes()
    js.write_bytes(original + b"\n// odlisna verze")
    update = """async()=>{
      const reg=await navigator.serviceWorker.getRegistration()
      // Chrome může po návratu sítě zahájit vlastní kontrolu ještě před update().
      if(!reg.installing&&!reg.waiting)await reg.update()
      const worker=reg.installing||reg.waiting
      if(!worker)return 'redundant'
      const done=new Promise(resolve=>{
        const check=()=>{
          if(['redundant','installed'].includes(worker.state))resolve(worker.state)
        }
        worker.onstatechange=check
        check()
        setTimeout(()=>resolve('timeout'),8000)
      })
      return done
    }"""
    assert page.evaluate(update) == "redundant"
    assert page.title() == "Herní dílna 2.6.1"
    js.write_bytes(original)
    for _ in range(3):
        state = page.evaluate(update)
        if state != "redundant":
            break
    assert state == "installed", state
    expect(page.locator("#update")).not_to_have_attribute("hidden", "")
    assert page.title() == "Herní dílna 2.6.1"
    assert page.evaluate(read) == saved
    next_page = ctx.new_page()
    # Po ukončení posledního klienta má Chrome krátkou prodlevu před aktivací.
    next_page.goto(url + "../")
    page.close()
    next_page.wait_for_function("""async url=>{
      const reg=await navigator.serviceWorker.getRegistration(url)
      return !reg.waiting&&reg.active?.state==='activated'
    }""", arg=url, timeout=10000)
    next_page.goto(url)
    expect(next_page).to_have_title("Aktualizace – Herní dílna 2.6.1")
    assert next_page.evaluate(read) == saved
    after = next_page.evaluate("caches.keys()")
    assert set(initial) & set(after) == {"jina-aplikace"}
    assert len(after) == 2
    assert not errors, errors


with TemporaryDirectory() as work, sync_playwright() as pw:
    site = Path(work) / "games"
    copytree(root / "studio", site / "studio")
    (site / "tests").mkdir()
    copy(root / "tests/release.py", site / "tests")
    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Static, directory=work))
    Thread(target=server.serve_forever, daemon=True).start()
    try:
        context = pw.chromium.launch_persistent_context(
            Path(work) / "profile", executable_path=which("chromium"),
            has_touch=True, is_mobile=True, viewport=dict(width=800, height=480))
        test_app(context, f"http://127.0.0.1:{server.server_port}/games/studio/", site)
        context.close()
    finally:
        server.shutdown()
        server.server_close()
    print("Tablet, instalovatelnost, offline běh a bezpečná výměna verze prošly.")
