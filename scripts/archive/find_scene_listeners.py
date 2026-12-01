with open('public/js/scenes/GameScene.js', 'r', encoding='utf-8') as f:
    lines = f.readlines()

for i, l in enumerate(lines):
    if 'scale_updated' in l or 'event_actions' in l or 'fast_travel_success' in l:
        print(f"{i+1}: {l.strip()[:100]}")
