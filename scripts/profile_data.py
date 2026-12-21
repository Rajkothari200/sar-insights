import json
from pathlib import Path
import sys

from openpyxl import load_workbook

from .clean_data import SOURCE
from .pipeline import profile

if __name__ == "__main__":
    workbook = load_workbook(Path(sys.argv[1]) if len(sys.argv) > 1 else SOURCE, read_only=True)
    try:
        print(json.dumps(profile(workbook), indent=2))
    finally:
        workbook.close()
