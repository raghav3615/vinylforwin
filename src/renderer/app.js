/**
 * Vinyl for Windows — Renderer Entry Point
 * 
 * Initializes all visual modules (Turntable, TrackInfo, ArtworkManager),
 * connects IPC channels for track data, and runs the 60fps render loop.
 * 
 * Handles dynamic canvas sizing based on window dimensions (50% of display).
 */

(function () {
  'use strict';
  window.Vinyl = window.Vinyl || {};

  const App = {
    turntable: null,
    artworkManager: null,
    trackInfo: null,
    isPlaying: false,
    progress: 0,
    elapsed: 0,
    duration: 0,
    lastFrameTime: 0,
    settings: null,
    setupID: 'classicDeck',
    currentTrack: null,

    init() {
      console.log('[Vinyl] Initializing renderer...');

      this.artworkManager = new window.Vinyl.ArtworkManager();

      const trackInfoEl = document.getElementById('track-info');
      this.trackInfo = new window.Vinyl.TrackInfo(trackInfoEl);

      this.canvas = document.getElementById('main-canvas');
      this.turntable = new window.Vinyl.Turntable(this.canvas, this.artworkManager);

      // Set initial dimensions from the window size
      this._updateDimensions();

      this.lastFrameTime = performance.now();

      // Custom Drag Logic (Drag from anywhere on the vinyl or track panel)
      let isDragging = false;
      let offset = { x: 0, y: 0 };
      
      const startDrag = (e) => {
        isDragging = true;
        offset.x = e.clientX;
        offset.y = e.clientY;
        document.body.style.cursor = 'grabbing';
      };

      this.canvas.addEventListener('mousedown', startDrag);
      if (trackInfoEl) {
        trackInfoEl.style.pointerEvents = 'auto';
        trackInfoEl.addEventListener('mousedown', startDrag);
      }

      window.addEventListener('mousemove', (e) => {
        if (isDragging && window.electronAPI && window.electronAPI.moveWindow) {
          const newX = e.screenX - offset.x;
          const newY = e.screenY - offset.y;
          window.electronAPI.moveWindow(newX, newY);
        }
      });

      window.addEventListener('mouseup', () => {
        if (isDragging) {
          isDragging = false;
          document.body.style.cursor = '';
        }
      });

      // ── Connect IPC ──
      if (window.electronAPI) {
        // Track changed
        window.electronAPI.onTrackUpdate((track) => {
          this._handleTrackUpdate(track);
        });

        // Playback state changed
        window.electronAPI.onPlaybackState((isPlaying) => {
          this._handlePlaybackState(isPlaying);
        });

        // Progress/elapsed time update
        window.electronAPI.onProgressUpdate((data) => {
          this._handleProgressUpdate(data);
        });

        // Settings update
        window.electronAPI.onSettings((settings) => {
          this._handleSettingsUpdate(settings);
        });

        // Load initial settings
        window.electronAPI.getSettings().then((settings) => {
          if (settings) this._handleSettingsUpdate(settings);
        });

        // Load initial track state if music is already running
        if (window.electronAPI.getCurrentTrack) {
          window.electronAPI.getCurrentTrack().then((data) => {
            if (data) {
              if (data.track) this._handleTrackUpdate(data.track);
              if (data.isPlaying !== undefined) this._handlePlaybackState(data.isPlaying);
            }
          });
        }
      } else {
        // ── Browser development mode — mock data ──
        console.log('[Vinyl] No electronAPI found, running in browser dev mode');
        setTimeout(() => {
          this._handleTrackUpdate({
            title: 'Bohemian Rhapsody',
            artist: 'Queen',
            artworkUrl: null
          });
          this._handlePlaybackState(true);
        }, 500);
      }

      // ── Start render loop ──
      this._loop = this._loop.bind(this);
      requestAnimationFrame(this._loop);

      // ── Handle window resize ──
      window.addEventListener('resize', () => {
        this._updateDimensions();
      });
    },

    /** Update turntable dimensions from window size */
    _updateDimensions() {
      const w = window.innerWidth;
      const h = window.innerHeight;
      console.log('[Vinyl] Window dimensions:', w, 'x', h);
      this.turntable.setDimensions(w, h);
    },

    _handleTrackUpdate(track) {
      console.log('[Vinyl] Track update:', track.artist, '-', track.title);
      this.currentTrack = track;

      // Load artwork
      if (track.artworkUrl) {
        this.artworkManager.loadArtwork(track.artworkUrl).then((img) => {
          this.turntable.setTrack(track);
        }).catch(() => {
          this.turntable.setTrack(track);
        });
      } else {
        this.turntable.setTrack(track);
      }

      // Update track info panel (only in classicDeck)
      if (this.setupID === 'classicDeck') {
        this.trackInfo.update(track);
        this.trackInfo.show();
      }

      // Reset elapsed time on new track
      this.elapsed = 0;
      this.progress = 0;
    },

    _handlePlaybackState(isPlaying) {
      console.log('[Vinyl] Playback state:', isPlaying ? 'Playing' : 'Paused');
      this.isPlaying = isPlaying;
      this.turntable.setPlaying(isPlaying);
    },

    _handleProgressUpdate(data) {
      this.elapsed = data.elapsed || 0;
      // We don't know exact duration from window title, estimate ~4 min tracks
      // Progress is approximate based on elapsed time
      const estimatedDuration = 240; // 4 minutes default
      this.progress = Math.min(1, this.elapsed / estimatedDuration);
      this.turntable.setProgress(this.progress);
      this.trackInfo.setProgress(this.elapsed, estimatedDuration);
    },

    _handleSettingsUpdate(settings) {
      this.settings = settings;

      // Apply opacity
      if (settings.opacity !== undefined) {
        const container = document.querySelector('.turntable-container');
        if (container) {
          container.style.opacity = settings.opacity / 100;
        }
      }

      // Note: Scale is now handled by the window size itself (50% of display).
      // The settings.scale is still applied as an additional multiplier if needed.
      if (settings.scale !== undefined && settings.scale !== 100) {
        const scaleFactor = settings.scale / 100;
        const container = document.querySelector('.turntable-container');
        if (container) {
          container.style.transform = `scale(${scaleFactor})`;
          container.style.transformOrigin = 'center center';
        }
      }

      // Show/hide track info
      if (settings.showTrackInfo !== undefined) {
        if (settings.showTrackInfo) {
          this.trackInfo.show();
        } else {
          this.trackInfo.hide();
        }
      }

      // Apply setupID
      if (settings.setupID) {
        this.setupID = settings.setupID;
        this.turntable.setSetupID(settings.setupID);

        // Track info panel is only visible in classicDeck
        if (settings.setupID !== 'classicDeck') {
          this.trackInfo.hide();
        } else if (this.currentTrack) {
          this.trackInfo.show();
        }
      }
    },

    /** Main render loop — 60fps */
    _loop(now) {
      const dt = now - this.lastFrameTime;
      this.lastFrameTime = now;

      // Render turntable scene
      this.turntable.render(dt);

      // Browser dev mode: simulate progress
      if (!window.electronAPI && this.isPlaying) {
        this.elapsed += dt / 1000;
        this.progress = (this.elapsed % 240) / 240;
        this.turntable.setProgress(this.progress);
        this.trackInfo.setProgress(this.elapsed % 240, 240);
      }

      requestAnimationFrame(this._loop);
    }
  };

  // ── Start when DOM is ready ──
  window.addEventListener('DOMContentLoaded', () => {
    App.init();
  });
})();
