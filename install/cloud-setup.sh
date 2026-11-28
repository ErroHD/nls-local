#!/bin/bash
# NLS Local: Setup-Skript für die Claude-Cloud (claude.ai/code -> Umgebung -> "Setup-Skript").
# Diesen ganzen Text dort einfügen. Läuft als root auf Ubuntu 24.04, bevor Claude startet, und installiert nur
# Systempakete, damit es schnell bleibt (unter 5 Minuten wird die Umgebung zwischengespeichert).
# Den Rest (Python, Node-Pakete, Material, ffmpeg) macht Claude in der Sitzung mit: bash install/linux.sh
touch /.nls-cloud 2>/dev/null
R=$(find / -maxdepth 5 \( -path /proc -o -path /sys -o -path /usr -o -path /var -o -path /snap \) -prune -o -path '*/install/linux.sh' -print 2>/dev/null | head -1)
if [ -n "$R" ]; then
  bash "$R" --system || true
else
  apt-get update -qq || true
  DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends git curl ca-certificates xz-utils unzip \
    python3 python3-venv python3-pip fontconfig fonts-dejavu-core libnss3 libatk1.0-0 libatk-bridge2.0-0 libcups2 \
    libdrm2 libxkbcommon0 libxcomposite1 libxdamage1 libxfixes3 libxrandr2 libgbm1 libpango-1.0-0 libcairo2 \
    libxshmfence1 libgtk-3-0 libasound2t64 || true
fi
exit 0
