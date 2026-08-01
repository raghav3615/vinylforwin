(function () {
  'use strict';

  const SETUPS = [
    { id: 'classicDeck', name: 'Classic Deck' },
    { id: 'floatingVinyl', name: 'Floating Vinyl' },
    { id: 'albumCanvas', name: 'Album Canvas' }
  ];

  let currentSettings = { setupID: 'classicDeck', wallpaperEnabled: true };
  let isPlaying = false;
  let trackInfo = null;

  function init() {
    renderGrid();
    
    document.getElementById('wallpaper-toggle').addEventListener('change', (e) => {
      saveSetting('wallpaperEnabled', e.target.checked);
    });

    const sizeSlider = document.getElementById('size-slider');
    const sizeValue = document.getElementById('size-value');
    sizeSlider.addEventListener('input', () => {
      sizeValue.textContent = sizeSlider.value + '%';
    });
    sizeSlider.addEventListener('change', () => {
      saveSetting('scale', parseInt(sizeSlider.value, 10));
    });

    if (window.electronAPI) {
      window.electronAPI.getSettings().then(settings => {
        if (settings) {
          currentSettings = { ...currentSettings, ...settings };
          document.getElementById('wallpaper-toggle').checked = currentSettings.wallpaperEnabled;
          syncSizeSlider();
          renderGrid();
        }
      });

      window.electronAPI.onSettings(settings => {
        currentSettings = { ...currentSettings, ...settings };
        document.getElementById('wallpaper-toggle').checked = currentSettings.wallpaperEnabled;
        syncSizeSlider();
        renderGrid();
      });

      window.electronAPI.onTrackUpdate(track => {
        trackInfo = track;
        updateUI();
      });

      window.electronAPI.onPlaybackState(playing => {
        isPlaying = playing;
        updateUI();
      });

      window.electronAPI.onProgressUpdate(data => {
        if (data.elapsed !== undefined) {
          updateProgress(data.elapsed, 240); // Estimate 4 mins
        }
      });

      if (window.electronAPI.getCurrentTrack) {
        window.electronAPI.getCurrentTrack().then(data => {
          if (data) {
            if (data.track) trackInfo = data.track;
            if (data.isPlaying !== undefined) isPlaying = data.isPlaying;
            updateUI();
          }
        });
      }
    }
  }

  function saveSetting(key, value) {
    currentSettings[key] = value;
    if (window.electronAPI) {
      window.electronAPI.saveSettings({ [key]: value });
    }
    if (key === 'setupID') renderGrid();
  }

  function syncSizeSlider() {
    const val = currentSettings.scale || 100;
    document.getElementById('size-slider').value = val;
    document.getElementById('size-value').textContent = val + '%';
  }

  function renderGrid() {
    const grid = document.getElementById('setup-grid');
    grid.innerHTML = '';

    SETUPS.forEach(setup => {

      const isSelected = currentSettings.setupID === setup.id;
      const card = document.createElement('div');
      card.className = `setup-card ${isSelected ? 'selected' : ''}`;
      card.onclick = () => saveSetting('setupID', setup.id);

      card.innerHTML = `
        <div class="setup-card-preview preview-${setup.id}">
          <div class="preview-graphic"></div>
        </div>
        <div class="setup-card-footer">
          <span class="setup-name">${setup.name}</span>
          <div class="setup-check"></div>
        </div>
      `;
      grid.appendChild(card);
    });
  }

  function updateUI() {
    const statusPill = document.getElementById('music-status-pill') || document.getElementById('spotify-status-pill');
    const statusText = document.getElementById('music-status-text') || document.getElementById('spotify-status-text');
    const npBar = document.getElementById('now-playing-bar');
    const npStatus = document.getElementById('now-playing-status');

    if (isPlaying || trackInfo) {
      statusPill.classList.add('active');
      statusText.textContent = trackInfo ? `${trackInfo.source} running` : 'Music running';
      npBar.style.display = 'flex';
      npStatus.style.display = 'none';

      document.getElementById('np-title').textContent = trackInfo.title || 'Unknown Title';
      document.getElementById('np-artist').textContent = trackInfo.artist || 'Unknown Artist';
      
      const artEl = document.getElementById('np-artwork');
      if (trackInfo.artworkUrl) {
        artEl.src = trackInfo.artworkUrl;
      } else {
        artEl.src = ''; 
        // fallback color handled by css
      }
    } else {
      statusPill.classList.remove('active');
      statusText.textContent = 'No music running';
      npBar.style.display = 'none';
      npStatus.style.display = 'flex';
      document.getElementById('status-message').textContent = 'Waiting for music...';
    }
  }

  function updateProgress(elapsed, total) {
    const p = document.getElementById('np-progress-bar');
    const ratio = Math.min(1, elapsed / total) * 100;
    p.style.setProperty('--progress', `${ratio}%`);

    document.getElementById('np-time-elapsed').textContent = formatTime(elapsed);
    document.getElementById('np-time-total').textContent = formatTime(total);
  }

  function formatTime(secs) {
    const s = Math.floor(secs);
    const m = Math.floor(s / 60);
    const rs = s % 60;
    return `${m}:${rs.toString().padStart(2, '0')}`;
  }

  window.addEventListener('DOMContentLoaded', init);
})();
