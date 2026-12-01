import subprocess
import time
import os

try:
    res = subprocess.run(["netstat", "-ano"], capture_output=True, text=True, errors="replace")
    lines = res.stdout.splitlines()
    pids = set()
    for line in lines:
        if ":3000" in line and "LISTENING" in line:
            parts = line.strip().split()
            if len(parts) >= 5:
                pids.add(parts[-1])
    for pid in pids:
        print(f"Killing PID {pid} on port 3000...")
        subprocess.run(["taskkill", "/F", "/PID", pid], capture_output=True)
except Exception as e:
    print(f"Error: {e}")

time.sleep(1)
print("Port 3000 freed.")
