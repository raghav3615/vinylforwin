/**
 * Vinyl for Windows — Unified Music Detector
 * 
 * Multi-source playback detector supporting:
 * - Spotify (Spotify.exe)
 * - Apple Music (AppleMusic.exe)
 * - iTunes (iTunes.exe)
 * 
 * Uses 'windows-media-sessions' to tap directly into the Windows 11 
 * System Media Transport Controls (SMTC), which reliably detects modern Apple Music 
 * and Spotify apps without relying on window titles.
 */

const { EventEmitter } = require('events');
const https = require('https');
const { onSessionsChanged } = require('windows-media-sessions');

class MusicDetector extends EventEmitter {
  constructor() {
    super();
    this.currentTitle = null;
    this.currentArtist = null;
    this.currentSource = null; // 'Spotify', 'Apple Music', or 'iTunes'
    this.currentArtworkUrl = null;
    this.isPlaying = false;
    this.elapsedTime = 0;
    
    this._unsubscribe = null;
    this._tickTimer = null;
  }

  /**
   * Start tracking media sessions
   */
  start(pollIntervalMs = 2000) {
    this.stop(); // Clear any existing subscriptions

    // Stream live SMTC updates from Windows
    this._unsubscribe = onSessionsChanged((sessions) => {
      this._handleSessions(sessions);
    });

    // We still maintain our own tick timer to easily broadcast progress every second
    this._tickTimer = setInterval(() => {
      if (this.isPlaying) {
        this.elapsedTime++;
      }
    }, 1000);
  }

  /**
   * Stop tracking media sessions
   */
  stop() {
    if (this._unsubscribe) {
      this._unsubscribe();
      this._unsubscribe = null;
    }
    if (this._tickTimer) {
      clearInterval(this._tickTimer);
      this._tickTimer = null;
    }
  }

  _handleSessions(sessions) {
    // Find the first active supported music session
    const playingSession = sessions.find(s => 
      s.playbackStatus === 'playing' && 
      this._isSupportedApp(s.sourceAppUserModelId)
    );

    // No supported music app running
    if (!playingSession) {
      if (this.isPlaying) {
        this.isPlaying = false;
        this.emit('playbackStateChanged', false);
      }
      return;
    }

    const source = this._getSourceName(playingSession.sourceAppUserModelId);
    let title = playingSession.title || '';
    let artist = playingSession.artist || '';

    // Edge case: if SMTC didn't provide an artist but the title is "Artist - Title", try to parse it
    if (!artist && title.includes(' - ')) {
      const parts = title.split(' - ');
      artist = parts[0].trim();
      title = parts.slice(1).join(' - ').trim();
    }

    if (!title) return;

    const trackChanged = artist !== this.currentArtist || title !== this.currentTitle || source !== this.currentSource;

    if (trackChanged) {
      this.currentArtist = artist;
      this.currentTitle = title;
      this.currentSource = source;
      
      // Attempt to sync elapsed time from SMTC timeline if available
      this.elapsedTime = (playingSession.timeline && playingSession.timeline.positionMs) 
        ? Math.floor(playingSession.timeline.positionMs / 1000) 
        : 0;

      // Fetch album artwork asynchronously
      this._fetchArtwork(artist, title).then((artworkUrl) => {
        this.currentArtworkUrl = artworkUrl;
        this.emit('trackChanged', {
          title: title,
          artist: artist,
          source: source,
          artworkUrl: artworkUrl
        });
      });
    } else {
      // Periodic resync of our internal timer if SMTC reports we are out of sync
      if (playingSession.timeline && playingSession.timeline.positionMs) {
        const actualSec = Math.floor(playingSession.timeline.positionMs / 1000);
        if (Math.abs(this.elapsedTime - actualSec) > 3) {
          this.elapsedTime = actualSec;
        }
      }
    }

    if (!this.isPlaying) {
      this.isPlaying = true;
      this.emit('playbackStateChanged', true);
    }
  }

  _isSupportedApp(appId) {
    if (!appId) return false;
    const lower = appId.toLowerCase();
    return lower.includes('spotify') || lower.includes('applemusic') || lower.includes('itunes');
  }

  _getSourceName(appId) {
    const lower = appId.toLowerCase();
    if (lower.includes('spotify')) return 'Spotify';
    if (lower.includes('applemusic')) return 'Apple Music';
    if (lower.includes('itunes')) return 'iTunes';
    return 'Unknown';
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
