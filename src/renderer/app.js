/**
 * Vinyl for Windows — Renderer Entry Point
 * 
 * Initializes all visual modules (Turntable, TrackInfo, ArtworkManager),
 * connects IPC channels for track data, and runs the 60fps render loop.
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

    init() {
      console.log('[Vinyl] Initializing renderer...');

      // ── Initialize modules ──
      this.artworkManager = new window.Vinyl.ArtworkManager();

      const trackInfoEl = document.getElementById('track-info');
      this.trackInfo = new window.Vinyl.TrackInfo(trackInfoEl);

      const canvas = document.getElementById('main-canvas');
      this.turntable = new window.Vinyl.Turntable(canvas, this.artworkManager);

      this.lastFrameTime = performance.now();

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
        this.turntable.resize();
      });
    },

    _handleTrackUpdate(track) {
      console.log('[Vinyl] Track update:', track.artist, '-', track.title);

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

      // Update track info panel
      this.trackInfo.update(track);
      this.trackInfo.show();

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

      // Apply scale
      if (settings.scale !== undefined) {
        const canvas = document.getElementById('main-canvas');
        if (canvas) {
          const scale = settings.scale / 100;
          canvas.style.transform = `scale(${scale})`;
          canvas.style.transformOrigin = 'bottom right';
        }
      }

      // Apply position
      if (settings.position) {
        this._applyPosition(settings.position);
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
        this.turntable.setSetupID(settings.setupID);
      }
    },

    _applyPosition(position) {
      const canvas = document.getElementById('main-canvas');
      const trackPanel = document.getElementById('track-info');
      if (!canvas) return;

      // Reset
      canvas.style.top = '';
      canvas.style.bottom = '';
      canvas.style.left = '';
      canvas.style.right = '';

      switch (position) {
        case 'bottom-right':
          canvas.style.bottom = '40px';
          canvas.style.right = '40px';
          if (trackPanel) {
            trackPanel.style.bottom = '40px';
            trackPanel.style.left = '40px';
            trackPanel.style.right = '';
            trackPanel.style.top = '';
          }
          break;
        case 'bottom-left':
          canvas.style.bottom = '40px';
          canvas.style.left = '40px';
          if (trackPanel) {
            trackPanel.style.bottom = '40px';
            trackPanel.style.right = '40px';
            trackPanel.style.left = '';
            trackPanel.style.top = '';
          }
          break;
        case 'bottom-center':
          canvas.style.bottom = '40px';
          canvas.style.left = '50%';
          canvas.style.transform = 'translateX(-50%)';
          break;
        case 'center':
          canvas.style.top = '50%';
          canvas.style.left = '50%';
          canvas.style.transform = 'translate(-50%, -50%)';
          break;
        case 'top-right':
          canvas.style.top = '40px';
          canvas.style.right = '40px';
          break;
        case 'top-left':
          canvas.style.top = '40px';
          canvas.style.left = '40px';
          break;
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
