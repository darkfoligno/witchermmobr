import re

with open('src/routes/adminRoutes.js', 'r', encoding='utf-8') as f:
    lines = f.readlines()

unprotected = []
for i, l in enumerate(lines):
    m = re.search(r'router\.(get|post|put|delete|patch)\s*\(\s*["\']([^"\']+)["\']\s*,\s*(.*)', l)
    if m:
        method = m.group(1)
        path = m.group(2)
        rest = m.group(3)
        if 'checkAdminAuth' not in rest and 'router.use' not in l:
            unprotected.append((i+1, method.upper(), path, rest[:60]))

print(f"Total unprotected routes in adminRoutes.js: {len(unprotected)}")
for line_no, method, path, rest in unprotected:
    print(f"Line {line_no}: {method} {path} -> {rest}")
