---
name: plan-video
description: Schreibt den Grafik-Plan für ein wartendes NLS-Local-Just-Cut-Video (Claude als Regisseur, ohne API-Schlüssel). Benutzen, wenn "node install/nls.mjs warten" mit Code 10 endet, die Seite "Wartet auf Plan" zeigt oder eine <job>.dump.json ohne .plan.json im NLS-Ordner "Pläne" liegt.
---

# Videoplan schreiben

Die verbindliche Anleitung liegt im Programm und wird mit Updates gepflegt: **`nls-studio/local/skills/plan-video.md`**.
Lies sie vollständig und befolge sie genau (Ablauf, JSON-Format, Szenen-Typen, Regeln). Danach
`node install/nls.mjs warten` erneut aufrufen. Eigene Regeln des Kunden in `eigene/VIDEO-RULES.md` zusätzlich beachten,
soweit sie der Anleitung nicht widersprechen.
