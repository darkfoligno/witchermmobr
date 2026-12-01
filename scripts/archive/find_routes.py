with open('src/routes/adminRoutes.js', 'r', encoding='utf-8') as f:
    lines = f.readlines()

for i, l in enumerate(lines):
    if any(k in l for k in ['/draft', '/publish', 'router.post("/npcs', 'router.post("/monsters', 'router.put("/maps/:id']):
        print(f"{i+1}: {l.strip()[:100]}")
