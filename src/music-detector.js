/**
 * Vinyl for Windows — Unified Music Detector
 * 
 * Multi-source playback detector supporting:
 * - Spotify (Spotify.exe)
 * - Apple Music (AppleMusic.exe)
 * - iTunes (iTunes.exe)
 * 
 * Queries active window titles via PowerShell without requiring developer keys,
 * OAuth logins, or external accounts.
 * 
 * Fetches 600x600 album artwork via the public iTunes / Apple Music Search API.
 */

const { execSync } = require('child_process');
const { EventEmitter } = require('events');
const https = require('https');

class MusicDetector extends EventEmitter {
  constructor() {
    super();
    this.currentTitle = null;
    this.currentArtist = null;
    this.currentSource = null; // 'Spotify', 'Apple Music', or 'iTunes'
    this.currentArtworkUrl = null;
    this.isPlaying = false;
    this.elapsedTime = 0;
    this._pollTimer = null;
    this._tickTimer = null;
  }

  /**
   * Start polling music applications at specified interval (ms)
   */
  start(pollIntervalMs = 2000) {
    this.stop(); // Clear any existing timers
    this._poll(); // Initial poll
    this._pollTimer = setInterval(() => this._poll(), pollIntervalMs);
    this._tickTimer = setInterval(() => {
      if (this.isPlaying) {
        this.elapsedTime++;
      }
    }, 1000);
  }

  /**
   * Stop all polling and timers
   */
  stop() {
    if (this._pollTimer) {
      clearInterval(this._pollTimer);
      this._pollTimer = null;
    }
    if (this._tickTimer) {
      clearInterval(this._tickTimer);
      this._tickTimer = null;
    }
  }

  /**
   * Query Windows processes for Spotify, Apple Music, or iTunes window titles
   * Returns { source, title } or null
   */
  _getActiveMusicApp() {
    try {
      // Query Spotify, AppleMusic, and iTunes in priority order
      const cmd = [
        'powershell', '-NoProfile', '-NoLogo', '-Command',
        `"Get-Process -Name Spotify, AppleMusic, iTunes -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowTitle -ne '' } | Select-Object -First 1 ProcessName, MainWindowTitle | ConvertTo-Json"`
      ].join(' ');

      const rawOutput = execSync(cmd, {
        encoding: 'utf8',
        windowsHide: true,
        timeout: 3000
      }).trim();

      if (!rawOutput) return null;

      const data = JSON.parse(rawOutput);
      if (!data || !data.MainWindowTitle) return null;

      let source = 'Spotify';
      const processName = (data.ProcessName || '').toLowerCase();

      if (processName.includes('applemusic')) {
        source = 'Apple Music';
      } else if (processName.includes('itunes')) {
        source = 'iTunes';
      } else if (processName.includes('spotify')) {
        source = 'Spotify';
      }

      return {
        source,
        title: data.MainWindowTitle.trim()
      };
    } catch (err) {
      return null;
    }
  }

  /**
   * Main polling tick — detects track changes across all music apps
   */
  _poll() {
    const activeApp = this._getActiveMusicApp();

    // No supported music app running
    if (!activeApp) {
      if (this.isPlaying) {
        this.isPlaying = false;
        this.emit('playbackStateChanged', false);
      }
      return;
    }

    const { source, title } = activeApp;

    // Filter out app idle titles (when app is open but nothing playing)
    const idleTitles = [
      'spotify', 'spotify premium', 'spotify free',
      'apple music', 'applemusic',
      'itunes'
    ];

    if (idleTitles.includes(title.toLowerCase().trim())) {
      if (this.isPlaying) {
        this.isPlaying = false;
        this.emit('playbackStateChanged', false);
      }
      return;
    }

    // Parse track info based on window title formats
    const parsed = this._parseTitle(title, source);
    if (!parsed) return;

    const { artist, trackTitle } = parsed;

    // Check if track, artist, or source has changed
    if (artist !== this.currentArtist || trackTitle !== this.currentTitle || source !== this.currentSource) {
      this.currentArtist = artist;
      this.currentTitle = trackTitle;
      this.currentSource = source;
      this.elapsedTime = 0;

      // Fetch album artwork asynchronously
      this._fetchArtwork(artist, trackTitle).then((artworkUrl) => {
        this.currentArtworkUrl = artworkUrl;
        this.emit('trackChanged', {
          title: trackTitle,
          artist: artist,
          source: source,
          artworkUrl: artworkUrl
        });
      });

      if (!this.isPlaying) {
        this.isPlaying = true;
        this.emit('playbackStateChanged', true);
      }
    } else {
      // Same track running
      if (!this.isPlaying) {
        this.isPlaying = true;
        this.emit('playbackStateChanged', true);
      }
    }
  }

  /**
   * Parse window title into Artist and Track Title
   * Handles various separators: " - ", " — ", " – "
   */
  _parseTitle(rawTitle, source) {
    // Normalize dashes (em-dash, en-dash to standard dash)
    let title = rawTitle.replace(/—|–/g, '-');

    // Clean up '- Spotify Free' or '- Spotify Premium' suffix if present
    title = title.replace(/\s*-\s*spotify\s*(premium|free)?/i, '').trim();

    const parts = title.split(' - ');
    if (parts.length < 2) {
      return null;
    }

    let artist = '';
    let trackTitle = '';

    if (source === 'Spotify') {
      // Spotify format: "Artist - Song Title"
      artist = parts[0].trim();
      trackTitle = parts.slice(1).join(' - ').trim();
    } else if (source === 'Apple Music' || source === 'iTunes') {
      // Apple Music / iTunes format on Windows:
      // Can be "Song Title - Artist" or "Artist - Song Title"
      // Check if first part or last part looks like song/artist
      const first = parts[0].trim();
      const rest = parts.slice(1).join(' - ').trim();

      // Default to "Song Title - Artist" for Apple Music on Windows
      trackTitle = first;
      artist = rest;
    } else {
      artist = parts[0].trim();
      trackTitle = parts.slice(1).join(' - ').trim();
    }

    if (!artist || !trackTitle) return null;

    return { artist, trackTitle };
  }

  /**
   * Fetch artwork via iTunes / Apple Music Search API (free, high-res 600x600)
   */
  _fetchArtwork(artist, track) {
    return new Promise((resolve) => {
      // Try searching "Artist Track"
      const query = encodeURIComponent(`${artist} ${track}`);
      const url = `https://itunes.apple.com/search?term=${query}&media=music&limit=1`;

      const req = https.get(url, { timeout: 5000 }, (res) => {
        let data = '';
        res.on('data', (chunk) => data += chunk);
        res.on('end', () => {
          try {
            const result = JSON.parse(data);
            if (result.results && result.results.length > 0) {
              const artworkUrl = result.results[0].artworkUrl100
                .replace('100x100bb', '600x600bb');
              resolve(artworkUrl);
            } else {
              // Fallback search with reversed terms in case format was Track - Artist
              this._fetchArtworkFallback(track, artist).then(resolve);
            }
          } catch (e) {
            resolve(null);
          }
        });
      });

      req.on('error', () => resolve(null));
      req.on('timeout', () => {
        req.destroy();
        resolve(null);
      });
    });
  }

  _fetchArtworkFallback(term1, term2) {
    return new Promise((resolve) => {
      const query = encodeURIComponent(`${term1} ${term2}`);
      const url = `https://itunes.apple.com/search?term=${query}&media=music&limit=1`;

      https.get(url, { timeout: 3000 }, (res) => {
        let data = '';
        res.on('data', (chunk) => data += chunk);
        res.on('end', () => {
          try {
            const result = JSON.parse(data);
            if (result.results && result.results.length > 0) {
              const artworkUrl = result.results[0].artworkUrl100
                .replace('100x100bb', '600x600bb');
              resolve(artworkUrl);
            } else {
              resolve(null);
            }
          } catch (e) {
            resolve(null);
          }
        });
      }).on('error', () => resolve(null));
    });
  }
}

module.exports = MusicDetector;
