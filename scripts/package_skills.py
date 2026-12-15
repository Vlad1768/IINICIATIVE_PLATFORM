"""Regenerate the library downloads after editing a club skill."""
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

project = Path(__file__).resolve().parents[1]
output = project / "public" / "skills"
output.mkdir(parents=True, exist_ok=True)

for manifest in sorted((project / "skills").glob("*/SKILL.md")):
    folder = manifest.parent
    with ZipFile(output / f"{folder.name}.zip", "w") as archive:
        for path in sorted(folder.rglob("*")):
            if path.is_file():
                entry = ZipInfo(path.relative_to(folder.parent).as_posix())
                archive.writestr(entry, path.read_bytes(), compress_type=ZIP_DEFLATED)
    chat_instructions = folder / "references" / "chat-instructions.txt"
    if chat_instructions.is_file():
        (output / f"{folder.name}.txt").write_bytes(chat_instructions.read_bytes())
        continue
    body = manifest.read_text("utf-8").split("---\n", 2)[2].strip()
    body = body.replace("[рабочий шаблон](references/worksheet.md)", "рабочий шаблон ниже")
    template = (folder / "references" / "worksheet.md").read_text("utf-8")
    (output / f"{folder.name}.txt").write_text(f"{body}\n\n{template}", encoding="utf-8")
