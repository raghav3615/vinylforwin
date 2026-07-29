(function() {
    window.Vinyl = window.Vinyl || {};

    class ArtworkManager {
        constructor() {
            this.cache = new Map();
            this.maxCacheSize = 20;
            this.currentImage = null;
            this.previousImage = null;
        }
        
        async loadArtwork(url) {
            if (!url) return null;
            
            if (this.cache.has(url)) {
                this.previousImage = this.currentImage;
                this.currentImage = this.cache.get(url);
                return this.currentImage;
            }
            
            return new Promise((resolve, reject) => {
                const img = new Image();
                img.crossOrigin = 'Anonymous';
                
                img.onload = () => {
                    this.manageCache(url, img);
                    this.previousImage = this.currentImage;
                    this.currentImage = img;
                    resolve(img);
                };
                
                img.onerror = (err) => {
                    console.error('Failed to load artwork:', url);
                    reject(err);
                };
                
                img.src = url;
            });
        }
        
        manageCache(url, img) {
            if (this.cache.size >= this.maxCacheSize) {
                // Remove oldest entry (Map iterates in insertion order)
                const firstKey = this.cache.keys().next().value;
                this.cache.delete(firstKey);
            }
            this.cache.set(url, img);
        }
        
        getCurrent() {
            return this.currentImage;
        }
        
        getPrevious() {
            return this.previousImage;
        }
    }

    window.Vinyl.ArtworkManager = ArtworkManager;
})();
