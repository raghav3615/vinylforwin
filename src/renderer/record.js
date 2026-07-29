/**
 * Vinyl for Windows — Record Renderer
 * 
 * Draws a photorealistic vinyl record on canvas with:
 * - Concentric groove pattern with deterministic subtle variation
 * - Circular album artwork center label
 * - Light reflection arc across the surface
 * - Smooth spin animation with ease-in/out
 * - Dynamic scaling for different display sizes
 */

(function () {
  'use strict';
  window.Vinyl = window.Vinyl || {};

  class Record {
    constructor() {
      this.angle = 0;
      this.spinSpeed = 0;
      /** Target speed: ~2° per frame at 60fps ≈ 33⅓ RPM feel */
      this.targetSpinSpeed = 2.0 * (Math.PI / 180);
      this.baseRadius = 140;
      this.radius = 140;
      this.scale = 1.0;
      this.artwork = null;
      /** Pre-computed groove opacities for deterministic rendering (no flicker) */
      this.grooveOpacities = [];
      this._initGrooves();
    }

    /** Set the scale factor and recompute grooves */
    setScale(s) {
      this.scale = s;
      this.radius = Math.round(this.baseRadius * s);
      this._initGrooves();
    }

    /** Pre-compute groove ring opacities so they don't flicker */
    _initGrooves() {
      this.grooveOpacities = [];
      const innerLimit = this.radius * 0.35; // leave space for label
      const step = Math.max(2, 2.5 * this.scale);
      for (let r = this.radius - 2; r > innerLimit; r -= step) {
        // Deterministic subtle variation using golden ratio
        const t = r / this.radius;
        const op = 0.015 + Math.abs(Math.sin(r * 1.618)) * 0.025;
        this.grooveOpacities.push({ r, op });
      }
    }

    setArtwork(image) {
      this.artwork = image;
    }

    update(dt, isPlaying) {
      // Smooth ease-in/out for spin speed
      const target = isPlaying ? this.targetSpinSpeed : 0;
      this.spinSpeed += (target - this.spinSpeed) * 0.04;

      // Time-scaled rotation
      const timeScale = dt ? (dt / 16.666) : 1;
      this.angle += this.spinSpeed * timeScale;

      // Wrap angle to avoid floating point growth
      if (this.angle > Math.PI * 200) {
        this.angle -= Math.PI * 200;
      }
    }

    draw(ctx, x, y) {
      const s = this.scale;
      ctx.save();
      ctx.translate(x, y);

      // ── Drop shadow ──
      ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
      ctx.shadowBlur = 20 * s;
      ctx.shadowOffsetX = 4 * s;
      ctx.shadowOffsetY = 8 * s;

      // ── Outer disc (base) ──
      ctx.beginPath();
      ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
      ctx.fillStyle = '#0d0d0d';
      ctx.fill();

      // Remove shadow for inner details
      ctx.shadowColor = 'transparent';

      // ── Outer edge bevel ──
      ctx.beginPath();
      ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // ── Rotate for grooves and label ──
      ctx.save();
      ctx.rotate(this.angle);

      // ── Groove rings (deterministic) ──
      ctx.lineWidth = 0.8;
      for (const { r, op } of this.grooveOpacities) {
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(255, 255, 255, ${op})`;
        ctx.stroke();
      }

      // ── Lead-in groove (outermost) ──
      ctx.beginPath();
      ctx.arc(0, 0, this.radius - 5, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
      ctx.lineWidth = 2;
      ctx.stroke();

      // ── Center label ──
      const labelRadius = this.radius * 0.32;

      // Label background (warm gradient if no artwork)
      ctx.beginPath();
      ctx.arc(0, 0, labelRadius, 0, Math.PI * 2);
      const labelGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, labelRadius);
      labelGrad.addColorStop(0, '#d4bc9e');
      labelGrad.addColorStop(0.7, '#c9ad8a');
      labelGrad.addColorStop(1, '#a08968');
      ctx.fillStyle = labelGrad;
      ctx.fill();

      // ── Album artwork on label ──
      if (this.artwork && this.artwork.complete && this.artwork.naturalWidth > 0) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(0, 0, labelRadius, 0, Math.PI * 2);
        ctx.clip();
        const size = labelRadius * 2;
        ctx.drawImage(this.artwork, -labelRadius, -labelRadius, size, size);
        ctx.restore();
      }

      // ── Label ring edge ──
      ctx.beginPath();
      ctx.arc(0, 0, labelRadius, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.15)';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.restore(); // End rotation

      // ── Light reflection (static, doesn't spin) ──
      const refGrad = ctx.createLinearGradient(
        -this.radius * 0.7, -this.radius * 0.7,
        this.radius * 0.7, this.radius * 0.7
      );
      refGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
      refGrad.addColorStop(0.35, 'rgba(255, 255, 255, 0)');
      refGrad.addColorStop(0.48, 'rgba(255, 255, 255, 0.06)');
      refGrad.addColorStop(0.52, 'rgba(255, 255, 255, 0.08)');
      refGrad.addColorStop(0.65, 'rgba(255, 255, 255, 0)');
      refGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');

      ctx.beginPath();
      ctx.arc(0, 0, this.radius - 1, 0, Math.PI * 2);
      ctx.fillStyle = refGrad;
      ctx.fill();

      // ── Spindle hole ──
      ctx.beginPath();
      ctx.arc(0, 0, 4.5 * s, 0, Math.PI * 2);
      ctx.fillStyle = '#080808';
      ctx.fill();

      // Spindle metallic highlight
      ctx.beginPath();
      ctx.arc(0, 0, 2.5 * s, 0, Math.PI * 2);
      const spindleGrad = ctx.createRadialGradient(-0.5 * s, -0.5 * s, 0, 0, 0, 2.5 * s);
      spindleGrad.addColorStop(0, '#aaa');
      spindleGrad.addColorStop(1, '#555');
      ctx.fillStyle = spindleGrad;
      ctx.fill();

      ctx.restore();
    }
  }

  window.Vinyl.Record = Record;
})();
