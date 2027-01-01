'use strict';

const api = window.converterAPI;
document.documentElement.dataset.platform = api.platform;
const versionButton = document.getElementById('app-version');
versionButton.textContent = 'v' + api.version;
versionButton.addEventListener('click', () => api.showAbout());
const elements = {
  addFiles: document.getElementById('add-files-button'),
  browse: document.getElementById('browse-button'),
  dropZone: document.getElementById('drop-zone'),
  queueList: document.getElementById('queue-list'),
  emptyState: document.getElementById('empty-state'),
  queueCount: document.getElementById('queue-count'),
  clearFinished: document.getElementById('clear-finished-button'),
  selectedContent: document.getElementById('selected-source-content'),
  selectedFileName: document.getElementById('selected-file-name'),
  selectedTags: document.getElementById('selected-tags'),
  sourceAlphaRow: document.getElementById('source-alpha-row'),
  sourceAlphaMode: document.getElementById('source-alpha-mode'),
  autoAlphaHint: document.getElementById('auto-alpha-hint'),
  noAlphaPolicy: document.getElementById('no-alpha-policy'),
  noAlphaDescription: document.getElementById('no-alpha-description'),
  preserveAudio: document.getElementById('preserve-audio'),
  chooseOutput: document.getElementById('choose-output-button'),
  resetOutput: document.getElementById('reset-output-button'),
  outputLocation: document.getElementById('output-location'),
  idleStatus: document.getElementById('idle-status'),
  overallProgress: document.getElementById('overall-progress'),
  overallProgressBar: document.getElementById('overall-progress-bar'),
  overallProgressLabel: document.getElementById('overall-progress-label'),
  start: document.getElementById('start-button'),
  cancel: document.getElementById('cancel-button'),
  previewModal: document.getElementById('preview-modal'),
  previewFileName: document.getElementById('preview-file-name'),
  previewVideo: document.getElementById('preview-video'),
  previewCanvas: document.getElementById('preview-canvas'),
  previewLayout: document.getElementById('preview-layout-label'),
  previewAlpha: document.getElementById('preview-alpha-label'),
  closePreview: document.getElementById('close-preview-button'),
  toast: document.getElementById('toast')
};

const defaultSettings = {
  language: 'zh',
  theme: 'system',
  layout: 'color-left',
  outputAlphaMode: 'straight',
  noAlphaPolicy: 'opaque',
  quality: 'high',
  preserveAudio: true,
  outputDirectory: null
};

const state = {
  jobs: [],
  selectedId: null,
  converting: false,
  settings: loadSettings(),
  toastTimer: null
};

const statusLabels = {
  probing: ['正在检测', 'Checking'],
  ready: ['就绪', 'Ready'],
  converting: ['正在转换', 'Converting'],
  validating: ['正在校验', 'Validating'],
  completed: ['已完成', 'Done'],
  error: ['失败', 'Failed'],
  cancelled: ['已取消', 'Cancelled']
};

function t(zh, en) {
  return state.settings.language === 'en' ? en : zh;
}

const systemTheme = matchMedia('(prefers-color-scheme: dark)');
function applyTheme() {
  const theme = state.settings.theme;
  document.documentElement.dataset.theme = theme === 'system'
    ? (systemTheme.matches ? 'dark' : 'light') : theme;
}

function applyPreferences() {
  const { language, theme } = state.settings;
  document.documentElement.lang = t('zh-CN', 'en');
  document.querySelector('#language').value = language;
  document.querySelectorAll('input[name="theme"]').forEach(input => {
    input.checked = input.value === theme;
  });
  for (const field of ['text', 'title', 'aria-label']) {
    const suffix = field === 'text' ? '' : '-' + field;
    document.querySelectorAll('[data-en' + suffix + ']').forEach(node => {
      const original = 'data-zh' + suffix;
      if (!node.hasAttribute(original)) {
        node.setAttribute(original, field === 'text' ? node.textContent : node.getAttribute(field));
      }
      const value = t(node.getAttribute(original), node.getAttribute('data-en' + suffix));
      if (field === 'text') node.textContent = value;
      else node.setAttribute(field, value);
    });
  }
  applyTheme();
  api.setPreferences({ language, theme });
}

function bindPreferences() {
  systemTheme.addEventListener('change', applyTheme);
  document.querySelector('#language').addEventListener('change', event => {
    state.settings.language = event.target.value;
    saveSettings();
    applyPreferences();
    applySettingsToUI();
    renderJobs();
  });
  document.querySelectorAll('input[name="theme"]').forEach(input => {
    input.addEventListener('change', () => {
      state.settings.theme = input.value;
      saveSettings();
      applyPreferences();
    });
  });
}

function errorText(value) {
  const message = String(value).replace(/^Error invoking remote method '[^']+': (Error: )?/, '');
  if (state.settings.language !== 'en') return message;
  const errors = {
    '未找到视频轨道。': 'No video track found.',
    '无法读取视频尺寸、帧率或时长。': 'Could not read video dimensions, frame rate or duration.',
    '该素材没有 Alpha，当前策略已设置为阻止转换。': 'Conversion blocked because the video has no alpha channel.',
    '转换已取消。': 'Conversion cancelled.',
    '输出编码不是 H.264。': 'Expected H.264 output.',
    '已有转换队列在运行。': 'A conversion is already running.'
  };
  return errors[message] || message.replace('输出尺寸 ', 'Output size ').replace('输出像素格式为 ', 'Output pixel format ')
    .replace('输出时长 ', 'Output duration ').replace('，预期 ', ', expected ').replaceAll(' 秒', ' s')
    .replace('进程退出码', 'Process exit code').replace('退出码', 'exit code').replace(/。$/, '.');
}

function loadSettings() {
  try {
    return { ...defaultSettings, ...JSON.parse(localStorage.getItem('converter-settings') || '{}') };
  } catch {
    return { ...defaultSettings };
  }
}

function saveSettings() {
  localStorage.setItem('converter-settings', JSON.stringify(state.settings));
}

function escapeHTML(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function createIcons(root = document) {
  if (window.lucide) window.lucide.createIcons({ root, attrs: { 'stroke-width': 1.8 } });
}

function formatFileSize(bytes) {
  if (!Number.isFinite(bytes)) return '';
  if (bytes >= 1024 ** 3) return `${(bytes / 1024 ** 3).toFixed(1)} GB`;
  if (bytes >= 1024 ** 2) return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
  return `${Math.round(bytes / 1024)} KB`;
}

function formatDuration(seconds) {
  return `${Number(seconds).toFixed(1)} ${t('秒', 's')}`;
}

function formatFrameRate(value) {
  const rounded = Math.round(value);
  return `${Math.abs(value - rounded) < 0.01 ? rounded : value.toFixed(2)} fps`;
}

function formatCodec(metadata) {
  if (metadata.codec === 'prores') return 'ProRes 4444';
  return String(metadata.codec || '').toUpperCase();
}

function fileNameFromPath(filePath) {
  return filePath.split(/[\\/]/).pop() || filePath;
}

function statusVisual(status) {
  if (status === 'completed') return { icon: 'check', className: 'success' };
  if (status === 'error') return { icon: 'triangle-alert', className: 'error' };
  if (status === 'converting' || status === 'validating') return { icon: 'refresh-cw', className: 'active spin' };
  if (status === 'probing') return { icon: 'loader-circle', className: 'spin' };
  if (status === 'cancelled') return { icon: 'square', className: '' };
  return { icon: 'film', className: '' };
}

function rowActions(job) {
  const buttons = [];
  function add(action, icon, label) {
    buttons.push(`<button class="icon-button" data-action="${action}" title="${label}" aria-label="${label}"><i data-lucide="${icon}"></i></button>`);
  }
  if (job.status === 'completed') {
    add('preview', 'play', t('透明预览', 'Preview transparency'));
    add('reveal', 'folder', api.platform === 'win32'
      ? t('在文件资源管理器中显示', 'Show in File Explorer')
      : t('在 Finder 中显示', 'Show in Finder'));
  } else if (job.status === 'error' || job.status === 'cancelled') {
    add('retry', 'rotate-ccw', t('重试', 'Retry'));
  }
  if (!state.converting || !job.inCurrentRun) add('remove', 'x', t('从队列移除', 'Remove from queue'));
  return buttons.join('');
}

function renderJobs() {
  elements.queueCount.textContent = String(state.jobs.length);
  const hasFinished = state.jobs.some((job) => ['completed', 'error', 'cancelled'].includes(job.status));
  elements.clearFinished.classList.toggle('is-hidden', !hasFinished || state.converting);

  const empty = state.jobs.length === 0;
  elements.emptyState.classList.toggle('is-hidden', !empty);
  elements.queueList.classList.toggle('is-hidden', empty);
  elements.queueList.innerHTML = state.jobs.map((job) => {
    const visual = statusVisual(job.status);
    const metadata = job.metadata;
    const details = metadata && !job.errorMessage
      ? `<div class="file-metadata"><span>${escapeHTML(formatCodec(metadata))}</span><span>${metadata.width}×${metadata.height}</span><span>${escapeHTML(formatFrameRate(metadata.frameRate))}</span><span>${metadata.hasAlpha ? 'Alpha' : t('不透明', 'Opaque')}</span><span>${escapeHTML(formatFileSize(metadata.fileSize))}</span></div>`
      : job.errorMessage
        ? `<div class="file-error" title="${escapeHTML(errorText(job.errorMessage))}">${escapeHTML(errorText(job.errorMessage))}</div>`
        : `<div class="file-metadata"><span>${t(...statusLabels[job.status])}</span></div>`;
    const progress = job.status === 'converting' || job.status === 'validating'
      ? `<progress class="item-progress" value="${job.progress || 0}" max="1"></progress>`
      : '';
    const statusClass = visual.className.replace('spin', '').trim();
    return `
      <div class="queue-item ${state.selectedId === job.id ? 'is-selected' : ''}" data-id="${job.id}">
        <div class="file-status-icon ${statusClass}"><i class="${visual.className.includes('spin') ? 'spin' : ''}" data-lucide="${visual.icon}"></i></div>
        <div class="file-details">
          <div class="file-name" title="${escapeHTML(job.fileName)}">${escapeHTML(job.fileName)}</div>
          ${details}${progress}
        </div>
        <div class="job-status ${statusClass}">${t(...statusLabels[job.status])}</div>
        <div class="row-actions">${rowActions(job)}</div>
      </div>`;
  }).join('');
  createIcons(elements.queueList);
  renderSelectedSource();
  updateActionState();
}

function renderSelectedSource() {
  const job = state.jobs.find((item) => item.id === state.selectedId);
  const hasMetadata = Boolean(job?.metadata);
  document.querySelector('#dimensions').textContent = hasMetadata
    ? t('输出尺寸 ', 'Output size ') + (job.metadata.width * 2) + ' × ' + job.metadata.height + ' px'
    : t('输出宽度为原始宽度的 2 倍，高度不变', 'Double the width, keep the original height');
  elements.selectedContent.classList.toggle('is-hidden', !hasMetadata);
  if (!hasMetadata) return;

  const metadata = job.metadata;
  elements.selectedFileName.textContent = job.fileName;
  elements.selectedFileName.title = job.filePath;
  elements.selectedTags.innerHTML = [
    `<span class="metadata-tag">${escapeHTML(formatCodec(metadata))}</span>`,
    `<span class="metadata-tag ${metadata.hasAlpha ? 'alpha' : ''}">${metadata.hasAlpha ? t('含 Alpha', 'With alpha') : t('无 Alpha', 'No alpha')}</span>`,
    `<span class="metadata-tag">${escapeHTML(formatDuration(metadata.duration))}</span>`
  ].join('');
  elements.sourceAlphaRow.classList.toggle('is-hidden', !metadata.hasAlpha);
  elements.autoAlphaHint.classList.toggle('is-hidden', !metadata.hasAlpha);
  if (metadata.hasAlpha) {
    elements.sourceAlphaMode.value = job.sourceAlphaMode || 'automatic';
    const automaticLabel = metadata.automaticAlphaMode === 'premultiplied' ? t('预乘', 'Premultiplied') : t('直通', 'Straight');
    elements.autoAlphaHint.textContent = t('自动判定为', 'Detected as ') + automaticLabel;
  }
}

function updateActionState() {
  const runnable = state.jobs.some((job) => job.metadata && ['ready', 'error', 'cancelled'].includes(job.status));
  elements.start.disabled = state.converting || !runnable;
  elements.start.classList.toggle('is-hidden', state.converting);
  elements.cancel.classList.toggle('is-hidden', !state.converting);
  elements.idleStatus.classList.toggle('is-hidden', state.converting);
  elements.overallProgress.classList.toggle('is-hidden', !state.converting);

  if (state.converting) {
    const work = state.jobs.filter((job) => job.inCurrentRun);
    const completed = work.filter((job) => job.status === 'completed' || job.status === 'error').length;
    const active = work.find((job) => job.status === 'converting' || job.status === 'validating');
    const overall = work.length ? Math.min((completed + (active?.progress || 0)) / work.length, 1) : 0;
    elements.overallProgressBar.style.width = `${Math.round(overall * 100)}%`;
    elements.overallProgressLabel.textContent = `${Math.round(overall * 100)}%`;
  }
}

function updateNoAlphaDescription() {
  const descriptions = {
    opaque: t('生成全白蒙版，在 WebGL 中保持完全不透明。', 'A white mask keeps the video fully opaque.'),
    'black-key': t('根据黑色背景估算 Alpha，深色内容可能被误删。', 'Dark details may also become transparent.'),
    reject: t('检测到无 Alpha 视频时不执行转换。', 'Videos without alpha will be skipped.')
  };
  elements.noAlphaDescription.textContent = descriptions[state.settings.noAlphaPolicy];
}

function applySettingsToUI() {
  const radioValues = {
    layout: state.settings.layout,
    'output-alpha': state.settings.outputAlphaMode,
    quality: state.settings.quality
  };
  for (const [name, value] of Object.entries(radioValues)) {
    const input = document.querySelector(`input[name="${name}"][value="${value}"]`);
    if (input) input.checked = true;
  }
  elements.noAlphaPolicy.value = state.settings.noAlphaPolicy;
  elements.preserveAudio.checked = state.settings.preserveAudio;
  elements.outputLocation.textContent = state.settings.outputDirectory || t('与源文件相同', 'Same as source');
  elements.outputLocation.title = elements.outputLocation.textContent;
  elements.resetOutput.classList.toggle('is-hidden', !state.settings.outputDirectory);
  updateNoAlphaDescription();
}

async function addFilePaths(paths) {
  const allowed = new Set(['mov', 'webm', 'mp4']);
  const existing = new Set(state.jobs.map((job) => job.filePath));
  const candidates = [...new Set(paths)].filter((filePath) => {
    const extension = filePath.split('.').pop().toLowerCase();
    return allowed.has(extension) && !existing.has(filePath);
  });
  if (!candidates.length) return;

  const created = candidates.map((filePath) => ({
    id: crypto.randomUUID(),
    filePath,
    fileName: fileNameFromPath(filePath),
    sourceAlphaMode: 'automatic',
    status: 'probing',
    progress: 0,
    metadata: null,
    errorMessage: null,
    outputPath: null,
    outputUrl: null,
    log: ''
  }));
  state.jobs.push(...created);
  state.selectedId = created[0].id;
  renderJobs();

  await Promise.all(created.map(probeJob));
}

async function probeJob(job) {
    try {
      job.metadata = await api.probe(job.filePath);
      job.status = 'ready';
    } catch (error) {
      job.status = 'error';
      job.errorMessage = error.message;
    }
    renderJobs();
}

async function chooseFiles() {
  const paths = await api.chooseFiles();
  await addFilePaths(paths);
}

function currentOptions() {
  return { ...state.settings };
}

async function startConversion() {
  if (state.converting) return;
  const runnable = state.jobs.filter((job) => job.metadata && ['ready', 'error', 'cancelled'].includes(job.status));
  if (!runnable.length) return;

  state.converting = true;
  for (const job of state.jobs) job.inCurrentRun = false;
  for (const job of runnable) {
    job.inCurrentRun = true;
    job.progress = 0;
    job.errorMessage = null;
    job.outputOptions = currentOptions();
  }
  renderJobs();

  try {
    await api.startConversion({
      jobs: runnable.map((job) => ({
        id: job.id,
        filePath: job.filePath,
        metadata: job.metadata,
        sourceAlphaMode: job.sourceAlphaMode
      })),
      options: currentOptions()
    });
  } catch (error) {
    showToast(errorText(error.message) || t('转换队列运行失败。', 'Conversion failed.'));
  } finally {
    state.converting = false;
    renderJobs();
  }
}

function handleConversionEvent(event) {
  const job = state.jobs.find((item) => item.id === event.id);
  if (!job) return;
  switch (event.type) {
  case 'start':
    job.status = 'converting';
    job.outputPath = event.outputPath;
    job.progress = 0;
    break;
  case 'progress':
    job.progress = event.progress;
    break;
  case 'log':
    job.log = event.log;
    return;
  case 'validating':
    job.status = 'validating';
    job.progress = 1;
    break;
  case 'complete':
    job.status = 'completed';
    job.progress = 1;
    job.outputPath = event.outputPath;
    job.outputUrl = event.outputUrl;
    break;
  case 'cancelled':
    job.status = 'cancelled';
    job.errorMessage = event.message;
    break;
  case 'error':
    job.status = 'error';
    job.errorMessage = event.message;
    break;
  }
  renderJobs();
}

function showToast(message) {
  clearTimeout(state.toastTimer);
  elements.toast.textContent = message;
  elements.toast.classList.remove('is-hidden');
  state.toastTimer = setTimeout(() => elements.toast.classList.add('is-hidden'), 5000);
}

function bindSettings() {
  document.querySelectorAll('input[name="layout"]').forEach((input) => {
    input.addEventListener('change', () => {
      if (!input.checked) return;
      state.settings.layout = input.value;
      saveSettings();
    });
  });
  document.querySelectorAll('input[name="output-alpha"]').forEach((input) => {
    input.addEventListener('change', () => {
      if (!input.checked) return;
      state.settings.outputAlphaMode = input.value;
      saveSettings();
    });
  });
  document.querySelectorAll('input[name="quality"]').forEach((input) => {
    input.addEventListener('change', () => {
      if (!input.checked) return;
      state.settings.quality = input.value;
      saveSettings();
    });
  });
  elements.noAlphaPolicy.addEventListener('change', () => {
    state.settings.noAlphaPolicy = elements.noAlphaPolicy.value;
    saveSettings();
    updateNoAlphaDescription();
  });
  elements.preserveAudio.addEventListener('change', () => {
    state.settings.preserveAudio = elements.preserveAudio.checked;
    saveSettings();
  });
  elements.sourceAlphaMode.addEventListener('change', () => {
    const job = state.jobs.find((item) => item.id === state.selectedId);
    if (job) job.sourceAlphaMode = elements.sourceAlphaMode.value;
  });
}

function bindQueueActions() {
  elements.queueList.addEventListener('click', async (event) => {
    const row = event.target.closest('.queue-item');
    if (!row) return;
    const job = state.jobs.find((item) => item.id === row.dataset.id);
    if (!job) return;
    state.selectedId = job.id;

    const button = event.target.closest('[data-action]');
    if (button) {
      event.stopPropagation();
      const action = button.dataset.action;
      if (action === 'remove') {
        state.jobs = state.jobs.filter((item) => item.id !== job.id);
        if (state.selectedId === job.id) state.selectedId = state.jobs[0]?.id || null;
      } else if (action === 'reveal' && job.outputPath) {
        await api.reveal(job.outputPath);
      } else if (action === 'preview') {
        openPreview(job);
      } else if (action === 'retry') {
        job.status = job.metadata ? 'ready' : 'probing';
        job.errorMessage = null;
        job.progress = 0;
        if (!job.metadata) await probeJob(job);
      }
    }
    renderJobs();
  });
}

function bindDropZone() {
  const cancelEvent = (event) => {
    event.preventDefault();
    event.stopPropagation();
  };
  for (const name of ['dragenter', 'dragover']) {
    window.addEventListener(name, (event) => {
      cancelEvent(event);
      elements.dropZone.classList.add('is-dragging');
    });
  }
  for (const name of ['dragleave', 'drop']) {
    window.addEventListener(name, (event) => {
      cancelEvent(event);
      elements.dropZone.classList.remove('is-dragging');
    });
  }
  window.addEventListener('drop', async (event) => {
    const paths = [...event.dataTransfer.files]
      .map((file) => api.droppedFilePath(file))
      .filter(Boolean);
    await addFilePaths(paths);
  });
}

let previewRenderer = null;

function createPreviewRenderer() {
  const canvas = elements.previewCanvas;
  const video = elements.previewVideo;
  const stage = canvas.parentElement;
  const gl = canvas.getContext('webgl', {
    alpha: false,
    antialias: true,
    premultipliedAlpha: false,
    powerPreference: 'high-performance'
  });
  if (!gl) return null;

  const vertexSource = `
    attribute vec2 position;
    attribute vec2 texCoord;
    varying vec2 uv;
    void main() { gl_Position = vec4(position, 0.0, 1.0); uv = texCoord; }
  `;
  const fragmentSource = `
    precision mediump float;
    uniform sampler2D videoTexture;
    uniform bool colorLeft;
    uniform bool premultiplied;
    uniform int backgroundMode;
    varying vec2 uv;
    vec3 getBackground() {
      if (backgroundMode == 1) return vec3(1.0);
      if (backgroundMode == 2) return vec3(0.0);
      vec2 tile = floor(gl_FragCoord.xy / 18.0);
      return mix(vec3(0.70), vec3(0.87), mod(tile.x + tile.y, 2.0));
    }
    void main() {
      vec2 leftUV = vec2(uv.x * 0.5, uv.y);
      vec2 rightUV = vec2(uv.x * 0.5 + 0.5, uv.y);
      vec2 rgbUV = colorLeft ? leftUV : rightUV;
      vec2 alphaUV = colorLeft ? rightUV : leftUV;
      vec3 rgb = texture2D(videoTexture, rgbUV).rgb;
      float alpha = texture2D(videoTexture, alphaUV).r;
      vec3 bg = getBackground();
      vec3 result = premultiplied ? rgb + bg * (1.0 - alpha) : rgb * alpha + bg * (1.0 - alpha);
      gl_FragColor = vec4(result, 1.0);
    }
  `;
  const compile = (type, source) => {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    return shader;
  };
  const program = gl.createProgram();
  gl.attachShader(program, compile(gl.VERTEX_SHADER, vertexSource));
  gl.attachShader(program, compile(gl.FRAGMENT_SHADER, fragmentSource));
  gl.linkProgram(program);
  gl.useProgram(program);

  const vertices = new Float32Array([
    -1, -1, 0, 0, 1, -1, 1, 0, -1, 1, 0, 1,
    -1, 1, 0, 1, 1, -1, 1, 0, 1, 1, 1, 1
  ]);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
  const stride = 4 * Float32Array.BYTES_PER_ELEMENT;
  const position = gl.getAttribLocation(program, 'position');
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, stride, 0);
  const texCoord = gl.getAttribLocation(program, 'texCoord');
  gl.enableVertexAttribArray(texCoord);
  gl.vertexAttribPointer(texCoord, 2, gl.FLOAT, false, stride, 2 * Float32Array.BYTES_PER_ELEMENT);

  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);

  const colorLeft = gl.getUniformLocation(program, 'colorLeft');
  const premultiplied = gl.getUniformLocation(program, 'premultiplied');
  const backgroundMode = gl.getUniformLocation(program, 'backgroundMode');
  let running = true;

  const fitCanvas = () => {
    const stageStyle = getComputedStyle(stage);
    const availableWidth = stage.clientWidth - parseFloat(stageStyle.paddingLeft) - parseFloat(stageStyle.paddingRight);
    const availableHeight = stage.clientHeight - parseFloat(stageStyle.paddingTop) - parseFloat(stageStyle.paddingBottom);
    const aspectRatio = canvas.width / canvas.height;
    const displayWidth = Math.min(availableWidth, availableHeight * aspectRatio);
    const displayHeight = displayWidth / aspectRatio;
    canvas.style.width = `${Math.max(1, Math.floor(displayWidth))}px`;
    canvas.style.height = `${Math.max(1, Math.floor(displayHeight))}px`;
  };
  new ResizeObserver(fitCanvas).observe(stage);

  video.addEventListener('loadedmetadata', () => {
    canvas.width = Math.max(2, Math.floor(video.videoWidth / 2));
    canvas.height = Math.max(2, video.videoHeight);
    gl.viewport(0, 0, canvas.width, canvas.height);
    fitCanvas();
    video.play().catch(() => {});
  });
  canvas.addEventListener('click', () => {
    if (video.paused) video.play().catch(() => {});
    else video.pause();
  });

  const render = () => {
    if (running && video.readyState >= 2) {
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, video);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }
    requestAnimationFrame(render);
  };
  render();

  return {
    configure(options) {
      gl.uniform1i(colorLeft, options.layout === 'color-left' ? 1 : 0);
      gl.uniform1i(premultiplied, options.outputAlphaMode === 'premultiplied' ? 1 : 0);
    },
    setBackground(value) {
      gl.uniform1i(backgroundMode, { checker: 0, white: 1, black: 2 }[value] || 0);
    },
    play(url) {
      running = true;
      if (video.src !== url) {
        video.src = url;
        video.load();
      } else {
        video.play().catch(() => {});
      }
    },
    stop() {
      running = false;
      video.pause();
    },
    fit: fitCanvas
  };
}

function openPreview(job) {
  if (!job.outputUrl) return;
  previewRenderer ||= createPreviewRenderer();
  if (!previewRenderer) {
    showToast(t('当前环境无法创建 WebGL 预览。', 'WebGL preview is unavailable.'));
    return;
  }
  const options = job.outputOptions || currentOptions();
  previewRenderer.configure(options);
  previewRenderer.setBackground(document.querySelector('input[name="preview-bg"]:checked')?.value || 'checker');
  previewRenderer.play(job.outputUrl);
  elements.previewFileName.textContent = job.outputPath ? fileNameFromPath(job.outputPath) : job.fileName;
  elements.previewLayout.textContent = options.layout === 'color-left' ? t('RGB 左 / Alpha 右', 'RGB left / Alpha right') : t('Alpha 左 / RGB 右', 'Alpha left / RGB right');
  elements.previewAlpha.textContent = options.outputAlphaMode === 'premultiplied' ? 'Premultiplied Alpha' : 'Straight Alpha';
  elements.previewModal.classList.remove('is-hidden');
  requestAnimationFrame(() => previewRenderer.fit());
}

function closePreview() {
  previewRenderer?.stop();
  elements.previewModal.classList.add('is-hidden');
}

function bindEvents() {
  elements.addFiles.addEventListener('click', chooseFiles);
  elements.browse.addEventListener('click', chooseFiles);
  elements.emptyState.addEventListener('dblclick', event => {
    if (!event.target.closest('button')) chooseFiles();
  });
  elements.start.addEventListener('click', startConversion);
  elements.cancel.addEventListener('click', () => api.cancelConversion());
  elements.clearFinished.addEventListener('click', () => {
    state.jobs = state.jobs.filter((job) => !['completed', 'error', 'cancelled'].includes(job.status));
    if (!state.jobs.some((job) => job.id === state.selectedId)) state.selectedId = state.jobs[0]?.id || null;
    renderJobs();
  });
  elements.chooseOutput.addEventListener('click', async () => {
    const directory = await api.chooseOutputDirectory();
    if (!directory) return;
    state.settings.outputDirectory = directory;
    saveSettings();
    applySettingsToUI();
  });
  elements.resetOutput.addEventListener('click', () => {
    state.settings.outputDirectory = null;
    saveSettings();
    applySettingsToUI();
  });
  elements.closePreview.addEventListener('click', closePreview);
  elements.previewModal.addEventListener('click', (event) => {
    if (event.target === elements.previewModal) closePreview();
  });
  document.querySelectorAll('input[name="preview-bg"]').forEach((input) => {
    input.addEventListener('change', () => {
      if (input.checked) previewRenderer?.setBackground(input.value);
    });
  });
  window.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !elements.previewModal.classList.contains('is-hidden')) closePreview();
  });
  api.onConversionEvent(handleConversionEvent);
  api.onOpenFiles(addFilePaths);
}

applyPreferences();
bindPreferences();
applySettingsToUI();
bindSettings();
bindQueueActions();
bindDropZone();
bindEvents();
renderJobs();
createIcons();
