#!/usr/bin/env python3
"""Generate App Store & Google Play promotional screenshots, feature graphic, and icon pack."""
import functools
import http.server
import json
import os
import socketserver
import threading
import zipfile
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
WWW = ROOT / "mobile" / "www"
OUT = ROOT / "mobile" / "store-assets"
ZIP_OUT = Path(
    os.environ.get(
        "WHATI_ASSETS_ZIP",
        "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/97d0a94c-0f44-4f02-8e79-69ba7d286398/WhatI-v1.0.0-store-assets.zip",
    )
)

FONT_BOLD_PATH = "/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc"


def find_tc_index(font_path: str) -> int:
    for idx in range(8):
        try:
            f = ImageFont.truetype(font_path, 36, index=idx)
            name = " ".join(f.getname())
            if "TC" in name or "Traditional" in name:
                return idx
        except Exception:
            break
    return 0


TC_INDEX = find_tc_index(FONT_BOLD_PATH)


def load_font(size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(FONT_BOLD_PATH, size, index=TC_INDEX)


def make_gradient(w: int, h: int, top_rgb=(36, 86, 51), bot_rgb=(75, 130, 58)) -> Image.Image:
    base = Image.new("RGB", (w, h), top_rgb)
    draw = ImageDraw.Draw(base)
    for y in range(h):
        t = y / max(1, h - 1)
        r = int(top_rgb[0] + (bot_rgb[0] - top_rgb[0]) * t)
        g = int(top_rgb[1] + (bot_rgb[1] - top_rgb[1]) * t)
        b = int(top_rgb[2] + (bot_rgb[2] - top_rgb[2]) * t)
        draw.line([(0, y), (w, y)], fill=(r, g, b))
    # Subtle warm highlight glow in top-right corner
    glow = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    gd.ellipse(
        [int(w * 0.55), -int(h * 0.14), int(w * 1.25), int(h * 0.34)],
        fill=(243, 206, 85, 42),
    )
    gd.ellipse(
        [-int(w * 0.28), int(h * 0.72), int(w * 0.45), int(h * 1.15)],
        fill=(255, 249, 231, 24),
    )
    glow = glow.filter(ImageFilter.GaussianBlur(radius=max(24, w // 22)))
    return Image.alpha_composite(base.convert("RGBA"), glow).convert("RGB")


def round_mask(w: int, h: int, radius: int) -> Image.Image:
    mask = Image.new("L", (w, h), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, w - 1, h - 1], radius=radius, fill=255)
    return mask


def frame_screenshot(
    raw_path: Path,
    canvas_size: tuple[int, int],
    badge: str,
    headline: str,
    subtitle: str,
    out_path: Path,
    is_tablet: bool = False,
) -> None:
    cw, ch = canvas_size
    bg = make_gradient(cw, ch)
    draw = ImageDraw.Draw(bg)

    # Top accent pill + headline + subtitle
    badge_size = max(24, int(cw * (0.022 if is_tablet else 0.032)))
    head_size = max(44, int(cw * (0.048 if is_tablet else 0.072)))
    sub_size = max(24, int(cw * (0.026 if is_tablet else 0.037)))

    f_badge = load_font(badge_size)
    f_head = load_font(head_size)
    f_sub = load_font(sub_size)

    top_pad = int(ch * 0.042)
    bb = draw.textbbox((0, 0), badge, font=f_badge)
    bw = bb[2] - bb[0]
    bh = bb[3] - bb[1]
    px = int(cw * 0.032)
    py = int(ch * 0.008)
    pill_w = bw + px * 2
    pill_h = bh + py * 2
    pill_x = (cw - pill_w) // 2
    draw.rounded_rectangle(
        [pill_x, top_pad, pill_x + pill_w, top_pad + pill_h],
        radius=pill_h // 2,
        fill=(243, 206, 85),
    )
    draw.text(
        (pill_x + px - bb[0], top_pad + py - bb[1]),
        badge,
        font=f_badge,
        fill=(40, 62, 32),
    )

    head_y = top_pad + pill_h + int(ch * 0.022)
    hb = draw.textbbox((0, 0), headline, font=f_head)
    hw = hb[2] - hb[0]
    draw.text(
        ((cw - hw) // 2 - hb[0], head_y - hb[1]),
        headline,
        font=f_head,
        fill=(255, 255, 255),
    )

    sub_y = head_y + (hb[3] - hb[1]) + int(ch * 0.016)
    sb = draw.textbbox((0, 0), subtitle, font=f_sub)
    sw = sb[2] - sb[0]
    draw.text(
        ((cw - sw) // 2 - sb[0], sub_y - sb[1]),
        subtitle,
        font=f_sub,
        fill=(255, 245, 200),
    )

    # Device frame placement
    shot_area_top = sub_y + (sb[3] - sb[1]) + int(ch * 0.038)
    shot_area_bot = int(ch * 0.962)
    avail_h = shot_area_bot - shot_area_top
    avail_w = int(cw * (0.86 if is_tablet else 0.80))

    raw = Image.open(raw_path).convert("RGB")
    rw, rh = raw.size
    scale = min((avail_w - 28) / rw, (avail_h - 28) / rh)
    inner_w = int(rw * scale)
    inner_h = int(rh * scale)
    resized = raw.resize((inner_w, inner_h), Image.Resampling.LANCZOS)

    bezel = max(14, int(cw * (0.012 if is_tablet else 0.016)))
    frame_w = inner_w + bezel * 2
    frame_h = inner_h + bezel * 2
    frame_x = (cw - frame_w) // 2
    frame_y = shot_area_top + (avail_h - frame_h) // 2
    outer_r = int(cw * (0.026 if is_tablet else 0.056))
    inner_r = max(12, outer_r - bezel)

    # Soft shadow
    shadow = Image.new("RGBA", (cw, ch), (0, 0, 0, 0))
    sd = ImageDraw.Draw(shadow)
    sd.rounded_rectangle(
        [frame_x + 4, frame_y + 18, frame_x + frame_w + 4, frame_y + frame_h + 18],
        radius=outer_r,
        fill=(12, 32, 18, 125),
    )
    shadow = shadow.filter(ImageFilter.GaussianBlur(radius=max(16, cw // 36)))
    bg = Image.alpha_composite(bg.convert("RGBA"), shadow).convert("RGB")
    draw = ImageDraw.Draw(bg)

    # Dark forest metallic bezel
    draw.rounded_rectangle(
        [frame_x, frame_y, frame_x + frame_w, frame_y + frame_h],
        radius=outer_r,
        fill=(24, 42, 28),
        outline=(243, 206, 85),
        width=max(3, cw // 280),
    )

    mask = round_mask(inner_w, inner_h, inner_r)
    bg.paste(resized, (frame_x + bezel, frame_y + bezel), mask)

    out_path.parent.mkdir(parents=True, exist_ok=True)
    bg.save(out_path, format="PNG", optimize=True)


def build_feature_graphic(out_path: Path) -> None:
    cw, ch = 1024, 500
    bg = make_gradient(cw, ch, top_rgb=(32, 79, 47), bot_rgb=(73, 126, 56))
    draw = ImageDraw.Draw(bg)

    # Subtle bottom gold accent line
    draw.rectangle([0, ch - 8, cw, ch], fill=(243, 206, 85))

    # Logo icon on top-left
    logo = Image.open(ROOT / "logo-icon.png").convert("RGB").resize((104, 104), Image.Resampling.LANCZOS)
    lmask = round_mask(104, 104, 22)
    shadow = Image.new("RGBA", (cw, ch), (0, 0, 0, 0))
    ImageDraw.Draw(shadow).rounded_rectangle([58, 66, 162, 170], radius=22, fill=(0, 0, 0, 100))
    shadow = shadow.filter(ImageFilter.GaussianBlur(radius=10))
    bg = Image.alpha_composite(bg.convert("RGBA"), shadow).convert("RGB")
    draw = ImageDraw.Draw(bg)
    bg.paste(logo, (56, 60), lmask)
    draw.rounded_rectangle([56, 60, 160, 164], radius=22, outline=(255, 240, 181), width=3)

    f_en = load_font(22)
    f_title = load_font(54)
    f_sub = load_font(24)
    f_pill = load_font(21)

    draw.text((180, 74), "What I Want to Be", font=f_en, fill=(255, 240, 181))
    draw.text((180, 104), "v1.0 免費體驗版", font=load_font(20), fill=(214, 240, 198))
    draw.text((56, 194), "又來了！我的志願", font=f_title, fill=(255, 255, 255))
    draw.text((56, 274), "132 種百工百業 × 能力探索 × 親子志願表", font=f_sub, fill=(255, 245, 200))
    draw.text((56, 314), "專為國小高年級至國中、家庭與班級設計", font=load_font(20), fill=(224, 242, 210))

    pill_text = "免登入 · 無廣告 · 本機保存"
    pb = draw.textbbox((0, 0), pill_text, font=f_pill)
    pw = pb[2] - pb[0] + 38
    ph = pb[3] - pb[1] + 18
    px, py = 56, 376
    draw.rounded_rectangle([px, py, px + pw, py + ph], radius=ph // 2, fill=(243, 206, 85))
    draw.text((px + 19 - pb[0], py + 9 - pb[1]), pill_text, font=f_pill, fill=(38, 60, 30))

    # Right-side 2x2 rounded collage from real illustrations/
    ill_names = [
        "03-機器人與自動化系統技師.webp",
        "07-AI創意內容與影音製作人.webp",
        "09-AI教育學習設計師.webp",
        "16-AI產品經理.webp",
    ]
    tw, th, gap = 192, 168, 16
    gx0, gy0 = 576, 68
    for idx, fname in enumerate(ill_names):
        col = idx % 2
        row = idx // 2
        x = gx0 + col * (tw + gap)
        y = gy0 + row * (th + gap)
        img = Image.open(ROOT / "illustrations" / fname).convert("RGB")
        # Cover crop
        ir = img.size[0] / img.size[1]
        tr = tw / th
        if ir > tr:
            nw = int(img.size[1] * tr)
            left = (img.size[0] - nw) // 2
            img = img.crop((left, 0, left + nw, img.size[1]))
        else:
            nh = int(img.size[0] / tr)
            top = (img.size[1] - nh) // 2
            img = img.crop((0, top, img.size[0], top + nh))
        img = img.resize((tw, th), Image.Resampling.LANCZOS)
        mask = round_mask(tw, th, 18)
        bg.paste(img, (x, y), mask)
        draw.rounded_rectangle([x, y, x + tw, y + th], radius=18, outline=(255, 240, 181), width=3)

    out_path.parent.mkdir(parents=True, exist_ok=True)
    bg.save(out_path, format="PNG", optimize=True)


def build_play_icon(out_path: Path) -> None:
    img = Image.open(ROOT / "icon-512.png").convert("RGB").resize((512, 512), Image.Resampling.LANCZOS)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    img.save(out_path, format="PNG", optimize=True)


def start_static_server(directory: Path):
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(directory))
    class QuietServer(socketserver.TCPServer):
        allow_reuse_address = True
        def handle_error(self, request, client_address):
            pass
    # Suppress HTTP request logging
    handler.log_message = lambda *args, **kwargs: None
    httpd = QuietServer(("127.0.0.1", 0), handler)
    port = httpd.server_address[1]
    t = threading.Thread(target=httpd.serve_forever, daemon=True)
    t.start()
    return httpd, port


SCREENS = [
    ("01_home", "#/", "132 種百工百業", "長大我想做什麼？", "免註冊、無廣告、陪孩子輕鬆探索未來"),
    ("02_dream", "#/dream", "八大職涯世界", "從興趣出發認識工作", "22 個職業領域與完整學歷資格路線"),
    ("03_ability", "#/ability", "8 項白話能力自評", "看見自己的優勢與方向", "探索雷達圖與前三名建議領域"),
    ("04_catalog", "#/catalog", "百工百業職業圖鑑", "同義詞搜尋一查就到", "搜「醫生」「老師」立即找到相關工作"),
    ("05_wishlist", "#/wishlist", "親子與班級共用", "儲存與匯出我的志願表", "支援多人檔案、PNG 圖卡與 A4 報告"),
]


def capture_device_set(browser, base_url: str, viewport: dict, dpr: int, raw_dir: Path) -> None:
    raw_dir.mkdir(parents=True, exist_ok=True)
    ctx = browser.new_context(viewport=viewport, device_scale_factor=dpr, locale="zh-TW")
    page = ctx.new_page()
    page.goto(base_url + "/#/", wait_until="networkidle")
    page.wait_for_timeout(400)

    # Seed realistic demo profiles and wishlist using actual job IDs
    seed_js = """
    () => {
      const findId = (name) => {
        const j = (window.jobs3 || []).find(x => x.name === name);
        return j ? j.id : 0;
      };
      const now = Date.now();
      const store = {
        version: 2,
        activeProfileId: 'demo_dabao',
        plan: { tier: 'free', mode: 'preview', updatedAt: null },
        profiles: [
          {
            id: 'demo_dabao',
            name: '大寶',
            grade: '國小五年級',
            groupTag: '家裡',
            avatar: '🦊',
            createdAt: now - 86400000 * 7,
            updatedAt: now,
            state: {
              name: '大寶',
              avatar: '🦊',
              xp: 0, worlds: [], games: [], missions: {}, notes: {},
              interest: { R: 0, I: 0, A: 0, S: 0, E: 0, C: 0 },
              pref: {}, ai: [],
              abilities: [5, 4, 5, 3, 4, 4, 3, 4],
              abilityComplete: true,
              target: findId('醫師'),
            },
            wishlist: {
              title: '大寶五年級上學期的未來志願表',
              dreamJobs: [
                { id: findId('醫師'), reason: '想幫助生病的人恢復健康' },
                { id: findId('插畫家'), reason: '喜歡畫故事人物和繪本' },
                { id: findId('AI產品經理'), reason: '想設計能幫上忙的科技工具' },
              ],
              aiRoles: [15, 8],
              childNote: '我喜歡畫畫，也很好奇醫院裡醫生怎麼工作！',
              actionPlan: '這學期想借兩本職人故事書，並完成一次訪問大人小任務。',
              parentNote: '不管未來怎麼變化，保持好奇心就是最棒的超能力！',
              updatedAt: now,
            },
            snapshots: [
              {
                id: 'snap_demo_1',
                title: '開學第一週的夢想紀錄',
                grade: '國小五年級',
                createdAt: now - 86400000 * 3,
                abilities: [5, 4, 5, 3, 4, 4, 3, 4],
                dreamJobs: [
                  { id: findId('醫師'), reason: '想幫助別人' },
                  { id: findId('插畫家'), reason: '喜歡畫畫' },
                ],
                aiRoles: [15],
                childNote: '第一次探索好多有趣的工作！',
                actionPlan: '週末去圖書館找職業繪本。',
                parentNote: '陪你一起認識更大的世界。',
              },
            ],
          },
          {
            id: 'demo_xiaomei',
            name: '小妹',
            grade: '國小三年級',
            groupTag: '家裡',
            avatar: '🐰',
            createdAt: now - 86400000 * 5,
            updatedAt: now - 3600000,
            state: {
              name: '小妹',
              avatar: '🐰',
              xp: 0, worlds: [], games: [], missions: {}, notes: {},
              interest: { R: 0, I: 0, A: 0, S: 0, E: 0, C: 0 },
              pref: {}, ai: [],
              abilities: [4, 5, 3, 5, 4, 3, 4, 4],
              abilityComplete: true,
              target: findId('獸醫師'),
            },
            wishlist: {
              title: '小妹的未來志願表',
              dreamJobs: [
                { id: findId('獸醫師'), reason: '超愛照顧小動物' },
                { id: findId('烘焙師'), reason: '想烤香噴噴的麵包給家人吃' },
              ],
              aiRoles: [9],
              childNote: '', actionPlan: '', parentNote: '',
              updatedAt: now - 3600000,
            },
            snapshots: [],
          },
        ],
      };
      localStorage.setItem('whati_v2_store', JSON.stringify(store));
      if (window.WhatIStore) window.WhatIStore.loadStore();
    }
    """
    page.evaluate(seed_js)

    for key, route, *_ in SCREENS:
        page.goto(f"{base_url}/{route}", wait_until="networkidle")
        page.wait_for_timeout(450)
        if key == "03_ability":
            # Scroll to ability results if visible so radar/top 3 shines
            page.evaluate("""() => {
              const res = document.getElementById('abilityResults');
              if (res) res.scrollIntoView({ behavior: 'instant', block: 'start' });
            }""")
            page.wait_for_timeout(250)
        else:
            page.evaluate("() => window.scrollTo(0, 0)")
            page.wait_for_timeout(150)
        page.screenshot(path=str(raw_dir / f"{key}.png"), full_page=False)
    ctx.close()


def main() -> None:
    if not WWW.exists():
        raise SystemExit(f"Missing {WWW}; run npm --prefix mobile run cap:sync first.")
    print(f"Using Noto Sans CJK TC font index={TC_INDEX}")

    # Clean old generated outputs
    for sub in ["ios", "google-play", "_raw"]:
        d = OUT / sub
        if d.exists():
            import shutil
            shutil.rmtree(d)

    httpd, port = start_static_server(WWW)
    base_url = f"http://127.0.0.1:{port}"
    try:
        raw_phone = OUT / "_raw" / "phone"
        raw_ipad = OUT / "_raw" / "ipad"
        with sync_playwright() as p:
            exec_path = "/usr/bin/google-chrome" if Path("/usr/bin/google-chrome").exists() else None
            try:
                browser = p.chromium.launch(headless=True)
            except Exception:
                browser = p.chromium.launch(headless=True, executable_path=exec_path)
            capture_device_set(browser, base_url, {"width": 390, "height": 844}, 3, raw_phone)
            capture_device_set(browser, base_url, {"width": 768, "height": 1024}, 2, raw_ipad)
            browser.close()
    finally:
        httpd.shutdown()

    # Compose framed store screenshots
    for key, _route, badge, head, sub in SCREENS:
        frame_screenshot(
            raw_phone / f"{key}.png",
            (1290, 2796),
            badge, head, sub,
            OUT / "ios" / "iphone-6.7" / f"{key}.png",
            is_tablet=False,
        )
        frame_screenshot(
            raw_phone / f"{key}.png",
            (1080, 1920),
            badge, head, sub,
            OUT / "google-play" / "phone" / f"{key}.png",
            is_tablet=False,
        )
        frame_screenshot(
            raw_ipad / f"{key}.png",
            (2048, 2732),
            badge, head, sub,
            OUT / "ios" / "ipad-13" / f"{key}.png",
            is_tablet=True,
        )

    build_feature_graphic(OUT / "google-play" / "feature-graphic-1024x500.png")
    build_play_icon(OUT / "google-play" / "icon-512x512.png")

    # Remove _raw temporary directory
    import shutil
    shutil.rmtree(OUT / "_raw", ignore_errors=True)

    # Zip all generated assets
    ZIP_OUT.parent.mkdir(parents=True, exist_ok=True)
    files = sorted([f for f in OUT.rglob("*.png") if f.is_file()])
    with zipfile.ZipFile(ZIP_OUT, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        for f in files:
            zf.write(f, arcname=str(f.relative_to(OUT)))

    print(f"Generated {len(files)} store visual assets -> {ZIP_OUT} ({ZIP_OUT.stat().st_size:,} bytes)")
    for f in files:
        im = Image.open(f)
        print(f"  {f.relative_to(OUT)} : {im.size[0]}x{im.size[1]} {im.mode} ({f.stat().st_size:,} B)")


if __name__ == "__main__":
    main()
