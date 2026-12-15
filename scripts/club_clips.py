"""Build the six silent clips and their posters from brand/GIF or the club ZIP."""
import argparse
import subprocess
from pathlib import Path
from zipfile import ZipFile

SCENES = {
    "03": ("campus", 480, 0),
    "14": ("bug", 400, 0.45),
    "15": ("idea", 400, 1.96),
    "01": ("team", 320, 0.48),
    "05": ("ticket", 416, 0),
    "30": ("pinball", 320, 0.19),
}
ROOT = Path(__file__).resolve().parents[1]


def read_gif(source, key):
    prefix = f"{key} "
    if source.is_dir():
        matches = list(source.glob(prefix + "*.gif"))
        if len(matches) == 1:
            return matches[0].read_bytes()
    else:
        with ZipFile(source) as archive:
            names = [n for n in archive.namelist()
                     if n.startswith("GIF/" + prefix) and n.endswith(".gif")]
            if len(names) == 1:
                return archive.read(names[0])
    raise ValueError(f"Expected one GIF for scene {key} in {source}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", nargs="?", type=Path, default=ROOT / "brand/GIF")
    parser.add_argument("ffmpeg", nargs="?", default="ffmpeg")
    args = parser.parse_args()
    output = ROOT / "public/art/scenes"
    output.mkdir(parents=True, exist_ok=True)
    cmd = [args.ffmpeg, "-nostdin", "-y", "-hide_banner", "-loglevel", "error",
           "-ignore_loop", "1", "-i", "pipe:0"]
    for key, (scene, width, t) in SCENES.items():
        raw = read_gif(args.source, key)
        resize = f"scale={width}:-2:flags=lanczos"
        movie = output / (scene + ".mp4")
        poster = output / (scene + ".webp")
        subprocess.run(cmd + [
            "-vf", resize + ",fps=24", "-pix_fmt", "yuv420p", "-c:v", "libx264",
            "-threads", "3", "-crf", "22", "-preset", "medium", "-an",
            "-movflags", "+faststart", str(movie),
        ], input=raw, check=True)
        subprocess.run(cmd + [
            "-ss", str(t), "-vf", resize, "-frames:v", "1", "-c:v", "libwebp",
            "-quality", "88", str(poster),
        ], input=raw, check=True)
        print(scene, movie.stat().st_size, flush=True)


if __name__ == "__main__":
    main()
