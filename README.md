# Vinyl for Windows

Vinyl puts your **Spotify** and **Apple Music** album art on your Windows desktop as a photorealistic turntable wallpaper.

A live turntable scene with spinning vinyl, tonearm, and your album art — all rendered in real time behind your desktop icons.

## Features

- **Live turntable** — A detailed scene with spinning vinyl, tonearm, and your album art on the sleeve and label — all rendered in real time.
- **Multi-App Support** — Automatically tracks playback from **Spotify**, **Apple Music for Windows**, and **iTunes**.
- **Follows your music** — Artwork updates instantly when you change tracks. The progress bar, elapsed time, and record rotation all stay in sync.
- **Lives in the system tray** — No taskbar presence, no window — just your wallpaper and a quiet tray icon for controls.
- **Click-through** — The wallpaper sits behind your icons and windows. It never gets in the way — it just makes your desktop yours.
- **No login required** — Vinyl detects playback directly from your desktop music apps and fetches matching cover art. Just open Spotify or Apple Music and press play.

## Run it

1. Make sure you have [Node.js](https://nodejs.org/) installed (v18+).
2. Install dependencies:
   ```
   npm install
   ```
3. Start the app:
   ```
   npm start
   ```
4. Open Spotify or Apple Music for Windows and play a track.

## How it works

Vinyl queries active window titles (`Spotify`, `AppleMusic`, `iTunes`) via PowerShell to detect what's playing — no API keys, developer accounts, or account linking needed. High-resolution album artwork is fetched from the Apple Music catalog via the iTunes Search API.

The turntable scene is rendered on an HTML5 Canvas inside a transparent, frameless Electron window positioned behind your desktop icons.

## Architecture

```
src/
├── main.js              # Electron main process, window & tray management
├── preload.js           # Secure IPC bridge
├── music-detector.js    # Multi-source playback detector (Spotify, Apple Music, iTunes)
├── spotify-detector.js  # Alias wrapper for backwards compatibility
└── renderer/
    ├── index.html       # Renderer shell
    ├── styles.css       # Design system (Vinyl aesthetic)
    ├── app.js           # Main renderer entry, IPC handling, render loop
    ├── turntable.js     # Turntable scene compositor (plinth, platter, LED)
    ├── record.js        # Vinyl record with grooves, label, spin animation
    ├── tonearm.js       # Tonearm with pivot, headshell, progress tracking
    ├── track-info.js    # Frosted glass now-playing panel
    ├── artwork-manager.js  # Image loading with LRU cache
    ├── settings.html    # Settings window
    ├── settings.css     # Settings styles
    └── settings.js      # Settings logic
```

## Credits

Inspired by [Vinyl for Mac](https://github.com/shhivv/vinylformac) by [Shiv](https://shivs.me).
