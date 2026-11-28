# NLS Local

Das NLS-Videosystem für deinen eigenen PC oder dein Handy: Just Cut, Storytelling, Slideshows, Viral und KI-Story, mit
dem Material und der Qualität von NLS. Keine Anmeldung nötig.

**Installieren (ein Befehl):**

- Windows, in PowerShell: `irm https://raw.githubusercontent.com/ErroHD/nls-local/main/install/get.ps1 | iex`
- Mac/Linux, im Terminal: `curl -fsSL https://raw.githubusercontent.com/ErroHD/nls-local/main/install/get.sh | bash`

Danach: Doppelklick auf **„NLS Studio“** auf dem Desktop. Mit einer KI geht es am einfachsten: den Masterprompt aus
deinem Kauf einfügen. **Am Handy:** Claude-App → „Code“ → Masterprompt fürs Handy einfügen; die Videos kommen in den Chat.

| Was | Wo |
| --- | --- |
| Anleitung für KI-Agenten | `CLAUDE.md`, Skills in `.claude/skills/` (`/nls-start`, `/nls-video`, `/nls-variation`, `/nls-update`, `/nls-hilfe`, `plan-video`) |
| Installer | `install/get.ps1`, `install/get.sh` (Ein-Zeiler), `install/windows.ps1`, `install/macos.sh`, `install/linux.sh`, `install/cloud-setup.sh` |
| Material laden | `node install/assets.mjs` (ca. 7 GB aus dem Release `assets-v1` oder dem Hugging-Face-Spiegel, SHA-256-geprüft) |
| Bedienen ohne Browser | `node install/nls.mjs start / neu / warten / status / liefern / eingang` |
| Deine Videos und dein Material | Ordner `NLS` in deinem Benutzerordner |
| Deine eigenen Regeln | `eigene/VIDEO-RULES.md` |
| Updates | Installationsbefehl nochmal, oder `node install/update.mjs` |

Slideshows und Viral-Videos kommen ohne Musik: den Trend-Sound beim Posten in TikTok hinzufügen.
Das Material ist für deine eigenen Videos bestimmt.
