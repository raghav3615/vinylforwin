/**
 * Vinyl for Windows — Turntable Scene Renderer
 * 
 * Composites the complete turntable scene on canvas:
 * - Warm wood plinth/base with rounded corners and depth shadow
 * - Metallic platter with concentric ridges
 * - Spinning vinyl record (Record module)
 * - Articulating tonearm (ToneArm module)
 * - Album sleeve leaning against the turntable
 * - Power indicator LED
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

      // Scene dimensions (logical pixels)
      this.width = 650;
      this.height = 420;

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
      if (this.showSleeve) {
        this._drawAlbumSleeve(ctx);
      }
      this._drawPlinth(ctx);
      this._drawPlatter(ctx);

      const recordX = 235;
      const recordY = 210;
      this.record.update(dt, this.isPlaying);
      this.record.draw(ctx, recordX, recordY);

      const pivotX = 490;
      const pivotY = 80;
      this.tonearm.draw(ctx, pivotX, pivotY, this.progress, this.isPlaying);

      this._drawPowerLED(ctx);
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
      // Just a simple rendering showing the artwork largely, and small record spinning
      const cx = this.width / 2 - 80;
      const cy = this.height / 2;
      const size = 300;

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
      const rx = cx + 80;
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
    _drawPlinth(ctx) {
      const x = 60;
      const y = 30;
      const w = 510;
      const h = 370;
      const r = 14;

      ctx.save();

      // ── Deep shadow ──
      ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
      ctx.shadowBlur = 35;
      ctx.shadowOffsetX = 5;
      ctx.shadowOffsetY = 15;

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
      for (let gy = y; gy < y + h; gy += 6) {
        const offset = Math.sin(gy * 0.3) * 8;
        ctx.beginPath();
        ctx.moveTo(x + offset, gy);
        ctx.bezierCurveTo(
          x + w * 0.3 + offset, gy + 1.5,
          x + w * 0.7 - offset, gy - 1.5,
          x + w + offset, gy
        );
        ctx.strokeStyle = '#000';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      ctx.restore();

      // ── Recessed platter area ──
      ctx.beginPath();
      ctx.arc(235, 210, 155, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.15)';
      ctx.fill();

      ctx.restore();
    }

    /** Draw the metallic platter */
    _drawPlatter(ctx) {
      const cx = 235;
      const cy = 210;
      const radius = 152;

      ctx.save();

      // ── Platter shadow ──
      ctx.shadowColor = 'rgba(0, 0, 0, 0.3)';
      ctx.shadowBlur = 8;
      ctx.shadowOffsetY = 3;

      // ── Main platter disc ──
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      const platGrad = ctx.createRadialGradient(cx - 30, cy - 30, 10, cx, cy, radius);
      platGrad.addColorStop(0, '#8a8a8a');
      platGrad.addColorStop(0.3, '#777');
      platGrad.addColorStop(0.7, '#666');
      platGrad.addColorStop(1, '#555');
      ctx.fillStyle = platGrad;
      ctx.fill();

      // ── Concentric ridges ──
      ctx.shadowColor = 'transparent';
      ctx.lineWidth = 0.5;
      for (let r = radius - 3; r > 5; r -= 5) {
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.strokeStyle = r % 10 === 0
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

    /** Draw the album sleeve leaning against the turntable */
    _drawAlbumSleeve(ctx) {
      const artwork = this.artworkManager.getCurrent();
      const sleeveX = 8;
      const sleeveY = 80;
      const sleeveW = 110;
      const sleeveH = 110;
      const r = 4;

      ctx.save();

      // Slight rotation for leaning effect
      ctx.translate(sleeveX + sleeveW / 2, sleeveY + sleeveH / 2);
      ctx.rotate(-5 * Math.PI / 180);
      ctx.translate(-sleeveW / 2, -sleeveH / 2);

      // ── Shadow ──
      ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
      ctx.shadowBlur = 15;
      ctx.shadowOffsetX = 3;
      ctx.shadowOffsetY = 8;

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
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.restore();
    }

    /** Draw a small power LED indicator */
    _drawPowerLED(ctx) {
      const x = 90;
      const y = 365;
      const ledRadius = 3;

      ctx.save();

      // LED glow
      if (this.isPlaying) {
        ctx.beginPath();
        ctx.arc(x, y, ledRadius + 4, 0, Math.PI * 2);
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
      ctx.arc(x - 0.5, y - 0.5, 1.2, 0, Math.PI * 2);
      ctx.fillStyle = this.isPlaying
        ? 'rgba(255, 255, 255, 0.4)'
        : 'rgba(255, 255, 255, 0.1)';
      ctx.fill();

      ctx.restore();
    }
  }

  window.Vinyl.Turntable = Turntable;
})();
