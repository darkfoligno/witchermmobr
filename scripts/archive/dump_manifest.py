import json

with open("public/assets/animations/manifest.json", "r", encoding="utf-8") as f:
    data = json.load(f)
    for k, v in data.items():
        print(f"'{k}': {v}")
