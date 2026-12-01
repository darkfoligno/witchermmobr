import json

try:
    with open("public/assets/animations/manifest.json", "r", encoding="utf-8") as f:
        data = json.load(f)
        print("manifest.json entries:", len(data))
        # print first 5
        if isinstance(data, list):
            for item in data[:5]:
                print(" ", item)
        elif isinstance(data, dict):
            for k in list(data.keys())[:5]:
                print(f" {k}: {data[k]}")
except Exception as e:
    print("Error reading manifest.json:", e)
