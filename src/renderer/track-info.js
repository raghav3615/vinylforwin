(function() {
    window.Vinyl = window.Vinyl || {};

    class TrackInfo {
        constructor(element) {
            this.element = element;
            this.titleEl = document.getElementById('track-title');
            this.artistEl = document.getElementById('track-artist');
            this.artEl = document.getElementById('track-art');
            this.progressBar = document.getElementById('progress-bar');
            this.timeElapsed = document.getElementById('time-elapsed');
            this.timeTotal = document.getElementById('time-total');
        }
        
        update(track) {
            this.titleEl.textContent = track.title || 'Unknown Title';
            this.artistEl.textContent = track.artist || 'Unknown Artist';
            if (track.artworkUrl) {
                this.artEl.src = track.artworkUrl;
            }
        }
        
        formatTime(seconds) {
            if (!seconds || isNaN(seconds)) return '0:00';
            const m = Math.floor(seconds / 60);
            const s = Math.floor(seconds % 60);
            return `${m}:${s.toString().padStart(2, '0')}`;
        }
        
        setProgress(elapsed, duration) {
            const percent = (duration > 0) ? (elapsed / duration) * 100 : 0;
            this.progressBar.style.width = `${Math.min(100, Math.max(0, percent))}%`;
            this.timeElapsed.textContent = this.formatTime(elapsed);
            this.timeTotal.textContent = this.formatTime(duration);
        }
        
        show() {
            this.element.classList.add('visible');
        }
        
        hide() {
            this.element.classList.remove('visible');
        }
    }

    window.Vinyl.TrackInfo = TrackInfo;
})();
