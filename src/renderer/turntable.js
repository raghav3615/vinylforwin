/**
 * Vinyl for Windows — Turntable Scene Renderer
 * 
 * Composites the complete turntable scene on canvas:
 * - Warm wood plinth/base with rounded corners and depth shadow
 * - Metallic platter with concentric ridges
 * - Spinning vinyl record (Record module)
 * - Articulating tonearm (ToneArm module) — positioned ON the disc
 * - Album sleeve leaning against the turntable (large, left side)
 * - Power indicator LED
 * 
 * Layout: Album cover + Vinyl disc both on the LEFT side,
 * tonearm needle ON the disc during playback.
 * 
 * Handles DPI scaling for crisp HiDPI rendering.
 */

(function () {
  'use strict';
  window.Vinyl = window.Vinyl || {};

  class Turntable {
    constructor(canvas, artworkManager) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d', { alpha: true });
      this.artworkManager = artworkManager;

      // Scene dimensions — will be set dynamically from window size
      this.width = 960;
      this.height = 540;

      // Scale factor relative to base design (650x420)
      this.scale = 1.0;

      // Sub-modules
      this.record = new window.Vinyl.Record();
      this.tonearm = new window.Vinyl.ToneArm();

      // State
      this.isPlaying = false;
      this.progress = 0;
      this.currentTrack = null;
      this.showSleeve = true;
      this.setupID = 'classicDeck';

      // Initial sizing
      this.resize();
    }

    setSetupID(id) {
      this.setupID = id;
    }

    /** Set scene dimensions from window/screen size */
    setDimensions(w, h) {
      this.width = w;
      this.height = h;
      // Scale relative to base design height of 420px
      this.scale = Math.min(w / 650, h / 420);
      // Update record radius based on scale
      this.record.setScale(this.scale);
      this.tonearm.setScale(this.scale);
      this.resize();
    }

    /** Handle DPI-aware canvas sizing */
    resize() {
      const dpr = window.devicePixelRatio || 1;
      this.canvas.width = this.width * dpr;
      this.canvas.height = this.height * dpr;
      this.canvas.style.width = this.width + 'px';
      this.canvas.style.height = this.height + 'px';
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    setTrack(track) {
      this.currentTrack = track;
      this.record.setArtwork(this.artworkManager.getCurrent());
    }

    setPlaying(isPlaying) {
      this.isPlaying = isPlaying;
    }

    setProgress(progress) {
      this.progress = Math.max(0, Math.min(1, progress));
    }

    /** Main render function — called every frame */
    render(dt) {
      const ctx = this.ctx;
      ctx.clearRect(0, 0, this.width, this.height);

      ctx.save();

      // Dispatch to setup-specific renderer
      if (this.setupID === 'albumCanvas') {
        this._renderAlbumCanvas(ctx, dt);
      } else if (this.setupID === 'floatingVinyl') {
        this._renderFloatingVinyl(ctx, dt);
      } else {
        this._renderClassicDeck(ctx, dt);
      }

      ctx.restore();
    }

    _renderClassicDeck(ctx, dt) {
      const s = this.scale;
      const W = this.width;
      const H = this.height;

      // ─── LAYOUT CALCULATIONS ───
      // Everything is on the left side of the scene.
      // Album sleeve: large, on the far left, leaning
      // Plinth + Vinyl: to the right of the sleeve
      // Tonearm: pivot positioned so needle lands ON the disc

      // Album sleeve dimensions — 60% of the vinyl record diameter
      const sleeveSize = Math.round(this.record.radius * 2 * 0.6);

      // Plinth dimensions — scaled proportionally
      const plinthW = Math.round(420 * s);
      const plinthH = Math.round(310 * s);

      // Sleeve sits on the left edge
      const sleeveX = Math.round(20 * s);
      const sleeveY = Math.round(H * 0.5 - sleeveSize * 0.45);

      // Plinth sits just right of the sleeve
      const plinthX = sleeveX + sleeveSize - Math.round(30 * s);
      const plinthY = Math.round(H * 0.5 - plinthH * 0.45);

      // Record center — centered within the plinth, slightly left-of-center
      const recordX = plinthX + Math.round(plinthW * 0.42);
      const recordY = plinthY + Math.round(plinthH * 0.52);

      // Platter radius
      const platterRadius = Math.round(130 * s);

      // Tonearm pivot — positioned so the needle reaches the disc
      // Pivot is top-right of the plinth area, but close enough that
      // the arm tip reaches the vinyl grooves
      const pivotX = recordX + Math.round(160 * s);
      const pivotY = plinthY + Math.round(40 * s);

      // LED position
      const ledX = plinthX + Math.round(30 * s);
      const ledY = plinthY + plinthH - Math.round(18 * s);

      // ─── DRAW ORDER ───

      // 1. Album sleeve (behind plinth)
      if (this.showSleeve) {
        this._drawAlbumSleeve(ctx, sleeveX, sleeveY, sleeveSize, s);
      }

      // 2. Plinth base
      this._drawPlinth(ctx, plinthX, plinthY, plinthW, plinthH, s);

      // 3. Platter
      this._drawPlatter(ctx, recordX, recordY, platterRadius, s);

      // 4. Spinning vinyl record
      this.record.update(dt, this.isPlaying);
      this.record.draw(ctx, recordX, recordY);

      // 5. Tonearm (needle on disc)
      this.tonearm.draw(ctx, pivotX, pivotY, this.progress, this.isPlaying);

      // 6. Power LED
      this._drawPowerLED(ctx, ledX, ledY, s);
    }

    _renderFloatingVinyl(ctx, dt) {
      // Scale and position the floating vinyl in the center
      const cx = this.width / 2;
      const cy = this.height / 2;

      ctx.save();
      ctx.translate(cx, cy);

      // Add 3D rotation and drop shadow for floating effect
      ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
      ctx.shadowBlur = 40;
      ctx.shadowOffsetX = 15;
      ctx.shadowOffsetY = 25;

      // Perspective transform for isometric floating feel
      ctx.transform(1, 0, 0, 0.85, 0, 0);

      this.record.update(dt, this.isPlaying);
      this.record.draw(ctx, 0, 0);
      
      ctx.restore();
    }

    _renderAlbumCanvas(ctx, dt) {
      const s = this.scale;
      const cx = this.width / 2 - 80 * s;
      const cy = this.height / 2;
      const size = 300 * s;

      ctx.save();
      
      // Shadow for canvas
      ctx.shadowColor = 'rgba(0, 0, 0, 0.6)';
      ctx.shadowBlur = 30;
      ctx.shadowOffsetX = 10;
      ctx.shadowOffsetY = 20;

      const artwork = this.artworkManager.getCurrent();
      if (artwork && artwork.complete && artwork.naturalWidth > 0) {
        ctx.drawImage(artwork, cx - size/2, cy - size/2, size, size);
      } else {
        ctx.fillStyle = '#222';
        ctx.fillRect(cx - size/2, cy - size/2, size, size);
      }
      ctx.shadowColor = 'transparent';

      // Small spinning vinyl peeking out from the right
      const rx = cx + 80 * s;
      this.record.update(dt, this.isPlaying);
      this.record.draw(ctx, rx, cy);

      // Redraw the canvas on top so the record looks like it's sliding out from behind
      if (artwork && artwork.complete && artwork.naturalWidth > 0) {
        ctx.drawImage(artwork, cx - size/2, cy - size/2, size, size);
      } else {
        ctx.fillStyle = '#222';
        ctx.fillRect(cx - size/2, cy - size/2, size, size);
      }

      ctx.restore();
    }

    /** Draw the wooden turntable base */
    _drawPlinth(ctx, x, y, w, h, s) {
      const r = Math.round(14 * s);

      ctx.save();

      // ── Deep shadow ──
      ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
      ctx.shadowBlur = 35 * s;
      ctx.shadowOffsetX = 5 * s;
      ctx.shadowOffsetY = 15 * s;

      // ── Rounded rectangle path ──
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.arcTo(x + w, y, x + w, y + r, r);
      ctx.lineTo(x + w, y + h - r);
      ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
      ctx.lineTo(x + r, y + h);
      ctx.arcTo(x, y + h, x, y + h - r, r);
      ctx.lineTo(x, y + r);
      ctx.arcTo(x, y, x + r, y, r);
      ctx.closePath();

      // ── Wood gradient with warm tones ──
      const woodGrad = ctx.createLinearGradient(x, y, x, y + h);
      woodGrad.addColorStop(0, '#4a3223');
      woodGrad.addColorStop(0.3, '#5c3d2e');
      woodGrad.addColorStop(0.5, '#6b4735');
      woodGrad.addColorStop(0.7, '#5c3d2e');
      woodGrad.addColorStop(1, '#3d2b1f');
      ctx.fillStyle = woodGrad;
      ctx.fill();

      // ── Top bevel highlight ──
      ctx.shadowColor = 'transparent';
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.lineWidth = 1;
      ctx.stroke();

      // ── Wood grain texture (subtle horizontal lines) ──
      ctx.save();
      ctx.clip(); // Clip to plinth shape
      ctx.globalAlpha = 0.03;
      for (let gy = y; gy < y + h; gy += 6 * s) {
        const offset = Math.sin(gy * 0.3) * 8 * s;
        ctx.beginPath();
        ctx.moveTo(x + offset, gy);
        ctx.bezierCurveTo(
          x + w * 0.3 + offset, gy + 1.5 * s,
          x + w * 0.7 - offset, gy - 1.5 * s,
          x + w + offset, gy
        );
        ctx.strokeStyle = '#000';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      ctx.restore();

      // ── Recessed platter area ──
      const platterCx = x + Math.round(w * 0.42);
      const platterCy = y + Math.round(h * 0.52);
      ctx.beginPath();
      ctx.arc(platterCx, platterCy, 132 * s, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.15)';
      ctx.fill();

      ctx.restore();
    }

    /** Draw the metallic platter */
    _drawPlatter(ctx, cx, cy, radius, s) {
      ctx.save();

      // ── Platter shadow ──
      ctx.shadowColor = 'rgba(0, 0, 0, 0.3)';
      ctx.shadowBlur = 8 * s;
      ctx.shadowOffsetY = 3 * s;

      // ── Main platter disc ──
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      const platGrad = ctx.createRadialGradient(cx - 30 * s, cy - 30 * s, 10 * s, cx, cy, radius);
      platGrad.addColorStop(0, '#8a8a8a');
      platGrad.addColorStop(0.3, '#777');
      platGrad.addColorStop(0.7, '#666');
      platGrad.addColorStop(1, '#555');
      ctx.fillStyle = platGrad;
      ctx.fill();

      // ── Concentric ridges ──
      ctx.shadowColor = 'transparent';
      ctx.lineWidth = 0.5;
      for (let r = radius - 3; r > 5; r -= 5 * s) {
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.strokeStyle = r % (10 * s) < 5
          ? 'rgba(255, 255, 255, 0.04)'
          : 'rgba(255, 255, 255, 0.02)';
        ctx.stroke();
      }

      // ── Platter edge ──
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.restore();
    }

    /** Draw the album sleeve leaning against the turntable — large, on the left */
    _drawAlbumSleeve(ctx, sleeveX, sleeveY, sleeveSize, s) {
      const artwork = this.artworkManager.getCurrent();
      const sleeveW = sleeveSize;
      const sleeveH = sleeveSize;
      const r = Math.round(6 * s);

      ctx.save();

      // Slight rotation for leaning effect
      ctx.translate(sleeveX + sleeveW / 2, sleeveY + sleeveH / 2);
      ctx.rotate(-7 * Math.PI / 180);
      ctx.translate(-sleeveW / 2, -sleeveH / 2);

      // ── Shadow ──
      ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
      ctx.shadowBlur = 25 * s;
      ctx.shadowOffsetX = 5 * s;
      ctx.shadowOffsetY = 12 * s;

      // ── Sleeve background ──
      ctx.beginPath();
      ctx.moveTo(r, 0);
      ctx.lineTo(sleeveW - r, 0);
      ctx.arcTo(sleeveW, 0, sleeveW, r, r);
      ctx.lineTo(sleeveW, sleeveH - r);
      ctx.arcTo(sleeveW, sleeveH, sleeveW - r, sleeveH, r);
      ctx.lineTo(r, sleeveH);
      ctx.arcTo(0, sleeveH, 0, sleeveH - r, r);
      ctx.lineTo(0, r);
      ctx.arcTo(0, 0, r, 0, r);
      ctx.closePath();

      // ── Fill with artwork or placeholder ──
      if (artwork && artwork.complete && artwork.naturalWidth > 0) {
        ctx.save();
        ctx.clip();
        ctx.drawImage(artwork, 0, 0, sleeveW, sleeveH);
        ctx.restore();

        // Re-draw path for border
        ctx.beginPath();
        ctx.moveTo(r, 0);
        ctx.lineTo(sleeveW - r, 0);
        ctx.arcTo(sleeveW, 0, sleeveW, r, r);
        ctx.lineTo(sleeveW, sleeveH - r);
        ctx.arcTo(sleeveW, sleeveH, sleeveW - r, sleeveH, r);
        ctx.lineTo(r, sleeveH);
        ctx.arcTo(0, sleeveH, 0, sleeveH - r, r);
        ctx.lineTo(0, r);
        ctx.arcTo(0, 0, r, 0, r);
        ctx.closePath();
      } else {
        // Placeholder gradient
        const placeholderGrad = ctx.createLinearGradient(0, 0, sleeveW, sleeveH);
        placeholderGrad.addColorStop(0, '#2a2420');
        placeholderGrad.addColorStop(1, '#1a1614');
        ctx.fillStyle = placeholderGrad;
        ctx.fill();
      }

      // ── Sleeve border ──
      ctx.shadowColor = 'transparent';
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // ── Subtle inner highlight for premium feel ──
      ctx.globalAlpha = 0.04;
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1;
      const inset = 4 * s;
      ctx.beginPath();
      ctx.moveTo(r + inset, inset);
      ctx.lineTo(sleeveW - r - inset, inset);
      ctx.stroke();
      ctx.globalAlpha = 1.0;

      ctx.restore();
    }

    /** Draw a small power LED indicator */
    _drawPowerLED(ctx, x, y, s) {
      const ledRadius = 3 * s;

      ctx.save();

      // LED glow
      if (this.isPlaying) {
        ctx.beginPath();
        ctx.arc(x, y, ledRadius + 4 * s, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(54, 212, 124, 0.15)';
        ctx.fill();
      }

      // LED body
      ctx.beginPath();
      ctx.arc(x, y, ledRadius, 0, Math.PI * 2);
      ctx.fillStyle = this.isPlaying ? '#36D47C' : '#333';
      ctx.fill();

      // LED highlight
      ctx.beginPath();
      ctx.arc(x - 0.5 * s, y - 0.5 * s, 1.2 * s, 0, Math.PI * 2);
      ctx.fillStyle = this.isPlaying
        ? 'rgba(255, 255, 255, 0.4)'
        : 'rgba(255, 255, 255, 0.1)';
      ctx.fill();

      ctx.restore();
    }
  }

  window.Vinyl.Turntable = Turntable;
})();
