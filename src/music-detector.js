/**
 * Vinyl for Windows — Unified Music Detector
 * 
 * Multi-source playback detector supporting:
 * - Spotify (Spotify.exe & Spotify Web)
 * - Apple Music (Apple Music WinRT & iTunes)
 * - YouTube Music, Web Browsers (Chrome, Edge, Brave, Firefox)
 * - Any Windows Media session via SMTC
 */

const { EventEmitter } = require('events');
const https = require('https');
const { onSessionsChanged } = require('windows-media-sessions');

class MusicDetector extends EventEmitter {
  constructor() {
    super();
    this.currentTitle = null;
    this.currentArtist = null;
    this.currentSource = null;
    this.currentArtworkUrl = null;
    this.isPlaying = false;
    this.elapsedTime = 0;
    
    this._unsubscribe = null;
    this._tickTimer = null;
  }

  getCurrentTrack() {
    if (!this.currentTitle) return null;
    return {
      title: this.currentTitle,
      artist: this.currentArtist,
      source: this.currentSource,
      artworkUrl: this.currentArtworkUrl
    };
  }

  start(pollIntervalMs = 2000) {
    this.stop(); // Clear any existing subscriptions

    // Stream live SMTC updates from Windows
    this._unsubscribe = onSessionsChanged((sessions) => {
      this._handleSessions(sessions);
    });

    this._tickTimer = setInterval(() => {
      if (this.isPlaying) {
        this.elapsedTime++;
      }
    }, 1000);
  }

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

  _isPlayingStatus(status) {
    if (!status) return false;
    if (typeof status === 'string') {
      const lower = status.toLowerCase();
      return lower === 'playing' || lower === 'buffering';
    }
    if (typeof status === 'number') {
      return status === 4 || status === 3;
    }
    return Boolean(status);
  }

  _handleSessions(sessions) {
    if (!sessions || !Array.isArray(sessions) || sessions.length === 0) {
      if (this.isPlaying) {
        this.isPlaying = false;
        this.emit('playbackStateChanged', false);
      }
      return;
    }

    // Find the first active playing session with a title, or fall back to any session with a title
    const playingSession = sessions.find(s => 
      this._isPlayingStatus(s.playbackStatus) && s.title && s.title.trim().length > 0
    ) || sessions.find(s => s.title && s.title.trim().length > 0);

    if (!playingSession || !playingSession.title) {
      if (this.isPlaying) {
        this.isPlaying = false;
        this.emit('playbackStateChanged', false);
      }
      return;
    }

    const isCurrentlyPlaying = this._isPlayingStatus(playingSession.playbackStatus);
    const source = this._getSourceName(playingSession.sourceAppUserModelId, playingSession.sourceAppDisplayName);
    let title = (playingSession.title || '').trim();
    let artist = (playingSession.artist || '').trim();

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
      this.currentArtworkUrl = null;

      // Attempt to sync elapsed time from SMTC timeline if available
      if (playingSession.timeline && typeof playingSession.timeline.positionMs === 'number') {
        this.elapsedTime = Math.floor(playingSession.timeline.positionMs / 1000);
      } else {
        this.elapsedTime = 0;
      }

      // 1. Emit track update IMMEDIATELY so title & artist update on renderer right away
      this.emit('trackChanged', {
        title: title,
        artist: artist,
        source: source,
        artworkUrl: null
      });

      // 2. Fetch album artwork asynchronously and re-emit when ready
      this._fetchArtwork(artist, title).then((artworkUrl) => {
        if (this.currentTitle === title && this.currentArtist === artist) {
          this.currentArtworkUrl = artworkUrl;
          this.emit('trackChanged', {
            title: title,
            artist: artist,
            source: source,
            artworkUrl: artworkUrl
          });
        }
      });
    } else {
      // Periodic resync of our internal timer if SMTC reports position
      if (playingSession.timeline && typeof playingSession.timeline.positionMs === 'number') {
        const actualSec = Math.floor(playingSession.timeline.positionMs / 1000);
        if (Math.abs(this.elapsedTime - actualSec) > 3) {
          this.elapsedTime = actualSec;
        }
      }
    }

    if (this.isPlaying !== isCurrentlyPlaying) {
      this.isPlaying = isCurrentlyPlaying;
      this.emit('playbackStateChanged', isCurrentlyPlaying);
    }
  }

  _getSourceName(appId, displayName) {
    const combined = ((appId || '') + ' ' + (displayName || '')).toLowerCase();
    if (combined.includes('spotify')) return 'Spotify';
    if (combined.includes('apple') || combined.includes('itunes')) return 'Apple Music';
    if (combined.includes('youtube') || combined.includes('ytmusic')) return 'YouTube Music';
    if (combined.includes('tidal')) return 'Tidal';
    if (combined.includes('amazon')) return 'Amazon Music';
    if (combined.includes('chrome') || combined.includes('edge') || combined.includes('brave') || combined.includes('firefox')) return 'Browser';
    return displayName || 'Music Player';
  }

  _cleanTerm(str) {
    if (!str) return '';
    return str
      .split('—')[0]
      .split('-')[0]
      .replace(/\(feat\..*?\)/gi, '')
      .replace(/\[.*?\]/g, '')
      .trim();
  }

  /**
   * Fetch artwork via iTunes / Apple Music Search API (free, high-res 600x600)
   */
  _fetchArtwork(artist, track) {
    return new Promise((resolve) => {
      const cleanArt = this._cleanTerm(artist);
      const cleanTrk = this._cleanTerm(track);
      const query = encodeURIComponent(`${cleanArt} ${cleanTrk}`);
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
              this._fetchArtworkFallback(cleanTrk, cleanArt).then(resolve);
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
