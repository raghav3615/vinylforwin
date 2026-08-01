# Vinyl for Windows

Vinyl puts your live music album art on your Windows desktop as a photorealistic turntable wallpaper.

A live turntable scene with a spinning vinyl record, articulating tonearm, and high-resolution album artwork — rendered in real-time behind your desktop icons.

---

## Key Features

- **3 Curated Setups**:
  1. **Classic Deck**: Full turntable experience with wooden plinth, platter, tonearm, glass track panel, and leaning album cover.
  2. **Floating Vinyl**: 3D perspective vinyl record spinning freely on your desktop.
  3. **Album Canvas**: Minimalist square album art canvas with vinyl sliding out behind it.

- **Universal Music Detection**:
  - Automatically tracks playback from **Spotify** (Desktop & Web), **Apple Music for Windows**, **iTunes**, **YouTube Music**, **Web Browsers** (Chrome, Edge, Brave, Firefox), and all Windows Media SMTC sessions.

- **Vinyl Size Control**:
  - Fine-tune your desktop vinyl scale from **50% to 100%** using the built-in slider in the dashboard.

- **Automated Laptop Startup**:
  - Option to automatically launch Vinyl when Windows boots up so your desktop wallpaper is always ready.

- **Instant Track & Playback Sync**:
  - Real-time track updates, progress tracking, and instant playback detection as soon as a song is played.

- **Proportional Cover Art**:
  - Classic Deck features an album cover sleeve scaled to 60% of the vinyl disc diameter for balanced aesthetics.

- **Desktop Click-Through**:
  - Seamlessly sits behind your windows and desktop icons without interfering with your workflow.

---

## Installation & Running

### Option 1: Standalone Windows Installer
Download or build `Vinyl Setup 1.0.0.exe` from the `dist/` directory and run the installer.

### Option 2: Run from Source
1. Ensure [Node.js](https://nodejs.org/) (v18+) is installed.
2. Install dependencies:
   ```bash
   npm install
   ```
3. Start in development mode:
   ```bash
   npm start
   ```
4. Build the installer package:
   ```bash
   npm run build
   ```

---

## Architecture

```text
src/
├── main.js              # Main process: window management, tray, IPC & startup setup
├── preload.js           # Secure contextBridge IPC exposure
├── music-detector.js    # SMTC media session listener & iTunes artwork fetcher
└── renderer/
    ├── index.html       # Wallpaper canvas shell
    ├── styles.css       # Wallpaper overlay & track panel styling
    ├── app.js           # Render loop entry point & IPC listeners
    ├── turntable.js     # Turntable scene compositor (Classic Deck, Floating, Canvas)
    ├── record.js        # Canvas vinyl disc renderer with spinning animation & grooves
    ├── tonearm.js       # Articulating tonearm with needle placement logic
    ├── track-info.js    # Glass frosted track information widget
    ├── artwork-manager.js  # Image loading with LRU cache
    ├── dashboard.html   # Setup picker & vinyl size dashboard
    ├── dashboard.css    # Dashboard design system
    └── dashboard.js     # Dashboard state & IPC settings controller
```

---

## Credits

Inspired by [Vinyl for Mac](https://github.com/shhivv/vinylformac) by [Shiv](https://shivs.me).
