"""Keep the original icon generation command available on macOS."""
from pathlib import Path
import subprocess

if __name__ == "__main__":
    subprocess.run(["swift", str(Path(__file__).resolve().with_suffix(".swift"))], check=True)
