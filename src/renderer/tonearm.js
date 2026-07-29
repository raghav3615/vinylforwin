/**
 * Vinyl for Windows — Tonearm Renderer
 * 
 * Draws a photorealistic tonearm assembly on canvas with:
 * - Metallic pivot base with gradient shine
 * - Tapered arm with brushed aluminum appearance
 * - Headshell with cartridge and stylus indicator
 * - Counter-weight at the back
 * - Smooth angular interpolation based on playback progress
 */

(function () {
  'use strict';
  window.Vinyl = window.Vinyl || {};

  class ToneArm {
    constructor() {
      /** Current visual angle (degrees, smoothly interpolated) */
      this.currentAngle = -30;
      /** Target angle based on playback state */
      this.targetAngle = -30;
    }

    /**
     * Draw the tonearm assembly
     * @param {CanvasRenderingContext2D} ctx
     * @param {number} pivotX - Pivot mount X position
     * @param {number} pivotY - Pivot mount Y position  
     * @param {number} progress - Playback progress 0.0 to 1.0
     * @param {boolean} isPlaying - Whether music is currently playing
     */
    draw(ctx, pivotX, pivotY, progress, isPlaying) {
      // ── Compute target angle ──
      if (isPlaying) {
        // Map progress (0→1) to angle (12°→28°)
        this.targetAngle = 12 + (progress * 16);
      } else {
        this.targetAngle = -30; // Rest position
      }

      // ── Smooth interpolation ──
      const diff = this.targetAngle - this.currentAngle;
      // Faster when going to play position, slower for sweep
      const ease = Math.abs(diff) > 10 ? 0.04 : 0.02;
      this.currentAngle += diff * ease;

      ctx.save();
      ctx.translate(pivotX, pivotY);
      ctx.rotate(this.currentAngle * Math.PI / 180);

      // ── Drop shadow for depth ──
      ctx.shadowColor = 'rgba(0, 0, 0, 0.4)';
      ctx.shadowBlur = 12;
      ctx.shadowOffsetX = 4;
      ctx.shadowOffsetY = 8;

      // ── Counter-weight (behind arm) ──
      this._drawRoundRect(ctx, -16, -48, 32, 22, 6);
      const cwGrad = ctx.createLinearGradient(-16, -48, 16, -26);
      cwGrad.addColorStop(0, '#555');
      cwGrad.addColorStop(0.3, '#999');
      cwGrad.addColorStop(0.5, '#bbb');
      cwGrad.addColorStop(0.7, '#999');
      cwGrad.addColorStop(1, '#444');
      ctx.fillStyle = cwGrad;
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      ctx.lineWidth = 0.5;
      ctx.stroke();

      // ── Main arm shaft ──
      ctx.shadowColor = 'rgba(0, 0, 0, 0.3)';
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.moveTo(-3.5, -5);
      ctx.lineTo(3.5, -5);
      ctx.lineTo(2, 210);
      ctx.lineTo(-2, 210);
      ctx.closePath();

      const armGrad = ctx.createLinearGradient(-3.5, 0, 3.5, 0);
      armGrad.addColorStop(0, '#777');
      armGrad.addColorStop(0.2, '#bbb');
      armGrad.addColorStop(0.5, '#ddd');
      armGrad.addColorStop(0.8, '#bbb');
      armGrad.addColorStop(1, '#666');
      ctx.fillStyle = armGrad;
      ctx.fill();

      // Arm edge highlight
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
      ctx.lineWidth = 0.5;
      ctx.stroke();

      // ── Headshell (angled at the tip) ──
      ctx.save();
      ctx.translate(0, 210);
      ctx.rotate(22 * Math.PI / 180);
      ctx.shadowColor = 'transparent';

      // Headshell body
      this._drawRoundRect(ctx, -7, 0, 14, 32, 3);
      ctx.fillStyle = '#1a1a1a';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.lineWidth = 0.5;
      ctx.stroke();

      // Cartridge
      this._drawRoundRect(ctx, -4, 4, 8, 16, 2);
      ctx.fillStyle = '#333';
      ctx.fill();

      // Stylus tip (accent color dot)
      ctx.beginPath();
      ctx.arc(0, 28, 1.8, 0, Math.PI * 2);
      ctx.fillStyle = '#C9AD8A'; // Vinyl accent color
      ctx.fill();

      // Stylus glow
      ctx.beginPath();
      ctx.arc(0, 28, 4, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(201, 173, 138, 0.15)';
      ctx.fill();

      ctx.restore(); // End headshell

      // ── Pivot base (drawn last — on top of arm root) ──
      ctx.shadowColor = 'transparent';

      // Outer pivot ring
      ctx.beginPath();
      ctx.arc(0, 0, 22, 0, Math.PI * 2);
      const pivotGrad = ctx.createRadialGradient(-3, -3, 2, 0, 0, 22);
      pivotGrad.addColorStop(0, '#ddd');
      pivotGrad.addColorStop(0.5, '#aaa');
      pivotGrad.addColorStop(1, '#666');
      ctx.fillStyle = pivotGrad;
      ctx.fill();

      // Pivot edge
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
      ctx.lineWidth = 1;
      ctx.stroke();

      // Inner pivot
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      const innerGrad = ctx.createRadialGradient(-1, -1, 1, 0, 0, 10);
      innerGrad.addColorStop(0, '#444');
      innerGrad.addColorStop(1, '#222');
      ctx.fillStyle = innerGrad;
      ctx.fill();

      ctx.restore(); // End tonearm
    }

    /** Helper: draw a rounded rectangle (works even without native roundRect) */
    _drawRoundRect(ctx, x, y, w, h, r) {
      ctx.beginPath();
      if (ctx.roundRect) {
        ctx.roundRect(x, y, w, h, r);
      } else {
        // Manual fallback
        ctx.moveTo(x + r, y);
        ctx.lineTo(x + w - r, y);
        ctx.arcTo(x + w, y, x + w, y + r, r);
        ctx.lineTo(x + w, y + h - r);
        ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
        ctx.lineTo(x + r, y + h);
        ctx.arcTo(x, y + h, x, y + h - r, r);
        ctx.lineTo(x, y + r);
        ctx.arcTo(x, y, x + r, y, r);
      }
      ctx.closePath();
    }
  }

  window.Vinyl.ToneArm = ToneArm;
})();
