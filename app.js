(() => {
  const els = {
    fileInput: document.getElementById('fileInput'),
    chooseBtn: document.getElementById('chooseBtn'),
    fileName: document.getElementById('fileName'),
    lineHeight: document.getElementById('lineHeight'),
    fontSize: document.getElementById('fontSize'),
    fontColor: document.getElementById('fontColor'),
    strokeColor: document.getElementById('strokeColor'),
    fontFamily: document.getElementById('fontFamily'),
    fontWeight: document.getElementById('fontWeight'),
    subtitlesInput: document.getElementById('subtitlesInput'),
    downloadPng: document.getElementById('downloadPng'),
    downloadJpg: document.getElementById('downloadJpg'),
    resetBtn: document.getElementById('resetBtn'),
    placeholder: document.getElementById('placeholder'),
    canvas: document.getElementById('canvas'),
    previewBox: document.getElementById('previewBox'),
  };

  const state = {
    imageFile: undefined,
    imageBitmap: undefined,
    subtitles: [],
    settings: {
      lineHeightPx: 40,
      fontSizePx: 20,
      fontColor: '#000000',
      strokeColor: '#000000',
      fontFamily: 'system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial, sans-serif',
      fontWeight: 'normal',
      gapPx: 4,
      bgColor: '#000000',
      bgOpacity: 0.6,
      paddingX: 16,
      paddingY: 8,
      minFontSizePx: 10,
      maxLines: 50,
    },
  };

  // Helpers
  function hexToRgba(hex, alpha = 1) {
    const clean = hex.replace('#', '');
    const bigint = parseInt(clean.length === 3 ? clean.split('').map(x=>x+x).join('') : clean, 16);
    const r = (bigint >> 16) & 255;
    const g = (bigint >> 8) & 255;
    const b = bigint & 255;
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  function getLinesFromInput() {
    const raw = els.subtitlesInput.value || '';
    return raw
      .split(/\r?\n/)
      .map(s => s.trim())
      .filter(Boolean)
      .slice(0, state.settings.maxLines);
  }

  function updateButtonsEnabled() {
    const hasImage = Boolean(state.imageBitmap);
    els.downloadPng.disabled = !hasImage;
    els.downloadJpg.disabled = !hasImage;
  }

  async function loadImage(file) {
    const okTypes = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
    if (!okTypes.includes(file.type)) {
      alert('仅支持 png/jpg/jpeg/webp 格式');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      alert('文件过大，建议小于 10MB');
      return;
    }
    state.imageFile = file;
    try {
      const imgBitmap = await createImageBitmap(file);
      state.imageBitmap = imgBitmap;
      els.fileName.textContent = file.name;
      render();
    } catch (e) {
      console.error(e);
      alert('图片加载失败');
    }
  }

  function setCanvasSizeToImage() {
    const { imageBitmap } = state;
    const canvas = els.canvas;
    if (!imageBitmap) return;
    canvas.width = imageBitmap.width;
    canvas.height = imageBitmap.height;
  }

  function computeFont(ctx, size) {
    const s = state.settings;
    return `${s.fontWeight} ${size}px ${s.fontFamily}`;
  }

  function render() {
    const { imageBitmap } = state;
    const lines = getLinesFromInput();
    state.subtitles = lines;

    updateButtonsEnabled();

    if (!imageBitmap) {
      els.canvas.style.display = 'none';
      els.placeholder.style.display = 'flex';
      return;
    }

    setCanvasSizeToImage();
    const canvas = els.canvas;
    const ctx = canvas.getContext('2d');

    // Draw original image
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(imageBitmap, 0, 0);

    // Draw subtitles area from bottom to top
    const s = state.settings;
    const totalHeight = lines.length * s.lineHeightPx + Math.max(lines.length - 1, 0) * s.gapPx;
    let yBottom = canvas.height; // start from bottom

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const rectHeight = s.lineHeightPx;
      const y = yBottom - rectHeight; // rect's top

      // background rectangle full width
      ctx.fillStyle = hexToRgba(s.bgColor, s.bgOpacity);
      ctx.fillRect(0, y, canvas.width, rectHeight);

      // text sizing: try desired size; shrink if overflow
      let fontSize = s.fontSizePx;
      ctx.font = computeFont(ctx, fontSize);
      let metrics = ctx.measureText(line);
      const availWidth = canvas.width - 2 * s.paddingX;
      if (metrics.width > availWidth) {
        // scale proportionally but not below minFontSizePx
        const ratio = availWidth / metrics.width;
        fontSize = Math.max(Math.floor(fontSize * ratio), s.minFontSizePx);
        ctx.font = computeFont(ctx, fontSize);
        metrics = ctx.measureText(line);
        if (metrics.width > availWidth) {
          // still too long
          console.warn('文本过长：', line);
        }
      }

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const cx = canvas.width / 2;
      const cy = y + rectHeight / 2;

      // stroke for readability
      ctx.lineJoin = 'round';
      ctx.lineWidth = Math.max(2, Math.floor(fontSize / 10));
      ctx.strokeStyle = s.strokeColor;
      ctx.strokeText(line, cx, cy);

      ctx.fillStyle = s.fontColor;
      ctx.fillText(line, cx, cy);

      // next rect: move up by (lineHeight + gap)
      yBottom = y - s.gapPx;
    }

    // Show canvas preview scaled to box
    els.placeholder.style.display = 'none';
    els.canvas.style.display = 'block';

    // Fit canvas into preview box by CSS max sizes
    fitCanvasToBox();
  }

  function fitCanvasToBox() {
    // Using CSS max-width/height; here we can adjust via transform for high DPI
    // keep default; browsers will scale visually.
  }

  function download(type) {
    const { imageBitmap } = state;
    if (!imageBitmap) return;
    const quality = type === 'image/jpeg' ? 0.92 : undefined;
    const dataUrl = els.canvas.toDataURL(type, quality);
    const a = document.createElement('a');
    const name = state.imageFile ? state.imageFile.name.replace(/\.[^.]+$/, '') : 'image';
    a.download = `${name}_带字幕.${type === 'image/png' ? 'png' : 'jpg'}`;
    a.href = dataUrl;
    a.click();
  }

  function reset() {
    els.lineHeight.value = 40;
    els.fontSize.value = 20;
    els.fontColor.value = '#000000';
    els.strokeColor.value = '#000000';
    els.fontFamily.value = 'system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial, sans-serif';
    els.fontWeight.value = 'normal';
    els.subtitlesInput.value = '';

    state.settings.lineHeightPx = 40;
    state.settings.fontSizePx = 20;
    state.settings.fontColor = '#000000';
    state.settings.strokeColor = '#000000';
    state.settings.fontFamily = 'system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial, sans-serif';
    state.settings.fontWeight = 'normal';
    render();
  }

  // Events
  els.chooseBtn.addEventListener('click', () => els.fileInput.click());
  els.fileInput.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (file) loadImage(file);
  });

  // settings
  els.lineHeight.addEventListener('input', () => {
    const v = Number(els.lineHeight.value);
    if (Number.isFinite(v) && v >= 20 && v <= 200) {
      state.settings.lineHeightPx = v;
      render();
    }
  });
  els.fontSize.addEventListener('input', () => {
    const v = Number(els.fontSize.value);
    if (Number.isFinite(v) && v >= 10 && v <= 120) {
      state.settings.fontSizePx = v;
      render();
    }
  });
  els.fontColor.addEventListener('input', () => { state.settings.fontColor = els.fontColor.value; render(); });
  els.strokeColor.addEventListener('input', () => { state.settings.strokeColor = els.strokeColor.value; render(); });
  els.fontFamily.addEventListener('change', () => { state.settings.fontFamily = els.fontFamily.value; render(); });
  els.fontWeight.addEventListener('change', () => { state.settings.fontWeight = els.fontWeight.value; render(); });
  els.subtitlesInput.addEventListener('input', render);

  els.downloadPng.addEventListener('click', () => download('image/png'));
  els.downloadJpg.addEventListener('click', () => download('image/jpeg'));
  els.resetBtn.addEventListener('click', reset);

  // Initial state
  updateButtonsEnabled();
})();