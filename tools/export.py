"""Render the finished card or its opening and five seconds of snowfall."""
# /// script
# requires-python = ">=3.10"
# dependencies = ["playwright==1.61.0"]
# ///
import argparse
import subprocess
import sys
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--video', action='store_true', help='export the animation as MP4 instead of the still PNG')
video = parser.parse_args().video
root = Path(__file__).resolve().parents[1]
output = root / 'exports' / ('starry-tree.mp4' if video else 'starry-tree.png')
output.parent.mkdir(exist_ok=True)


def serve(route):
    path = (root / urlsplit(route.request.url).path.lstrip('/')).resolve()
    if path.is_relative_to(root) and path.is_file():
        route.fulfill(path=path)
    else:
        route.fulfill(status=404)


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(args=['--use-angle=metal'] if video and sys.platform == 'darwin' else [])
    page = browser.new_page(viewport={'width': 1920, 'height': 1080}, device_scale_factor=2,
                            reduced_motion='no-preference' if video else 'reduce', offline=True)
    page.set_default_timeout(120_000)
    page.route('http://localhost/**', serve)
    if video:
        page.clock.install(time=1)
    page.goto('http://localhost/index.html')
    page.locator('#loading a[hidden]').wait_for(state='detached')
    for message in page.console_messages():
        if message.type == 'error':
            raise RuntimeError(message.text)
    page.add_style_tag(content="""
        nav, footer { display: none; }
        header { left: 21.25%; top: 25.2%; font-size: 5.8vw; }
        body::after { background: radial-gradient(ellipse, transparent 52%, #02081e54); }
    """)
    page.evaluate("""async () => {
        const loading = document.querySelector('#loading');
        if (loading) throw Error(loading.innerText);
        const signature = new Image();
        signature.src = document.querySelector('.signature image').href.baseVal;
        await signature.decode();
        await document.fonts.ready;
        if ([...document.fonts].some(font => font.status !== 'loaded')) throw Error('贺词字体加载失败');
        const canvas = document.querySelector('canvas');
        if (canvas.width !== 3840 || canvas.height !== 2160) throw Error('画布未达到 4K 分辨率');
    }""")
    if video:
        fps = 60
        duration = page.evaluate("async () => (await import('./js/opening.js')).duration")
        page.clock.pause_at(3600)
        page.evaluate("document.querySelector('#replay').click()")
        with TemporaryDirectory(dir=output.parent) as tmp:
            movie = Path(tmp) / output.name
            command = [
                'ffmpeg', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', str(fps), '-c:v', 'mjpeg', '-i', '-',
                '-vf', 'scale=in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p',
                '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
                '-c:v', 'libx264', '-threads', '6', '-crf', '17', '-preset', 'fast', '-an', '-movflags', '+faststart', movie,
            ]
            with subprocess.Popen(command, stdin=subprocess.PIPE) as encoder:
                # The first animation callback after replay sets the origin of the scene clock.
                previous = -round(1000 / fps)
                for frame in range(round((duration + 5) * fps)):
                    now = round(frame * 1000 / fps)
                    page.clock.fast_forward(now - previous)
                    previous = now
                    encoder.stdin.write(page.screenshot(type='jpeg', quality=98))
            if encoder.returncode:
                raise SystemExit(encoder.returncode)
            movie.replace(output)
    else:
        page.locator('body.opening').wait_for(state='detached')
        page.screenshot(path=output)
    browser.close()
    print(output)
