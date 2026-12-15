#!/usr/bin/env python3
"""Проверка презентации, собранной build_deck.js, по её файлу разметки.

  python3 -I check_deck.py deck.layout.json [--minutes N]

Что проверяет:
- переполнение: высота текста каждого блока шрифтом Liberation Sans (метрики Arial) против высоты блока;
  заголовок не длиннее двух строк, ячейка таблицы в одну строку;
- длинные тире, значки «·», «→», «✓», «•», капс вне колонтитула;
- заголовок: без точки в конце, похож на утверждение (больше трёх слов);
- остатки текста-заглушки шаблона и картинка-заглушка;
- источник у графика, таблицы и ключевых цифр;
- ритм: три слайда одного макета подряд, строк вывода больше трёх, число слайдов против минут.

В конце выводит все заголовки подряд: они должны читаться как пересказ доклада.
Код выхода 1, если есть ошибки (✗); предупреждения (!) решает человек.
"""
import argparse
import glob
import json
import re
import sys

STYLE_FILES = {
    (False, False): "LiberationSans-Regular.ttf",
    (True, False): "LiberationSans-Bold.ttf",
    (False, True): "LiberationSans-Italic.ttf",
    (True, True): "LiberationSans-BoldItalic.ttf",
}
LINE = 1.17          # высота строки Arial в долях кегля
TOL = 0.03           # допуск по высоте, дюймы
STUBS = [
    "Заголовок-утверждение", "Название раздела", "Заголовок карточки", "Текст карточки", "Заголовок шага",
    "Текст шага", "Автор или событие", "Текст в одно-два", "Первый аргумент", "Пояснение в одно-два",
    "Цитата, определение из закона", "Автор, источник, год", "Подпись к ", "Строка 1", "название, год",
    "Одна мысль, которую", "Что видно на изображении", "Заголовок пояснения", "Название презентации",
    "Дисциплина или тема семинара", "Одна-две фразы о главном", "Первый тезис", "Название первого раздела",
]
BAD_CHARS = {"\u2014": "длинное тире", "\u00b7": "значок «·»", "\u2192": "стрелка «→»", "\u2713": "галочка", "\u2022": "точка-маркер", "\u25ba": "маркер"}

_fonts = {}


def font(bold, italic, size):
    from PIL import ImageFont
    bold, italic = bool(bold), bool(italic)
    key = (bold, italic, round(size * 10))
    if key not in _fonts:
        name = STYLE_FILES[(bold, italic)]
        found = glob.glob(f"/usr/share/fonts/**/{name}", recursive=True) + glob.glob(f"/usr/local/share/fonts/**/{name}", recursive=True)
        if not found:
            sys.exit(f"Нет шрифта {name}: поставь fonts-liberation (apt-get install fonts-liberation)")
        _fonts[key] = ImageFont.truetype(found[0], key[2])
    return _fonts[key]


def width_in(text, bold, italic, size):
    return font(bold, italic, size).getlength(text) / 10 / 72


def wrap_para(para, box_w):
    """Перенос абзаца по словам. Возвращает список строк, строка: список (слово, run)."""
    words = []
    for r in para["runs"]:
        for w in re.split(r"(\s+)", r["text"]):
            if w and not w.isspace():
                words.append((w, r))
    lines, line, lw = [], [], 0.0
    for w, r in words:
        ww = width_in(w, r.get("bold"), r.get("italic"), r["size"])
        sp = width_in(" ", r.get("bold"), r.get("italic"), r["size"]) if line else 0
        if line and lw + sp + ww > box_w + 1e-6:
            lines.append(line)
            line, lw = [(w, r)], ww
        else:
            line.append((w, r))
            lw += sp + ww
        if ww > box_w + 1e-6:
            line.append(("__LONG__", r))
    if line or not lines:
        lines.append(line)
    return lines


def measure(box):
    total, nlines, long_word = 0.0, 0, False
    for p in box["paras"]:
        sizes = [r["size"] for r in p["runs"]] or [18]
        for ln in wrap_para(p, box["w"]):
            if any(w == "__LONG__" for w, _ in ln):
                long_word = True
            s = max([r["size"] for _, r in ln] or sizes)
            total += s * LINE / 72
            nlines += 1
        total += p.get("after", 0) / 72
    if box["paras"]:
        total -= box["paras"][-1].get("after", 0) / 72
    return total, nlines, long_word


def all_text(box):
    return " ".join(r["text"] for p in box["paras"] for r in p["runs"])


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("layout")
    ap.add_argument("--minutes", type=float)
    a = ap.parse_args()
    data = json.load(open(a.layout, encoding="utf-8"))
    errs, warns = [], []
    E = lambda n, m: errs.append(f"✗ слайд {n}: {m}")
    W = lambda n, m: warns.append(f"! слайд {n}: {m}")

    slides = data["slides"]
    for s in slides:
        n = s["n"]
        for b in s["boxes"]:
            h, lines, long_word = measure(b)
            txt = all_text(b)
            if long_word:
                W(n, f"«{b['name']}»: слово шире блока, разорвётся")
            if b.get("maxLines") and lines > b["maxLines"]:
                what = "ячейка таблицы" if b.get("cell") else b["name"]
                E(n, f"{what} «{txt[:50]}»: {lines} строк, можно {b['maxLines']}")
            elif not b.get("cell") and h > b["h"] + TOL:
                E(n, f"«{b['name']}» не влезает: текст {h:.2f}″ при блоке {b['h']:.2f}″ ({lines} строк). Сократи текст или выбери другой макет")
            for ch, nm in BAD_CHARS.items():
                if ch in txt:
                    E(n, f"{nm} в «{b['name']}»: «{txt[:60]}»")
            caps = re.findall(r"\b[А-ЯЁA-Z]{2,}(?:\s+[А-ЯЁA-Z]{2,}){2,}\b", txt)
            long_caps = [w for w in re.findall(r"\b[А-ЯЁA-Z]{8,}\b", txt)]
            if caps or long_caps:
                W(n, f"капс в «{b['name']}»: {(caps or long_caps)[0]}")
            for st in STUBS:
                if st in txt:
                    E(n, f"остался текст-заглушка «{st}» в «{b['name']}»")
                    break
        t = s.get("title", "").strip()
        if s["type"] not in ("cover", "final", "toc"):
            if t.endswith("."):
                E(n, "точка в конце заголовка")
            if len(t.split()) <= 3:
                W(n, f"заголовок «{t}» похож на тему, а не на утверждение")
        if s["type"] in ("chart", "table", "stats") and not s.get("source"):
            E(n, "нет источника у цифр (поле source)")
        if s.get("stubImage"):
            E(n, "вместо картинки заглушка")
        if s["type"] == "toc" and sum(1 for b in s["boxes"] if b["name"].startswith("toc-item")) > 5:
            W(n, "в оглавлении больше пяти пунктов")

    content = [s for s in slides if s["type"] not in ("cover", "final")]
    run = 1
    for i in range(1, len(content)):
        run = run + 1 if content[i]["type"] == content[i - 1]["type"] else 1
        if run == 3:
            W(content[i]["n"], f"третий слайд подряд на макете {content[i]['type']}")
    concl = [s for s in content if s.get("conclusion")]
    if len(concl) > 3:
        warns.append(f"! строк вывода {len(concl)}: оставь две-три там, где они нужны")
    if a.minutes:
        lo, hi = a.minutes * 0.6, a.minutes * 1.1
        if not lo <= len(content) <= hi:
            warns.append(f"! контентных слайдов {len(content)} на {a.minutes:g} мин: обычно {lo:.0f}–{hi:.0f}")

    print(f"Слайдов: {len(slides)} (контентных {len(content)})")
    print("\nЗаголовки подряд (должны читаться как пересказ доклада):")
    for s in content:
        print(f"  {s['n']:>2}. {s['title']}")
    print()
    for m in errs + warns:
        print(m)
    print("\nИТОГ:", "ошибок нет" if not errs else f"ошибок {len(errs)}", f"| предупреждений {len(warns)}")
    sys.exit(1 if errs else 0)


if __name__ == "__main__":
    main()
