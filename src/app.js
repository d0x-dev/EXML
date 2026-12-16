import {
  analyzeXml,
  androidVectorToSvg,
  astToJson,
  computeLineDiff,
  escapeHtml,
  evaluateBrowserXPath,
  formatBytes,
  formatXml,
  highlightXmlToHtml,
  minifyXml,
  queryAstNodes,
  toggleXmlLineComment,
} from './xml-engine.js';
import { XML_SAMPLES } from './samples.js';
import { initLumasMotion } from './motion.js';
import {
  closeFileTab,
  createEntry,
  createInitialWorkspace,
  deleteEntry,
  duplicateEntry,
  getChildren,
  getEntry,
  getEntryPath,
  openFileTab,
  renameEntry,
  toggleFolder,
} from './workspace-fs.js';

const PILLARS_DATA = [
  {
    index: '01',
    metric: '< 2ms Parse',
    title: 'macOS Syntax & Zero-Lag Gutter',
    tags: ['Live Highlighting', 'Auto-Tag', '⌘/ Comment'],
  },
  {
    index: '02',
    metric: 'Vector + SVG',
    title: 'Android VectorDrawable & SVG Live',
    tags: ['dp Dimensions', '#AARRGGBB', 'Copy SVG'],
  },
  {
    index: '03',
    metric: 'XPath 1.0',
    title: 'Structured Tree & XPath Evaluator',
    tags: ['Node Inspector', 'Namespace Aware', 'Line Jump'],
  },
  {
    index: '04',
    metric: '100% Local',
    title: 'Snapshots, Line Diff & Multi-Export',
    tags: ['Baseline Diff', 'JSON Export', 'SVG Export'],
  },
];

const STORAGE_KEY_THEME = 'exml.theme';
const STORAGE_KEY_CONTENT = 'exml.content';
const STORAGE_KEY_FILENAME = 'exml.filename';
const STORAGE_KEY_SNAPSHOTS = 'exml.snapshots';
const STORAGE_KEY_VFS = 'exml.vfs.v1';

const state = {
  view: 'home', // 'home' | 'editor'
  homeSampleId: 'android',
  homeStageMode: 'rendered', // 'rendered' | 'tree' | 'json'
  vfs: null,
  sidebarOpen: true,
  inlineEdit: null, // { mode: 'create', parentId, type } | { mode: 'rename', id }
  contextTargetId: null,
  filename: 'workspace.xml',
  activeSampleId: 'workspace',
  isDirty: false,
  indentSize: 2,
  wordWrap: false,
  autoTag: true,
  fontSize: 13,
  previewMode: 'tree', // 'tree' | 'rendered' | 'formatted' | 'json' | 'diff'
  svgBg: 'checker', // 'checker' | 'dark' | 'light'
  svgZoom: 'fit', // 'fit' | '100' | '150' | '200'
  collapsedIds: new Set(),
  selectedNodeId: null,
  searchQuery: '',
  searchMatches: new Set(),
  xpathResult: null,
  analysis: null,
  baselineText: '',
  baselineLabel: 'Initial',
  snapshots: [],
  inspectorHidden: false,
};

const els = {
  // Views & Home
  homeView: document.getElementById('homeView'),
  editorView: document.getElementById('editorView'),
  scrollProgressLine: document.getElementById('scrollProgressLine'),
  lumasNavPill: document.getElementById('lumasNavPill'),
  homeNavLinks: Array.from(document.querySelectorAll('.lumas-nav-link')),
  homeThemeToggle: document.getElementById('homeThemeToggle'),
  homeMobileMenuBtn: document.getElementById('homeMobileMenuBtn'),
  homeMobileDrawer: document.getElementById('homeMobileDrawer'),
  mobileDrawerGetStarted: document.getElementById('mobileDrawerGetStarted'),
  mobileDrawerGoEditor: document.getElementById('mobileDrawerGoEditor'),
  navGoToEditor: document.getElementById('navGoToEditor'),
  heroGetStarted: document.getElementById('heroGetStarted'),
  heroGoEditor: document.getElementById('heroGoEditor'),
  heroImportFile: document.getElementById('heroImportFile'),
  heroDeck: document.getElementById('heroDeck'),
  showcaseOpenEditor: document.getElementById('showcaseOpenEditor'),
  homeStageTabs: document.getElementById('homeStageTabs'),
  homeStageMobilePresets: document.getElementById('homeStageMobilePresets'),
  homeStageModeTabs: document.getElementById('homeStageModeTabs'),
  homeStageFilename: document.getElementById('homeStageFilename'),
  homeStageStatus: document.getElementById('homeStageStatus'),
  homeStageStatusText: document.getElementById('homeStageStatusText'),
  homeStageInput: document.getElementById('homeStageInput'),
  homeStageCode: document.getElementById('homeStageCode'),
  homeStagePreview: document.getElementById('homeStagePreview'),
  homeStageEditThis: document.getElementById('homeStageEditThis'),
  homeStageFormat: document.getElementById('homeStageFormat'),
  homeStageImport: document.getElementById('homeStageImport'),
  homeFaqList: document.getElementById('homeFaqList'),
  footerGetStarted: document.getElementById('footerGetStarted'),
  footerGoEditor: document.getElementById('footerGoEditor'),
  footerOpenEditorLink: document.getElementById('footerOpenEditorLink'),

  // Quick-Start Modal
  getStartedModal: document.getElementById('getStartedModal'),
  btnCloseModal: document.getElementById('btnCloseModal'),
  qsBlank: document.getElementById('qsBlank'),
  qsPaste: document.getElementById('qsPaste'),
  qsImport: document.getElementById('qsImport'),
  modalPresetsGrid: document.getElementById('modalPresetsGrid'),

  // Editor Chrome & VS Code Explorer
  macosWindow: document.getElementById('macosWindow'),
  btnBackHome: document.getElementById('btnBackHome'),
  btnToggleSidebar: document.getElementById('btnToggleSidebar'),
  editorSidebar: document.getElementById('editorSidebar'),
  sidebarBackdrop: document.getElementById('sidebarBackdrop'),
  mobilePaneBar: document.getElementById('mobilePaneBar'),
  btnNewFile: document.getElementById('btnNewFile'),
  btnNewFolder: document.getElementById('btnNewFolder'),
  btnCollapseFolders: document.getElementById('btnCollapseFolders'),
  fileExplorerTree: document.getElementById('fileExplorerTree'),
  editorTabsBar: document.getElementById('editorTabsBar'),
  explorerContextMenu: document.getElementById('explorerContextMenu'),
  btnOpenTemplates: document.getElementById('btnOpenTemplates'),
  samplePills: document.getElementById('samplePills'),
  fileNameLabel: document.getElementById('fileNameLabel'),
  dirtyDot: document.getElementById('dirtyDot'),
  statusPill: document.getElementById('statusPill'),
  statusText: document.getElementById('statusText'),
  btnThemeToggle: document.getElementById('btnThemeToggle'),
  themeIconSun: document.getElementById('themeIconSun'),
  themeIconMoon: document.getElementById('themeIconMoon'),

  btnClearDoc: document.getElementById('btnClearDoc'),
  btnCompactMode: document.getElementById('btnCompactMode'),
  btnFullscreen: document.getElementById('btnFullscreen'),

  fileInput: document.getElementById('fileInput'),
  compareFileInput: document.getElementById('compareFileInput'),
  btnImport: document.getElementById('btnImport'),
  btnPaste: document.getElementById('btnPaste'),
  btnFormat: document.getElementById('btnFormat'),
  btnMinify: document.getElementById('btnMinify'),
  btnIndentToggle: document.getElementById('btnIndentToggle'),
  btnWrapToggle: document.getElementById('btnWrapToggle'),
  btnAutoTagToggle: document.getElementById('btnAutoTagToggle'),
  btnFontDec: document.getElementById('btnFontDec'),
  btnFontInc: document.getElementById('btnFontInc'),
  btnSaveSnapshot: document.getElementById('btnSaveSnapshot'),
  btnCopySource: document.getElementById('btnCopySource'),
  btnDownload: document.getElementById('btnDownload'),

  segButtons: Array.from(document.querySelectorAll('.seg-btn')),
  searchInput: document.getElementById('searchInput'),
  searchCount: document.getElementById('searchCount'),

  workbench: document.getElementById('workbench'),
  editorPane: document.getElementById('editorPane'),
  splitResizer: document.getElementById('splitResizer'),
  previewPane: document.getElementById('previewPane'),

  editorCursorMeta: document.getElementById('editorCursorMeta'),
  editorGutter: document.getElementById('editorGutter'),
  codeStage: document.getElementById('codeStage'),
  activeLineBar: document.getElementById('activeLineBar'),
  codeHighlight: document.getElementById('codeHighlight'),
  codeHighlightInner: document.getElementById('codeHighlightInner'),
  xmlInput: document.getElementById('xmlInput'),

  previewPaneTitle: document.getElementById('previewPaneTitle'),
  previewKindBadge: document.getElementById('previewKindBadge'),
  btnExpandAll: document.getElementById('btnExpandAll'),
  btnCollapseAll: document.getElementById('btnCollapseAll'),
  btnCopyPreview: document.getElementById('btnCopyPreview'),
  btnSetBaseline: document.getElementById('btnSetBaseline'),
  btnCompareFile: document.getElementById('btnCompareFile'),

  xpathBanner: document.getElementById('xpathBanner'),
  xpathResultText: document.getElementById('xpathResultText'),
  errorBanner: document.getElementById('errorBanner'),
  errorLocationBadge: document.getElementById('errorLocationBadge'),
  errorMessageText: document.getElementById('errorMessageText'),
  btnJumpError: document.getElementById('btnJumpError'),

  previewViewport: document.getElementById('previewViewport'),
  nodeInspector: document.getElementById('nodeInspector'),
  inspectorPath: document.getElementById('inspectorPath'),
  inspectorBody: document.getElementById('inspectorBody'),
  btnCopyXpath: document.getElementById('btnCopyXpath'),
  btnInspectorJump: document.getElementById('btnInspectorJump'),

  statElements: document.getElementById('statElements'),
  statAttrs: document.getElementById('statAttrs'),
  statDepth: document.getElementById('statDepth'),
  statSize: document.getElementById('statSize'),
  statNamespaces: document.getElementById('statNamespaces'),
  statSnapshots: document.getElementById('statSnapshots'),

  dropOverlay: document.getElementById('dropOverlay'),
  toast: document.getElementById('toast'),
};

let toastTimer = null;
let dragDepth = 0;

function showToast(message) {
  els.toast.textContent = message;
  els.toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    els.toast.hidden = true;
  }, 2200);
}

/* --------------------------------------------------------------------------
   View Routing (Home <-> Editor) & Theme
   -------------------------------------------------------------------------- */
function setView(viewName, updateHash = true) {
  state.view = viewName;
  const isEditor = viewName === 'editor';

  document.body.setAttribute('data-view', viewName);
  els.homeView.hidden = isEditor;
  els.editorView.hidden = !isEditor;

  if (updateHash) {
    const targetHash = isEditor ? '#editor' : '#top';
    if (window.location.hash !== targetHash) {
      history.pushState(null, '', targetHash);
    }
  }

  if (isEditor) {
    if (els.homeMobileDrawer) els.homeMobileDrawer.hidden = true;
    if (els.homeMobileMenuBtn) els.homeMobileMenuBtn.setAttribute('aria-expanded', 'false');
    // Clear home stage SVG DOM so <defs> gradient IDs never collide with #editorView
    els.homeStagePreview.innerHTML = '';
    syncEditorScroll();
    updateCursorMeta();
  } else {
    renderHomeStageFromSource();
    window.scrollTo({ top: 0, behavior: 'auto' });
  }
}

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  const isDark = theme === 'dark';
  els.themeIconSun.hidden = !isDark;
  els.themeIconMoon.hidden = isDark;
  try {
    localStorage.setItem(STORAGE_KEY_THEME, theme);
  } catch {}
}

function toggleTheme() {
  const curr = document.documentElement.getAttribute('data-theme') || 'dark';
  const next = curr === 'dark' ? 'light' : 'dark';
  applyTheme(next);
  showToast(`Switched to ${next} mode`);
}

/* --------------------------------------------------------------------------
   Home Page Interactive Stage, Modal, Scroll Morph, & FAQ
   -------------------------------------------------------------------------- */
function renderHomeStage(sampleId) {
  state.homeSampleId = sampleId;
  const sample = XML_SAMPLES.find((s) => s.id === sampleId) || XML_SAMPLES[0];

  for (const container of [els.homeStageTabs, els.homeStageMobilePresets]) {
    if (!container) continue;
    for (const btn of container.querySelectorAll('.stage-rail-btn')) {
      btn.classList.toggle('is-active', btn.dataset.homeSample === sample.id);
    }
  }
  els.homeStageFilename.textContent = sample.filename;
  els.homeStageInput.value = sample.content;

  if (['android', 'svg', 'plist', 'rss'].includes(sample.id)) {
    setHomeStageMode('rendered');
  } else {
    setHomeStageMode('tree');
  }
}

function setHomeStageMode(mode) {
  state.homeStageMode = mode;
  for (const tab of els.homeStageModeTabs.querySelectorAll('.stage-tab')) {
    const active = tab.dataset.homeMode === mode;
    tab.classList.toggle('is-active', active);
    tab.setAttribute('aria-selected', String(active));
  }
  renderHomeStageFromSource();
}

function renderHomeStageFromSource() {
  const source = els.homeStageInput.value;
  els.homeStageCode.innerHTML = highlightXmlToHtml(source);
  els.homeStageCode.parentElement.scrollTop = els.homeStageInput.scrollTop;
  els.homeStageCode.parentElement.scrollLeft = els.homeStageInput.scrollLeft;

  const analysis = analyzeXml(source);
  els.homeStageStatus.classList.remove('is-valid', 'is-error', 'is-empty');
  if (analysis.status === 'valid') {
    els.homeStageStatus.classList.add('is-valid');
    els.homeStageStatusText.textContent = `Valid XML · ${analysis.stats.elements} nodes`;
  } else if (analysis.status === 'error') {
    els.homeStageStatus.classList.add('is-error');
    els.homeStageStatusText.textContent = `Line ${analysis.error.line}, Col ${analysis.error.col}`;
  } else {
    els.homeStageStatus.classList.add('is-empty');
    els.homeStageStatusText.textContent = 'Empty';
  }

  const vp = els.homeStagePreview;
  vp.innerHTML = '';

  if (analysis.status !== 'valid') {
    vp.innerHTML = `<div class="empty-state"><h3>${analysis.status === 'error' ? `XML Syntax Error on Line ${analysis.error.line}` : 'Empty XML'}</h3><p>${escapeHtml(analysis.error?.message || 'Paste XML on the left to preview live.')}</p></div>`;
    return;
  }

  if (state.homeStageMode === 'json') {
    const jsonText = JSON.stringify(astToJson(analysis.ast), null, state.indentSize);
    vp.innerHTML = `<pre class="code-output">${highlightJsonToHtml(jsonText)}</pre>`;
    return;
  }

  if (state.homeStageMode === 'tree') {
    const rootWrap = document.createElement('div');
    rootWrap.className = 'tree-root';
    for (const child of analysis.ast.children || []) {
      rootWrap.appendChild(buildTreeNodeEl(child));
    }
    vp.appendChild(rootWrap);
    return;
  }

  if (analysis.previewKind === 'svg') {
    const svgDoc = new DOMParser().parseFromString(source, 'image/svg+xml');
    renderVectorStage(vp, {
      svgEl: svgDoc.documentElement,
      metaText: 'Live SVG Preview',
    });
  } else if (analysis.previewKind === 'android-vector') {
    const spec = androidVectorToSvg(analysis.ast);
    const svgDoc = new DOMParser().parseFromString(spec.svgString, 'image/svg+xml');
    renderVectorStage(vp, {
      svgEl: svgDoc.documentElement,
      metaText: `${spec.widthLabel} × ${spec.heightLabel} · ${spec.pathCount} ${spec.pathCount === 1 ? 'path' : 'paths'}`,
      copySvgText: spec.svgString,
    });
  } else if (analysis.previewKind === 'feed') {
    renderFeedPreview(vp, analysis.ast);
  } else if (analysis.previewKind === 'plist') {
    renderPlistPreview(vp, analysis.ast);
  } else {
    renderGenericDocumentPreview(vp, analysis.ast);
  }
}

function openGetStartedModal() {
  els.getStartedModal.hidden = false;
}

function closeGetStartedModal() {
  els.getStartedModal.hidden = true;
}

function initQuickStartModal() {
  els.modalPresetsGrid.innerHTML = '';
  for (const sample of XML_SAMPLES) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'modal-preset-btn';
    btn.innerHTML = `<strong>${escapeHtml(sample.label)}</strong><span>${escapeHtml(sample.filename)}</span>`;
    btn.addEventListener('click', () => {
      closeGetStartedModal();
      loadSample(sample.id);
      setView('editor');
    });
    els.modalPresetsGrid.appendChild(btn);
  }

  els.btnCloseModal.addEventListener('click', closeGetStartedModal);
  els.getStartedModal.addEventListener('click', (e) => {
    if (e.target === els.getStartedModal) closeGetStartedModal();
  });

  els.qsBlank.addEventListener('click', () => {
    closeGetStartedModal();
    const res = createEntry(state.vfs, {
      parentId: null,
      type: 'file',
      name: 'untitled.xml',
      content: `<?xml version="1.0" encoding="UTF-8"?>\n<root>\n  <item id="1">Hello EXML</item>\n</root>`,
      autoDeduplicate: true,
    });
    if (res.ok) {
      saveVfs();
      switchToFile(res.entry.id, true);
    }
    setView('editor');
    els.xmlInput.focus();
  });

  els.qsPaste.addEventListener('click', async () => {
    closeGetStartedModal();
    setView('editor');
    await pasteFromClipboard();
  });

  els.qsImport.addEventListener('click', () => {
    closeGetStartedModal();
    els.fileInput.click();
  });
}

function initHomeInteractions() {
  // Scroll progress line + floating pill navbar morph
  const onScroll = () => {
    if (state.view !== 'home') return;
    const scrollY = window.scrollY;
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    els.scrollProgressLine.style.width = `${Math.min(100, (scrollY / maxScroll) * 100)}%`;
    els.lumasNavPill.classList.toggle('is-scrolled', scrollY > 36);
  };
  window.addEventListener('scroll', onScroll, { passive: true });

  // Scroll-spy for home navbar links
  const sectionIds = ['top', 'workbench-preview', 'pillars', 'features', 'faq'];
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          for (const link of els.homeNavLinks) {
            link.classList.toggle('is-active', link.dataset.nav === entry.target.id);
          }
        }
      }
    },
    { rootMargin: '-35% 0px -55% 0px', threshold: 0 }
  );
  for (const id of sectionIds) {
    const node = document.getElementById(id);
    if (node) observer.observe(node);
  }

  els.homeThemeToggle.addEventListener('click', toggleTheme);

  // Mobile header menu drawer
  const setMobileDrawer = (open) => {
    if (!els.homeMobileDrawer || !els.homeMobileMenuBtn) return;
    els.homeMobileDrawer.hidden = !open;
    els.homeMobileMenuBtn.setAttribute('aria-expanded', String(open));
  };

  if (els.homeMobileMenuBtn && els.homeMobileDrawer) {
    els.homeMobileMenuBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      setMobileDrawer(els.homeMobileDrawer.hidden);
    });
    for (const link of els.homeMobileDrawer.querySelectorAll('.mobile-drawer-link')) {
      link.addEventListener('click', () => setMobileDrawer(false));
    }
    document.addEventListener('click', (e) => {
      if (
        !els.homeMobileDrawer.hidden &&
        !els.homeMobileDrawer.contains(e.target) &&
        !els.homeMobileMenuBtn.contains(e.target)
      ) {
        setMobileDrawer(false);
      }
    });
  }

  if (els.mobileDrawerGetStarted) {
    els.mobileDrawerGetStarted.addEventListener('click', () => {
      setMobileDrawer(false);
      openGetStartedModal();
    });
  }
  if (els.mobileDrawerGoEditor) {
    els.mobileDrawerGoEditor.addEventListener('click', () => {
      setMobileDrawer(false);
      setView('editor');
    });
  }

  // Navigation CTAs
  const goEditor = () => setView('editor');
  els.navGoToEditor.addEventListener('click', goEditor);
  els.heroGoEditor.addEventListener('click', goEditor);
  els.showcaseOpenEditor.addEventListener('click', goEditor);
  els.footerGoEditor.addEventListener('click', goEditor);
  els.footerOpenEditorLink.addEventListener('click', goEditor);

  els.heroGetStarted.addEventListener('click', openGetStartedModal);
  els.footerGetStarted.addEventListener('click', openGetStartedModal);
  els.heroImportFile.addEventListener('click', () => els.fileInput.click());

  // Deck cards & Bento feature links
  for (const card of els.heroDeck.querySelectorAll('[data-deck-open]')) {
    card.addEventListener('click', () => {
      loadSample(card.dataset.deckOpen);
      setView('editor');
    });
  }

  for (const btn of document.querySelectorAll('[data-open-editor]')) {
    btn.addEventListener('click', () => {
      loadSample(btn.dataset.openEditor);
      setView('editor');
    });
  }

  for (const btn of document.querySelectorAll('[data-open-diff]')) {
    btn.addEventListener('click', () => {
      setView('editor');
      setPreviewMode('diff');
    });
  }

  // Home stage rail presets, mode tabs, live editing, & transfer to full editor
  for (const container of [els.homeStageTabs, els.homeStageMobilePresets]) {
    if (!container) continue;
    for (const btn of container.querySelectorAll('.stage-rail-btn')) {
      btn.addEventListener('click', () => renderHomeStage(btn.dataset.homeSample));
    }
  }

  for (const tab of els.homeStageModeTabs.querySelectorAll('.stage-tab')) {
    tab.addEventListener('click', () => setHomeStageMode(tab.dataset.homeMode));
  }

  els.homeStageInput.addEventListener('input', () => {
    renderHomeStageFromSource();
  });

  els.homeStageInput.addEventListener('scroll', () => {
    els.homeStageCode.parentElement.scrollTop = els.homeStageInput.scrollTop;
    els.homeStageCode.parentElement.scrollLeft = els.homeStageInput.scrollLeft;
  });

  els.homeStageFormat.addEventListener('click', () => {
    const formatted = formatXml(els.homeStageInput.value, state.indentSize);
    if (formatted) {
      els.homeStageInput.value = formatted;
      renderHomeStageFromSource();
      showToast('Formatted XML');
    }
  });

  els.homeStageImport.addEventListener('click', () => els.fileInput.click());

  els.homeStageEditThis.addEventListener('click', () => {
    const sample = XML_SAMPLES.find((s) => s.id === state.homeSampleId);
    const content = els.homeStageInput.value;
    const existing = state.vfs.nodes.find((n) => n.type === 'file' && n.sampleId === state.homeSampleId);
    if (existing) {
      existing.content = content;
      existing.dirty = content !== sample?.content;
      openFileTab(state.vfs, existing.id);
      saveVfs();
      switchToFile(existing.id, false);
    } else {
      const res = createEntry(state.vfs, {
        parentId: null,
        type: 'file',
        name: els.homeStageFilename.textContent || sample?.filename || 'document.xml',
        content,
        autoDeduplicate: true,
      });
      if (res.ok) {
        saveVfs();
        switchToFile(res.entry.id, false);
      }
    }
    setView('editor');
    setPreviewMode(state.homeStageMode);
  });

  // FAQ accordion
  for (const item of els.homeFaqList.querySelectorAll('.faq-item')) {
    const trigger = item.querySelector('.faq-trigger');
    const answer = item.querySelector('.faq-answer');
    trigger.addEventListener('click', () => {
      const open = trigger.getAttribute('aria-expanded') === 'true';
      trigger.setAttribute('aria-expanded', String(!open));
      answer.setAttribute('data-open', String(!open));
    });
  }

  // Sticky Pillars click selection + Lumas scroll choreography
  const selectPillar = (idx) => {
    const p = PILLARS_DATA[idx] || PILLARS_DATA[0];
    const indexEl = document.getElementById('pillarIndexLabel');
    const metricEl = document.getElementById('pillarMetricBadge');
    const titleEl = document.getElementById('pillarActiveTitle');
    const tagsEl = document.getElementById('pillarActiveTags');

    if (indexEl) indexEl.textContent = `Pillar ${p.index} / 04`;
    if (metricEl) metricEl.textContent = p.metric;
    if (titleEl) titleEl.textContent = p.title;
    if (tagsEl) {
      tagsEl.innerHTML = p.tags.map((t) => `<span>${escapeHtml(t)}</span>`).join('');
    }

    document.querySelectorAll('.pillar-bar').forEach((bar, i) => {
      bar.classList.toggle('is-active', i === idx);
    });
    document.querySelectorAll('.pillar-card').forEach((card, i) => {
      card.classList.toggle('is-active', i === idx);
    });
  };

  document.querySelectorAll('.pillar-bar').forEach((bar) => {
    bar.addEventListener('click', () => selectPillar(Number(bar.dataset.pillarIdx || 0)));
  });
  document.querySelectorAll('.pillar-card').forEach((card) => {
    card.addEventListener('click', () => selectPillar(Number(card.dataset.pillarCard || 0)));
  });

  initLumasMotion({
    isHomeActive: () => state.view === 'home',
    onSelectPillar: selectPillar,
  });
}

/* --------------------------------------------------------------------------
   Editor Presets & Snapshots
   -------------------------------------------------------------------------- */
function initSamplePills() {
  els.samplePills.innerHTML = '';
  for (const sample of XML_SAMPLES) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'sample-pill';
    btn.textContent = sample.label;
    btn.dataset.sampleId = sample.id;
    btn.addEventListener('click', () => loadSample(sample.id));
    els.samplePills.appendChild(btn);
  }
}

function updateSamplePillActive() {
  for (const btn of els.samplePills.querySelectorAll('.sample-pill')) {
    btn.classList.toggle('is-active', btn.dataset.sampleId === state.activeSampleId);
  }
}

function loadVfs() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_VFS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.nodes) && parsed.nodes.length > 0) {
        state.vfs = parsed;
        return;
      }
    }
  } catch {}
  state.vfs = createInitialWorkspace(XML_SAMPLES);
}

function saveVfs() {
  try {
    localStorage.setItem(STORAGE_KEY_VFS, JSON.stringify(state.vfs));
  } catch {}
}

function toggleSidebar(force = null) {
  state.sidebarOpen = force === null ? !state.sidebarOpen : Boolean(force);
  els.editorSidebar.classList.toggle('is-collapsed', !state.sidebarOpen);
  els.btnToggleSidebar.setAttribute('aria-pressed', String(state.sidebarOpen));
  if (els.sidebarBackdrop) {
    els.sidebarBackdrop.hidden = !state.sidebarOpen;
  }
}

function setMobilePane(pane) {
  if (!els.workbench || !els.mobilePaneBar) return;
  els.workbench.dataset.mobilePane = pane;
  for (const btn of els.mobilePaneBar.querySelectorAll('.mobile-pane-btn')) {
    const active = btn.dataset.mobilePane === pane;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', String(active));
  }
  if (pane !== 'preview') {
    requestAnimationFrame(() => syncEditorScroll());
  }
}

function switchToFile(fileId, autoPickMode = true) {
  if (!state.vfs) return;
  const file = getEntry(state.vfs, fileId);
  if (!file || file.type !== 'file') {
    els.xmlInput.value = '';
    state.filename = 'untitled.xml';
    state.activeSampleId = null;
    state.isDirty = false;
    renderExplorerTree();
    renderTabsBar();
    syncAll(false);
    return;
  }

  openFileTab(state.vfs, fileId);
  saveVfs();

  state.filename = getEntryPath(state.vfs, fileId) || file.name;
  state.activeSampleId = file.sampleId || null;
  state.isDirty = Boolean(file.dirty);
  state.collapsedIds.clear();
  state.selectedNodeId = null;
  state.baselineText = file.content;
  state.baselineLabel = file.name;
  els.xmlInput.value = file.content;

  updateSamplePillActive();
  renderExplorerTree();
  renderTabsBar();
  syncAll(true);

  if (autoPickMode && (state.previewMode === 'tree' || state.previewMode === 'rendered')) {
    const kind = state.analysis?.previewKind;
    if (kind === 'svg' || kind === 'android-vector' || kind === 'feed' || kind === 'plist') {
      setPreviewMode('rendered');
    } else {
      setPreviewMode('tree');
    }
  }

  if (window.innerWidth <= 780 && state.sidebarOpen) {
    toggleSidebar(false);
  }
}

function getFileIconMeta(name) {
  const lower = (name || '').toLowerCase();
  if (lower.endsWith('.svg')) {
    return {
      cls: 'is-svg',
      svg: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><polygon points="12 2 2 7 12 12 22 7 12 2"></polygon><polyline points="2 17 12 22 22 17"></polyline></svg>`,
    };
  }
  if (lower.endsWith('.plist')) {
    return {
      cls: 'is-plist',
      svg: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"></path><path d="M8 13h8M8 17h5"></path></svg>`,
    };
  }
  return {
    cls: 'is-xml',
    svg: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><polyline points="16 18 22 12 16 6"></polyline><polyline points="8 6 2 12 8 18"></polyline></svg>`,
  };
}

function renderTabsBar() {
  if (!state.vfs) return;
  const bar = els.editorTabsBar;
  bar.innerHTML = '';

  for (const tabId of state.vfs.openTabIds) {
    const file = getEntry(state.vfs, tabId);
    if (!file || file.type !== 'file') continue;

    const tab = document.createElement('div');
    tab.className = `editor-tab${state.vfs.activeFileId === file.id ? ' is-active' : ''}`;
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-selected', String(state.vfs.activeFileId === file.id));
    tab.dataset.fileId = file.id;
    tab.title = getEntryPath(state.vfs, file.id);

    const iconMeta = getFileIconMeta(file.name);
    const iconSpan = document.createElement('span');
    iconSpan.className = `explorer-icon ${iconMeta.cls}`;
    iconSpan.innerHTML = iconMeta.svg;

    const label = document.createElement('span');
    label.textContent = file.name;

    tab.appendChild(iconSpan);
    tab.appendChild(label);

    if (file.dirty) {
      const dot = document.createElement('span');
      dot.className = 'explorer-dirty';
      tab.appendChild(dot);
    }

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'editor-tab-close';
    closeBtn.setAttribute('aria-label', `Close ${file.name}`);
    closeBtn.textContent = '×';
    closeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      closeFileTab(state.vfs, file.id);
      saveVfs();
      switchToFile(state.vfs.activeFileId, true);
    });
    tab.appendChild(closeBtn);

    tab.addEventListener('click', () => {
      if (state.vfs.activeFileId !== file.id) {
        switchToFile(file.id, true);
      }
    });

    tab.addEventListener('auxclick', (e) => {
      if (e.button === 1) {
        e.preventDefault();
        closeFileTab(state.vfs, file.id);
        saveVfs();
        switchToFile(state.vfs.activeFileId, true);
      }
    });

    tab.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      e.stopPropagation();
      openTabContextMenu(e.clientX, e.clientY, file.id);
    });

    bar.appendChild(tab);
  }
}

function renderExplorerTree() {
  if (!state.vfs) return;
  const container = els.fileExplorerTree;
  container.innerHTML = '';

  const renderLevel = (parentId, depth) => {
    // Inline Create row at top of target folder
    if (state.inlineEdit?.mode === 'create' && (state.inlineEdit.parentId || null) === (parentId || null)) {
      container.appendChild(buildInlineCreateRow(parentId, state.inlineEdit.type, depth));
    }

    const children = getChildren(state.vfs, parentId);
    for (const node of children) {
      const row = document.createElement('div');
      row.className = 'explorer-row';
      if (node.type === 'file' && state.vfs.activeFileId === node.id) row.classList.add('is-active');
      if (state.contextTargetId === node.id) row.classList.add('is-context-target');
      row.style.paddingLeft = `${10 + depth * 14}px`;
      row.dataset.entryId = node.id;
      row.dataset.entryType = node.type;
      row.setAttribute('role', 'treeitem');

      if (node.type === 'folder') {
        const chev = document.createElement('span');
        chev.className = `explorer-chevron${node.expanded ? '' : ' is-collapsed'}`;
        chev.innerHTML = `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>`;

        const icon = document.createElement('span');
        icon.className = 'explorer-icon is-folder';
        icon.innerHTML = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"></path></svg>`;

        row.appendChild(chev);
        row.appendChild(icon);
      } else {
        const spacer = document.createElement('span');
        spacer.className = 'explorer-chevron-spacer';
        const iconMeta = getFileIconMeta(node.name);
        const icon = document.createElement('span');
        icon.className = `explorer-icon ${iconMeta.cls}`;
        icon.innerHTML = iconMeta.svg;

        row.appendChild(spacer);
        row.appendChild(icon);
      }

      if (state.inlineEdit?.mode === 'rename' && state.inlineEdit.id === node.id) {
        const input = document.createElement('input');
        input.type = 'text';
        input.className = 'explorer-inline-input';
        input.value = node.name;

        let committed = false;
        const commit = () => {
          if (committed) return;
          committed = true;
          const nextName = input.value.trim();
          state.inlineEdit = null;
          if (nextName && nextName !== node.name) {
            const res = renameEntry(state.vfs, node.id, nextName);
            if (!res.ok) {
              showToast(res.error);
            } else {
              saveVfs();
              if (state.vfs.activeFileId === node.id) {
                state.filename = getEntryPath(state.vfs, node.id);
                els.fileNameLabel.textContent = state.filename;
              }
              showToast(`Renamed to ${nextName}`);
            }
          }
          renderExplorerTree();
          renderTabsBar();
        };

        input.addEventListener('keydown', (e) => {
          e.stopPropagation();
          if (e.key === 'Enter') commit();
          else if (e.key === 'Escape') {
            committed = true;
            state.inlineEdit = null;
            renderExplorerTree();
          }
        });
        input.addEventListener('blur', commit);
        input.addEventListener('click', (e) => e.stopPropagation());

        row.appendChild(input);
        container.appendChild(row);

        requestAnimationFrame(() => {
          input.focus();
          const dotIdx = node.name.lastIndexOf('.');
          input.setSelectionRange(0, dotIdx > 0 ? dotIdx : node.name.length);
        });
      } else {
        const label = document.createElement('span');
        label.className = 'explorer-label';
        label.textContent = node.name;
        row.appendChild(label);

        if (node.type === 'file' && node.dirty) {
          const dot = document.createElement('span');
          dot.className = 'explorer-dirty';
          row.appendChild(dot);
        }

        row.addEventListener('click', () => {
          if (node.type === 'folder') {
            toggleFolder(state.vfs, node.id);
            saveVfs();
            renderExplorerTree();
          } else {
            switchToFile(node.id, true);
          }
        });

        row.addEventListener('dblclick', (e) => {
          e.stopPropagation();
          startInlineRename(node.id);
        });

        row.addEventListener('contextmenu', (e) => {
          e.preventDefault();
          e.stopPropagation();
          openEntryContextMenu(e.clientX, e.clientY, node.id);
        });

        container.appendChild(row);
      }

      if (node.type === 'folder' && node.expanded) {
        renderLevel(node.id, depth + 1);
      }
    }
  };

  renderLevel(null, 0);
}

function buildInlineCreateRow(parentId, type, depth) {
  const row = document.createElement('div');
  row.className = 'explorer-row';
  row.style.paddingLeft = `${10 + depth * 14}px`;

  const spacer = document.createElement('span');
  spacer.className = 'explorer-chevron-spacer';
  const icon = document.createElement('span');
  icon.className = `explorer-icon ${type === 'folder' ? 'is-folder' : 'is-xml'}`;
  icon.innerHTML =
    type === 'folder'
      ? `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"></path></svg>`
      : `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><polyline points="16 18 22 12 16 6"></polyline><polyline points="8 6 2 12 8 18"></polyline></svg>`;

  const input = document.createElement('input');
  input.type = 'text';
  input.className = 'explorer-inline-input';
  input.placeholder = type === 'folder' ? 'folder-name' : 'new-file.xml';

  let committed = false;
  const commit = () => {
    if (committed) return;
    committed = true;
    const raw = input.value.trim();
    state.inlineEdit = null;
    if (raw) {
      const name = type === 'file' && !raw.includes('.') ? `${raw}.xml` : raw;
      const res = createEntry(state.vfs, { parentId, type, name });
      if (!res.ok) {
        showToast(res.error);
      } else {
        saveVfs();
        if (type === 'file') {
          switchToFile(res.entry.id, true);
          els.xmlInput.focus();
        }
        showToast(`Created ${res.entry.name}`);
      }
    }
    renderExplorerTree();
    renderTabsBar();
  };

  input.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Enter') commit();
    else if (e.key === 'Escape') {
      committed = true;
      state.inlineEdit = null;
      renderExplorerTree();
    }
  });
  input.addEventListener('blur', commit);

  row.appendChild(spacer);
  row.appendChild(icon);
  row.appendChild(input);

  requestAnimationFrame(() => input.focus());
  return row;
}

function getContextFolderId() {
  const active = getEntry(state.vfs, state.vfs?.activeFileId);
  return active?.parentId || null;
}

function startInlineCreate(parentId, type) {
  if (!state.sidebarOpen) toggleSidebar(true);
  if (parentId) toggleFolder(state.vfs, parentId, true);
  state.inlineEdit = { mode: 'create', parentId: parentId || null, type };
  renderExplorerTree();
}

function startInlineRename(id) {
  if (!state.sidebarOpen) toggleSidebar(true);
  state.inlineEdit = { mode: 'rename', id };
  renderExplorerTree();
}

function performDeleteEntry(id) {
  const entry = getEntry(state.vfs, id);
  if (!entry) return;
  const label = entry.name;
  const res = deleteEntry(state.vfs, id);
  if (res.ok) {
    saveVfs();
    switchToFile(state.vfs.activeFileId, true);
    showToast(`Deleted ${label}`);
  }
}

function openContextMenuAt(x, y, items, targetId = null) {
  state.contextTargetId = targetId;
  renderExplorerTree();

  const menu = els.explorerContextMenu;
  menu.innerHTML = '';

  for (const item of items) {
    if (item.sep) {
      const sep = document.createElement('div');
      sep.className = 'ctx-sep';
      menu.appendChild(sep);
      continue;
    }
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `ctx-item${item.danger ? ' is-danger' : ''}`;
    btn.setAttribute('role', 'menuitem');

    const lbl = document.createElement('span');
    lbl.textContent = item.label;
    btn.appendChild(lbl);

    if (item.shortcut) {
      const sc = document.createElement('span');
      sc.className = 'ctx-shortcut';
      sc.textContent = item.shortcut;
      btn.appendChild(sc);
    }

    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      closeContextMenu();
      item.action();
    });
    menu.appendChild(btn);
  }

  menu.hidden = false;
  const rect = menu.getBoundingClientRect();
  const clampedX = Math.min(x, window.innerWidth - rect.width - 8);
  const clampedY = Math.min(y, window.innerHeight - rect.height - 8);
  menu.style.left = `${Math.max(8, clampedX)}px`;
  menu.style.top = `${Math.max(8, clampedY)}px`;
}

function closeContextMenu() {
  if (els.explorerContextMenu.hidden) return;
  els.explorerContextMenu.hidden = true;
  if (state.contextTargetId) {
    state.contextTargetId = null;
    renderExplorerTree();
  }
}

function openEntryContextMenu(x, y, entryId) {
  const entry = getEntry(state.vfs, entryId);
  if (!entry) return;

  if (entry.type === 'folder') {
    openContextMenuAt(
      x,
      y,
      [
        { label: 'New File...', action: () => startInlineCreate(entry.id, 'file') },
        { label: 'New Folder...', action: () => startInlineCreate(entry.id, 'folder') },
        { sep: true },
        { label: 'Rename', shortcut: 'F2', action: () => startInlineRename(entry.id) },
        { label: 'Copy Path', action: () => copyText(getEntryPath(state.vfs, entry.id), 'Copied folder path') },
        { sep: true },
        { label: 'Delete Folder', shortcut: 'Del', danger: true, action: () => performDeleteEntry(entry.id) },
      ],
      entry.id
    );
  } else {
    openContextMenuAt(
      x,
      y,
      [
        { label: 'Open File', action: () => switchToFile(entry.id, true) },
        { label: 'Rename', shortcut: 'F2', action: () => startInlineRename(entry.id) },
        {
          label: 'Duplicate',
          action: () => {
            const res = duplicateEntry(state.vfs, entry.id);
            if (res.ok) {
              saveVfs();
              switchToFile(res.entry.id, true);
              showToast(`Duplicated as ${res.entry.name}`);
            }
          },
        },
        { sep: true },
        { label: 'Copy Path', action: () => copyText(getEntryPath(state.vfs, entry.id), 'Copied file path') },
        {
          label: 'Download File',
          action: () => downloadOutput(entry.content, entry.name, 'application/xml'),
        },
        { sep: true },
        { label: 'Delete File', shortcut: 'Del', danger: true, action: () => performDeleteEntry(entry.id) },
      ],
      entry.id
    );
  }
}

function openTabContextMenu(x, y, fileId) {
  const file = getEntry(state.vfs, fileId);
  if (!file) return;
  openContextMenuAt(x, y, [
    {
      label: 'Close Tab',
      action: () => {
        closeFileTab(state.vfs, fileId);
        saveVfs();
        switchToFile(state.vfs.activeFileId, true);
      },
    },
    {
      label: 'Close Other Tabs',
      action: () => {
        state.vfs.openTabIds = [fileId];
        state.vfs.activeFileId = fileId;
        saveVfs();
        switchToFile(fileId, false);
      },
    },
    { sep: true },
    { label: 'Rename', shortcut: 'F2', action: () => startInlineRename(fileId) },
    { label: 'Copy Path', action: () => copyText(getEntryPath(state.vfs, fileId), 'Copied file path') },
    { label: 'Delete File', danger: true, action: () => performDeleteEntry(fileId) },
  ]);
}

function loadSample(sampleId) {
  const sample = XML_SAMPLES.find((s) => s.id === sampleId);
  if (!sample) return;

  if (state.vfs) {
    let target = state.vfs.nodes.find((n) => n.type === 'file' && n.sampleId === sample.id);
    if (!target) {
      const res = createEntry(state.vfs, {
        parentId: null,
        type: 'file',
        name: sample.filename,
        content: sample.content,
        autoDeduplicate: true,
      });
      if (res.ok) {
        target = res.entry;
        target.sampleId = sample.id;
      }
    } else {
      target.content = sample.content;
      target.dirty = false;
    }
    if (target) {
      saveVfs();
      switchToFile(target.id, true);
      return;
    }
  }

  state.activeSampleId = sample.id;
  state.filename = sample.filename;
  state.isDirty = false;
  state.collapsedIds.clear();
  state.selectedNodeId = null;
  state.baselineText = sample.content;
  state.baselineLabel = sample.filename;
  els.xmlInput.value = sample.content;
  updateSamplePillActive();
  syncAll(true);

  if (sample.id === 'svg' || sample.id === 'android' || sample.id === 'rss' || sample.id === 'plist') {
    setPreviewMode('rendered');
  } else {
    setPreviewMode('tree');
  }
}

function loadSnapshotsFromStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_SNAPSHOTS);
    if (raw) state.snapshots = JSON.parse(raw);
  } catch {
    state.snapshots = [];
  }
}

function saveSnapshot() {
  const content = els.xmlInput.value;
  if (!content.trim()) {
    showToast('Cannot snapshot an empty document');
    return;
  }
  const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const snap = {
    id: `snap-${Date.now()}`,
    label: `${state.filename} (${time})`,
    filename: state.filename,
    content,
  };
  state.snapshots = [snap, ...state.snapshots].slice(0, 8);
  try {
    localStorage.setItem(STORAGE_KEY_SNAPSHOTS, JSON.stringify(state.snapshots));
  } catch {}
  updateStatusAndStats();
  if (state.previewMode === 'diff') renderPreview();
  showToast(`Saved snapshot · ${time}`);
}

/* --------------------------------------------------------------------------
   Editor Highlighting, Gutter, Scroll Sync, & Font Sizing
   -------------------------------------------------------------------------- */
function getEditorLineHeightPx() {
  return Math.round(state.fontSize * 1.68);
}

function applyEditorFontSize() {
  const lh = getEditorLineHeightPx();
  document.documentElement.style.setProperty('--editor-font-size', `${state.fontSize}px`);
  document.documentElement.style.setProperty('--editor-line-height', `${lh}px`);
  updateActiveLineIndicator(getCursorLineAndCol().line);
}

function updateEditorHighlightAndGutter() {
  const source = els.xmlInput.value;
  els.codeHighlightInner.innerHTML = highlightXmlToHtml(source);

  const lines = source.split('\n');
  const errorLine = state.analysis?.error?.line || null;
  const activeLine = getCursorLineAndCol().line;

  const frag = document.createDocumentFragment();
  for (let i = 1; i <= lines.length; i++) {
    const span = document.createElement('span');
    span.className = 'gutter-line';
    if (i === activeLine) span.classList.add('is-active');
    if (errorLine && i === errorLine) span.classList.add('is-error');
    span.textContent = String(i);
    frag.appendChild(span);
  }
  els.editorGutter.innerHTML = '';
  els.editorGutter.appendChild(frag);
  syncEditorScroll();
  updateActiveLineIndicator(activeLine);
}

function getCursorLineAndCol() {
  const pos = els.xmlInput.selectionStart || 0;
  const before = els.xmlInput.value.slice(0, pos);
  const parts = before.split('\n');
  return {
    line: parts.length,
    col: parts[parts.length - 1].length + 1,
  };
}

function updateCursorMeta() {
  const { line, col } = getCursorLineAndCol();
  els.editorCursorMeta.textContent = `Ln ${line}, Col ${col}`;
  updateActiveLineIndicator(line);

  const gutterLines = els.editorGutter.children;
  for (let i = 0; i < gutterLines.length; i++) {
    gutterLines[i].classList.toggle('is-active', i + 1 === line);
  }
}

function updateActiveLineIndicator(line) {
  const lineHeight = getEditorLineHeightPx();
  const topOffset = 14 + (line - 1) * lineHeight - els.xmlInput.scrollTop;
  els.activeLineBar.style.transform = `translateY(${topOffset}px)`;
}

function syncEditorScroll() {
  const top = els.xmlInput.scrollTop;
  const left = els.xmlInput.scrollLeft;
  els.codeHighlight.scrollTop = top;
  els.codeHighlight.scrollLeft = left;
  els.editorGutter.scrollTop = top;
  updateActiveLineIndicator(getCursorLineAndCol().line);
}

function jumpToLine(lineNum, colNum = 1) {
  const lines = els.xmlInput.value.split('\n');
  const clampedLine = Math.max(1, Math.min(lineNum, lines.length));
  let offset = 0;
  for (let i = 0; i < clampedLine - 1; i++) {
    offset += lines[i].length + 1;
  }
  const targetOffset = offset + Math.max(0, Math.min(colNum - 1, lines[clampedLine - 1].length));

  els.xmlInput.focus();
  els.xmlInput.setSelectionRange(targetOffset, targetOffset);

  const lineHeight = getEditorLineHeightPx();
  els.xmlInput.scrollTop = Math.max(0, (clampedLine - 4) * lineHeight);
  syncEditorScroll();
  updateCursorMeta();
}

/* --------------------------------------------------------------------------
   Live Validation & Real-Time Preview Pipeline
   -------------------------------------------------------------------------- */
function syncAll(persist = false) {
  const source = els.xmlInput.value;
  state.analysis = analyzeXml(source);

  els.fileNameLabel.textContent = state.filename;
  els.dirtyDot.hidden = !state.isDirty;

  updateStatusAndStats();
  updateEditorHighlightAndGutter();
  updateSearchMatches();
  renderPreview();

  if (persist) {
    try {
      localStorage.setItem(STORAGE_KEY_CONTENT, source);
      localStorage.setItem(STORAGE_KEY_FILENAME, state.filename);
    } catch {}
  }
}

function updateStatusAndStats() {
  const a = state.analysis;
  const s = a.stats;

  els.statElements.textContent = String(s.elements);
  els.statAttrs.textContent = String(s.attributes);
  els.statDepth.textContent = String(s.maxDepth);
  els.statSize.textContent = formatBytes(s.bytes);

  if (s.namespaces && s.namespaces.length > 0) {
    els.statNamespaces.hidden = false;
    els.statNamespaces.textContent = `· ${s.namespaces.length} xmlns`;
  } else {
    els.statNamespaces.hidden = true;
  }

  if (state.snapshots.length > 0) {
    els.statSnapshots.hidden = false;
    els.statSnapshots.textContent = `· ${state.snapshots.length} snapshots`;
  } else {
    els.statSnapshots.hidden = true;
  }

  const kindNames = {
    empty: 'Empty',
    error: 'Invalid',
    svg: 'SVG Vector',
    'android-vector': 'Android Vector',
    feed: 'RSS / Atom',
    plist: 'Apple Plist',
    xhtml: 'XHTML',
    document: 'XML Document',
  };
  els.previewKindBadge.textContent = kindNames[a.previewKind] || 'XML';

  els.statusPill.classList.remove('is-valid', 'is-error', 'is-empty');
  if (a.status === 'valid') {
    els.statusPill.classList.add('is-valid');
    els.statusText.textContent = `Valid XML · ${s.elements} nodes`;
    els.errorBanner.hidden = true;
  } else if (a.status === 'error') {
    els.statusPill.classList.add('is-error');
    els.statusText.textContent = `Line ${a.error.line}, Col ${a.error.col}`;
    els.errorBanner.hidden = false;
    els.errorLocationBadge.textContent = `Line ${a.error.line}, Col ${a.error.col}`;
    els.errorMessageText.textContent = a.error.message;
  } else {
    els.statusPill.classList.add('is-empty');
    els.statusText.textContent = 'Empty';
    els.errorBanner.hidden = true;
  }
}

function updateSearchMatches() {
  const q = state.searchQuery.trim();
  if (!q || !state.analysis?.ast) {
    state.searchMatches = new Set();
    state.xpathResult = null;
    els.searchCount.hidden = true;
    els.xpathBanner.hidden = true;
    return;
  }

  state.searchMatches = queryAstNodes(state.analysis.ast, q);

  // Full XPath 1.0 evaluation when query looks like an XPath expression
  const looksLikeXPath = q.startsWith('/') || q.includes('(') || q.includes('[@') || q.includes('::');
  state.xpathResult = looksLikeXPath ? evaluateBrowserXPath(els.xmlInput.value, q) : null;

  if (state.xpathResult) {
    els.xpathBanner.hidden = false;
    if (state.xpathResult.kind === 'scalar') {
      els.xpathResultText.textContent = `Result: ${state.xpathResult.value}`;
      els.searchCount.textContent = state.xpathResult.value;
    } else {
      els.xpathResultText.textContent = `${state.xpathResult.count} matching ${state.xpathResult.count === 1 ? 'node' : 'nodes'}`;
      els.searchCount.textContent = String(state.xpathResult.count);
    }
    els.searchCount.hidden = false;
  } else {
    els.xpathBanner.hidden = true;
    els.searchCount.hidden = false;
    els.searchCount.textContent = String(state.searchMatches.size);
  }
}

function setPreviewMode(mode) {
  state.previewMode = mode;
  for (const btn of els.segButtons) {
    const active = btn.dataset.mode === mode;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-selected', String(active));
  }

  const titles = {
    tree: 'Live Tree',
    rendered: 'Rendered Preview',
    formatted: 'Formatted XML',
    json: 'JSON Output',
    diff: 'XML Diff & Snapshots',
  };
  els.previewPaneTitle.textContent = titles[mode] || 'Preview';

  const isTree = mode === 'tree';
  const isDiff = mode === 'diff';
  els.btnExpandAll.hidden = !isTree;
  els.btnCollapseAll.hidden = !isTree;
  els.btnCopyPreview.hidden = !(mode === 'formatted' || mode === 'json');
  els.btnSetBaseline.hidden = !isDiff;
  els.btnCompareFile.hidden = !isDiff;

  renderPreview();
}

function renderPreview() {
  const a = state.analysis;
  const vp = els.previewViewport;

  if (state.previewMode === 'diff') {
    els.nodeInspector.hidden = true;
    renderDiffView(vp);
    return;
  }

  if (!a || a.status === 'empty') {
    els.nodeInspector.hidden = true;
    vp.innerHTML = `
      <div class="empty-state">
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
          <path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"></path>
          <polyline points="14 2 14 8 20 8"></polyline>
        </svg>
        <h3>Paste XML or import a file</h3>
        <p>Start typing in the macOS editor on the left, drop an .xml/.svg/.plist/Android Vector file anywhere, or pick a preset above.</p>
      </div>
    `;
    return;
  }

  if (a.status === 'error') {
    els.nodeInspector.hidden = true;
    if (state.previewMode === 'formatted') {
      vp.innerHTML = `<pre class="code-output">${highlightXmlToHtml(els.xmlInput.value)}</pre>`;
      return;
    }
    vp.innerHTML = `
      <div class="empty-state">
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#f87171" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="12" r="10"></circle>
          <line x1="12" y1="8" x2="12" y2="12"></line>
          <line x1="12" y1="16" x2="12.01" y2="16"></line>
        </svg>
        <h3>XML Syntax Error on Line ${a.error.line}</h3>
        <p>${escapeHtml(a.error.message)}</p>
      </div>
    `;
    return;
  }

  if (state.previewMode === 'tree') {
    renderTreeView(a.ast);
    renderNodeInspector();
    return;
  }

  els.nodeInspector.hidden = true;

  if (state.previewMode === 'formatted') {
    const formatted = formatXml(els.xmlInput.value, state.indentSize);
    vp.innerHTML = `<pre class="code-output">${highlightXmlToHtml(formatted)}</pre>`;
    return;
  }

  if (state.previewMode === 'json') {
    const jsonObj = astToJson(a.ast);
    const jsonText = JSON.stringify(jsonObj, null, state.indentSize);
    vp.innerHTML = `<pre class="code-output">${highlightJsonToHtml(jsonText)}</pre>`;
    return;
  }

  if (state.previewMode === 'rendered') {
    renderSmartPreview(a);
  }
}

/* --------------------------------------------------------------------------
   Diff View & Snapshots
   -------------------------------------------------------------------------- */
function renderDiffView(vp) {
  vp.innerHTML = '';

  if (state.snapshots.length > 0) {
    const strip = document.createElement('div');
    strip.className = 'snapshot-strip';
    for (const snap of state.snapshots) {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'snapshot-chip';
      chip.textContent = `Compare: ${snap.label}`;
      chip.title = 'Click to diff against this snapshot (Shift+Click to restore)';
      chip.addEventListener('click', (e) => {
        if (e.shiftKey) {
          els.xmlInput.value = snap.content;
          state.filename = snap.filename;
          state.isDirty = true;
          syncAll(true);
          showToast(`Restored ${snap.label}`);
        } else {
          state.baselineText = snap.content;
          state.baselineLabel = snap.label;
          renderPreview();
        }
      });
      strip.appendChild(chip);
    }
    vp.appendChild(strip);
  }

  const diff = computeLineDiff(state.baselineText, els.xmlInput.value);

  const summary = document.createElement('div');
  summary.className = 'diff-summary';

  const left = document.createElement('span');
  left.textContent = `Baseline: ${state.baselineLabel}`;

  const badges = document.createElement('div');
  badges.className = 'diff-badges';
  badges.innerHTML = `
    <span class="diff-badge-add">+${diff.added} added</span>
    <span class="diff-badge-del">-${diff.removed} removed</span>
  `;

  summary.appendChild(left);
  summary.appendChild(badges);
  vp.appendChild(summary);

  const table = document.createElement('div');
  table.className = 'diff-table';

  const frag = document.createDocumentFragment();
  for (const row of diff.lines) {
    const div = document.createElement('div');
    div.className = `diff-row is-${row.type}`;
    const oldLn = document.createElement('span');
    oldLn.className = 'diff-ln';
    oldLn.textContent = row.oldLine ? String(row.oldLine) : '';
    const newLn = document.createElement('span');
    newLn.className = 'diff-ln';
    newLn.textContent = row.newLine ? String(row.newLine) : '';
    const sign = document.createElement('span');
    sign.className = 'diff-sign';
    sign.textContent = row.type === 'add' ? '+' : row.type === 'del' ? '-' : ' ';
    const code = document.createElement('span');
    code.textContent = row.text;

    div.appendChild(oldLn);
    div.appendChild(newLn);
    div.appendChild(sign);
    div.appendChild(code);
    frag.appendChild(div);
  }
  table.appendChild(frag);
  vp.appendChild(table);
}

/* --------------------------------------------------------------------------
   Interactive XML DOM Tree & Node Inspector
   -------------------------------------------------------------------------- */
function renderTreeView(ast) {
  const rootWrap = document.createElement('div');
  rootWrap.className = 'tree-root';

  for (const child of ast.children || []) {
    rootWrap.appendChild(buildTreeNodeEl(child));
  }

  els.previewViewport.innerHTML = '';
  els.previewViewport.appendChild(rootWrap);
}

function buildTreeNodeEl(node) {
  const wrapper = document.createElement('div');
  wrapper.className = 'tree-node';

  if (node.kind === 'pi') {
    const row = makeTreeRow(node, false);
    const line = document.createElement('span');
    line.className = 'tree-line tree-pi-row';
    line.textContent = `<?${node.name}${node.value ? ' ' + node.value : ''}?>`;
    row.appendChild(line);
    wrapper.appendChild(row);
    return wrapper;
  }

  if (node.kind === 'comment') {
    const row = makeTreeRow(node, false);
    const line = document.createElement('span');
    line.className = 'tree-line tree-comment-row';
    line.textContent = `<!-- ${node.value} -->`;
    row.appendChild(line);
    wrapper.appendChild(row);
    return wrapper;
  }

  if (node.kind === 'cdata') {
    const row = makeTreeRow(node, false);
    const line = document.createElement('span');
    line.className = 'tree-line tree-cdata-row';
    line.textContent = `<![CDATA[${node.value}]]>`;
    row.appendChild(line);
    wrapper.appendChild(row);
    return wrapper;
  }

  if (node.kind === 'text') {
    const row = makeTreeRow(node, false);
    const line = document.createElement('span');
    line.className = 'tree-line';
    line.textContent = `"${node.value}"`;
    row.appendChild(line);
    wrapper.appendChild(row);
    return wrapper;
  }

  const children = node.children || [];
  const onlySingleText = children.length === 1 && children[0].kind === 'text';
  const hasExpandableChildren = children.length > 0 && !onlySingleText;
  const isCollapsed = state.collapsedIds.has(node.id);

  const row = makeTreeRow(node, hasExpandableChildren, isCollapsed);
  const line = document.createElement('span');
  line.className = 'tree-line';

  line.appendChild(makeTok('punct', '<'));
  if (node.prefix) {
    line.appendChild(makeTok('ns', `${node.prefix}:`));
    line.appendChild(makeTok('tag', node.localName));
  } else {
    line.appendChild(makeTok('tag', node.name));
  }

  for (const attr of node.attributes || []) {
    const attrWrap = document.createElement('span');
    attrWrap.className = 'tree-attr';
    attrWrap.appendChild(makeTok('attr-name', attr.name));
    attrWrap.appendChild(makeTok('punct', '='));
    attrWrap.appendChild(makeTok('attr-val', `"${attr.value}"`));
    line.appendChild(attrWrap);
  }

  if (children.length === 0) {
    line.appendChild(makeTok('punct', ' />'));
  } else if (onlySingleText) {
    line.appendChild(makeTok('punct', '>'));
    const txt = document.createElement('span');
    txt.className = 'tree-inline-text';
    txt.textContent = children[0].value;
    line.appendChild(txt);
    line.appendChild(makeTok('punct', '</'));
    line.appendChild(makeTok('tag', node.name));
    line.appendChild(makeTok('punct', '>'));
  } else {
    line.appendChild(makeTok('punct', '>'));
    if (isCollapsed) {
      const badge = document.createElement('span');
      badge.className = 'tree-collapsed-badge';
      badge.textContent = `${children.length} ${children.length === 1 ? 'child' : 'children'}`;
      line.appendChild(badge);
      line.appendChild(makeTok('punct', '</'));
      line.appendChild(makeTok('tag', node.name));
      line.appendChild(makeTok('punct', '>'));
    }
  }

  row.appendChild(line);
  wrapper.appendChild(row);

  if (hasExpandableChildren && !isCollapsed) {
    const childContainer = document.createElement('div');
    childContainer.className = 'tree-children';
    for (const c of children) {
      childContainer.appendChild(buildTreeNodeEl(c));
    }
    const closeRow = document.createElement('div');
    closeRow.className = 'tree-row';
    const spacer = document.createElement('span');
    spacer.className = 'tree-toggle-spacer';
    const closeLine = document.createElement('span');
    closeLine.className = 'tree-line';
    closeLine.appendChild(makeTok('punct', '</'));
    closeLine.appendChild(makeTok('tag', node.name));
    closeLine.appendChild(makeTok('punct', '>'));
    closeRow.appendChild(spacer);
    closeRow.appendChild(closeLine);

    wrapper.appendChild(childContainer);
    wrapper.appendChild(closeRow);
  }

  return wrapper;
}

function makeTreeRow(node, hasToggle, isCollapsed = false) {
  const row = document.createElement('div');
  row.className = 'tree-row';
  if (state.selectedNodeId === node.id) row.classList.add('is-selected');
  if (state.searchMatches.has(node.id)) row.classList.add('is-match');

  if (hasToggle) {
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = `tree-toggle${isCollapsed ? ' is-collapsed' : ''}`;
    toggle.setAttribute('aria-label', isCollapsed ? 'Expand node' : 'Collapse node');
    toggle.innerHTML = `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>`;
    toggle.addEventListener('click', (e) => {
      e.stopPropagation();
      if (state.collapsedIds.has(node.id)) state.collapsedIds.delete(node.id);
      else state.collapsedIds.add(node.id);
      renderPreview();
    });
    row.appendChild(toggle);
  } else {
    const spacer = document.createElement('span');
    spacer.className = 'tree-toggle-spacer';
    row.appendChild(spacer);
  }

  row.addEventListener('click', () => {
    state.selectedNodeId = node.id;
    renderPreview();
  });

  row.addEventListener('dblclick', () => {
    if (node.line) jumpToLine(node.line, node.col || 1);
  });

  return row;
}

function makeTok(cls, text) {
  const span = document.createElement('span');
  span.className = `tok-${cls}`;
  span.textContent = text;
  return span;
}

function findNodeById(ast, id) {
  if (!ast || !id) return null;
  if (ast.id === id) return ast;
  for (const c of ast.children || []) {
    const found = findNodeById(c, id);
    if (found) return found;
  }
  return null;
}

function renderNodeInspector() {
  if (state.inspectorHidden || !state.selectedNodeId || !state.analysis?.ast) {
    els.nodeInspector.hidden = true;
    return;
  }
  const node = findNodeById(state.analysis.ast, state.selectedNodeId);
  if (!node) {
    els.nodeInspector.hidden = true;
    return;
  }

  els.nodeInspector.hidden = false;
  els.inspectorPath.textContent = node.path || '/';
  els.btnInspectorJump.hidden = !node.line;

  const body = els.inspectorBody;
  body.innerHTML = '';

  if (node.attributes && node.attributes.length > 0) {
    const list = document.createElement('div');
    list.className = 'attr-pill-list';
    for (const a of node.attributes) {
      const pill = document.createElement('span');
      pill.className = 'attr-pill';
      pill.appendChild(makeTok('attr-name', a.name));
      pill.appendChild(makeTok('punct', ' = '));
      pill.appendChild(makeTok('attr-val', `"${a.value}"`));
      list.appendChild(pill);
    }
    body.appendChild(list);
  } else if (node.value !== undefined) {
    const val = document.createElement('div');
    val.className = 'inspector-value';
    val.textContent = node.value;
    body.appendChild(val);
  } else {
    const info = document.createElement('div');
    info.className = 'inspector-value';
    const count = (node.children || []).length;
    info.textContent = `<${node.name}> · ${count} child ${count === 1 ? 'node' : 'nodes'}${node.line ? ` · Line ${node.line}` : ''}`;
    body.appendChild(info);
  }
}

/* --------------------------------------------------------------------------
   Smart Rendered Preview (SVG, Android Vector, RSS/Atom, Plist, XHTML, Cards)
   -------------------------------------------------------------------------- */
function renderSmartPreview(analysis) {
  const vp = els.previewViewport;
  const kind = analysis.previewKind;
  vp.innerHTML = '';

  if (kind === 'svg') {
    renderSvgPreview(vp);
    return;
  }
  if (kind === 'android-vector') {
    renderAndroidVectorPreview(vp, analysis.ast);
    return;
  }
  if (kind === 'feed') {
    renderFeedPreview(vp, analysis.ast);
    return;
  }
  if (kind === 'plist') {
    renderPlistPreview(vp, analysis.ast);
    return;
  }
  if (kind === 'xhtml') {
    const frame = document.createElement('iframe');
    frame.className = 'xhtml-frame';
    frame.setAttribute('sandbox', '');
    frame.srcdoc = els.xmlInput.value;
    vp.appendChild(frame);
    return;
  }

  renderGenericDocumentPreview(vp, analysis.ast);
}

function renderSvgPreview(vp) {
  const parser = new DOMParser();
  const svgDoc = parser.parseFromString(els.xmlInput.value, 'image/svg+xml');
  const svgEl = svgDoc.documentElement;
  const viewBox = svgEl?.getAttribute('viewBox') || 'auto';
  const w = svgEl?.getAttribute('width') || '—';
  const h = svgEl?.getAttribute('height') || '—';

  renderVectorStage(vp, {
    svgEl,
    metaText: `viewBox: ${viewBox} · ${w} × ${h}`,
  });
}

function renderAndroidVectorPreview(vp, ast) {
  const spec = androidVectorToSvg(ast);
  if (!spec) {
    renderGenericDocumentPreview(vp, ast);
    return;
  }

  const parser = new DOMParser();
  const svgDoc = parser.parseFromString(spec.svgString, 'image/svg+xml');
  const svgEl = svgDoc.documentElement;
  const warnText = spec.warnings.length ? ` · ${spec.warnings[0]}` : '';

  renderVectorStage(vp, {
    svgEl,
    metaText: `${spec.widthLabel} × ${spec.heightLabel} · viewport ${spec.viewportWidth}×${spec.viewportHeight} · ${spec.pathCount} ${spec.pathCount === 1 ? 'path' : 'paths'}${warnText}`,
    copySvgText: spec.svgString,
  });
}

function renderVectorStage(vp, { svgEl, metaText, copySvgText = null }) {
  const wrap = document.createElement('div');
  wrap.className = 'render-canvas-wrap';

  if (svgEl) {
    svgEl.querySelectorAll('script, foreignObject').forEach((n) => n.remove());
    for (const el of [svgEl, ...svgEl.querySelectorAll('*')]) {
      for (const attr of Array.from(el.attributes)) {
        if (attr.name.toLowerCase().startsWith('on')) {
          el.removeAttribute(attr.name);
        }
      }
    }
  }

  const subbar = document.createElement('div');
  subbar.className = 'render-subbar';

  const meta = document.createElement('span');
  meta.textContent = metaText;

  const controls = document.createElement('div');
  controls.className = 'pane-header-actions';

  if (copySvgText) {
    const copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.className = 'mini-btn';
    copyBtn.textContent = 'Copy SVG';
    copyBtn.addEventListener('click', () => copyText(copySvgText, 'Copied converted SVG'));
    controls.appendChild(copyBtn);
  }

  for (const bg of ['checker', 'dark', 'light']) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'mini-btn';
    b.textContent = bg[0].toUpperCase() + bg.slice(1);
    if (state.svgBg === bg) b.style.borderColor = 'var(--accent)';
    b.addEventListener('click', () => {
      state.svgBg = bg;
      if (state.view === 'home') renderHomeStage(state.homeSampleId);
      else renderPreview();
    });
    controls.appendChild(b);
  }

  for (const zoom of ['fit', '100', '150', '200']) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'mini-btn';
    b.textContent = zoom === 'fit' ? 'Fit' : `${zoom}%`;
    if (state.svgZoom === zoom) b.style.borderColor = 'var(--accent)';
    b.addEventListener('click', () => {
      state.svgZoom = zoom;
      if (state.view === 'home') renderHomeStage(state.homeSampleId);
      else renderPreview();
    });
    controls.appendChild(b);
  }

  subbar.appendChild(meta);
  subbar.appendChild(controls);

  const stage = document.createElement('div');
  stage.className = `svg-stage bg-${state.svgBg}${state.svgZoom === 'fit' ? ' is-fit' : ''}`;
  if (svgEl && svgEl.nodeName.toLowerCase() === 'svg') {
    const imported = document.importNode(svgEl, true);
    if (state.svgZoom !== 'fit') {
      const scale = Number(state.svgZoom) / 100;
      imported.style.transform = `scale(${scale})`;
      imported.style.transformOrigin = 'center center';
    }
    stage.appendChild(imported);
  }

  wrap.appendChild(subbar);
  wrap.appendChild(stage);
  vp.appendChild(wrap);
}

function getChildText(el, childName) {
  const child = (el.children || []).find((c) => c.kind === 'element' && (c.localName || c.name) === childName);
  if (!child) return '';
  return (child.children || [])
    .filter((c) => c.kind === 'text' || c.kind === 'cdata')
    .map((c) => c.value)
    .join(' ');
}

function renderFeedPreview(vp, ast) {
  const rootEl = (ast.children || []).find((c) => c.kind === 'element');
  if (!rootEl) return;

  const isAtom = (rootEl.localName || rootEl.name).toLowerCase() === 'feed';
  const container = isAtom
    ? rootEl
    : (rootEl.children || []).find((c) => c.kind === 'element' && c.name === 'channel') || rootEl;

  const title = getChildText(container, 'title') || 'XML Feed';
  const desc = getChildText(container, isAtom ? 'subtitle' : 'description');

  const header = document.createElement('div');
  header.className = 'feed-header';
  const h2 = document.createElement('h2');
  h2.textContent = title;
  header.appendChild(h2);
  if (desc) {
    const p = document.createElement('p');
    p.textContent = desc;
    header.appendChild(p);
  }
  vp.appendChild(header);

  const items = (container.children || []).filter(
    (c) => c.kind === 'element' && (c.localName === 'item' || c.localName === 'entry')
  );

  for (const item of items) {
    const card = document.createElement('article');
    card.className = 'feed-item';

    const top = document.createElement('div');
    top.className = 'feed-item-top';

    const h3 = document.createElement('h3');
    h3.textContent = getChildText(item, 'title') || 'Untitled';
    top.appendChild(h3);

    const dateStr = getChildText(item, 'pubDate') || getChildText(item, 'updated');
    if (dateStr) {
      const dateEl = document.createElement('span');
      dateEl.className = 'feed-date';
      dateEl.textContent = dateStr;
      top.appendChild(dateEl);
    }

    card.appendChild(top);
    const bodyText = getChildText(item, 'description') || getChildText(item, 'summary');
    if (bodyText) {
      const p = document.createElement('p');
      p.textContent = bodyText;
      card.appendChild(p);
    }
    vp.appendChild(card);
  }
}

function renderPlistPreview(vp, ast) {
  const rootEl = (ast.children || []).find((c) => c.kind === 'element');
  const dict = (rootEl?.children || []).find((c) => c.kind === 'element' && c.name === 'dict');
  if (!dict) {
    renderGenericDocumentPreview(vp, ast);
    return;
  }

  const card = document.createElement('div');
  card.className = 'doc-card';

  const head = document.createElement('div');
  head.className = 'doc-card-header';
  const title = document.createElement('span');
  title.className = 'doc-card-title';
  title.textContent = 'Property List (plist)';
  head.appendChild(title);
  card.appendChild(head);

  const table = document.createElement('table');
  table.className = 'kv-table';

  const elems = (dict.children || []).filter((c) => c.kind === 'element');
  for (let i = 0; i < elems.length; i += 2) {
    const keyNode = elems[i];
    const valNode = elems[i + 1];
    if (!keyNode || keyNode.name !== 'key' || !valNode) continue;

    const tr = document.createElement('tr');
    const tdKey = document.createElement('td');
    tdKey.className = 'kv-key';
    tdKey.textContent = (keyNode.children || []).map((c) => c.value).join('');

    const tdType = document.createElement('td');
    const typePill = document.createElement('span');
    typePill.className = 'kv-type';
    typePill.textContent = valNode.name;
    tdType.appendChild(typePill);

    const tdVal = document.createElement('td');
    if (valNode.name === 'true' || valNode.name === 'false') {
      tdVal.textContent = valNode.name;
    } else if (valNode.name === 'array') {
      const items = (valNode.children || [])
        .filter((c) => c.kind === 'element')
        .map((c) => (c.children || []).map((t) => t.value).join(''));
      tdVal.textContent = items.join(', ');
    } else {
      tdVal.textContent = (valNode.children || []).map((c) => c.value).join('');
    }

    tr.appendChild(tdKey);
    tr.appendChild(tdType);
    tr.appendChild(tdVal);
    table.appendChild(tr);
  }

  card.appendChild(table);
  vp.appendChild(card);
}

function renderGenericDocumentPreview(vp, ast) {
  const rootEl = (ast.children || []).find((c) => c.kind === 'element');
  if (!rootEl) return;
  vp.appendChild(buildDocCard(rootEl, 0));
}

function buildDocCard(node, depth) {
  const card = document.createElement('div');
  card.className = 'doc-card';

  const head = document.createElement('div');
  head.className = 'doc-card-header';

  const title = document.createElement('span');
  title.className = 'doc-card-title';
  title.textContent = node.name;
  head.appendChild(title);

  if (node.attributes && node.attributes.length > 0) {
    const attrsWrap = document.createElement('div');
    attrsWrap.className = 'doc-card-attrs';
    for (const a of node.attributes) {
      const pill = document.createElement('span');
      pill.className = 'attr-pill';
      pill.textContent = `${a.name}="${a.value}"`;
      attrsWrap.appendChild(pill);
    }
    head.appendChild(attrsWrap);
  }
  card.appendChild(head);

  const body = document.createElement('div');
  body.className = 'doc-card-body';

  const elemChildren = (node.children || []).filter((c) => c.kind === 'element');
  const leafRows = [];
  const branchNodes = [];

  for (const child of elemChildren) {
    const subElems = (child.children || []).filter((c) => c.kind === 'element');
    if (subElems.length === 0 && (!child.attributes || child.attributes.length === 0)) {
      const val = (child.children || [])
        .filter((c) => c.kind === 'text' || c.kind === 'cdata')
        .map((c) => c.value)
        .join(' ');
      leafRows.push({ key: child.name, val: val || '—' });
    } else {
      branchNodes.push(child);
    }
  }

  if (leafRows.length > 0) {
    const table = document.createElement('table');
    table.className = 'kv-table';
    for (const row of leafRows) {
      const tr = document.createElement('tr');
      const tdK = document.createElement('td');
      tdK.className = 'kv-key';
      tdK.textContent = row.key;
      const tdV = document.createElement('td');
      tdV.textContent = row.val;
      tr.appendChild(tdK);
      tr.appendChild(tdV);
      table.appendChild(tr);
    }
    body.appendChild(table);
  }

  const textParts = (node.children || [])
    .filter((c) => c.kind === 'text' || c.kind === 'cdata')
    .map((c) => c.value);
  if (textParts.length > 0) {
    const p = document.createElement('div');
    p.className = 'inspector-value';
    p.textContent = textParts.join(' ');
    body.appendChild(p);
  }

  if (depth < 5) {
    for (const b of branchNodes) {
      body.appendChild(buildDocCard(b, depth + 1));
    }
  }

  if (body.children.length > 0) {
    card.appendChild(body);
  }

  return card;
}

function highlightJsonToHtml(jsonStr) {
  return escapeHtml(jsonStr).replace(
    /(&quot;(\\u[a-zA-Z0-9]{4}|\\[^u]|[^\\&])*&quot;(\s*:)?|\b(true|false|null)\b|-?\d+(?:\.\d*)?(?:[eE][+\-]?\d+)?)/g,
    (match) => {
      if (match.startsWith('&quot;')) {
        if (match.endsWith(':')) return `<span class="json-key">${match}</span>`;
        return `<span class="json-str">${match}</span>`;
      }
      if (match === 'true' || match === 'false') return `<span class="json-bool">${match}</span>`;
      if (match === 'null') return `<span class="json-null">${match}</span>`;
      return `<span class="json-num">${match}</span>`;
    }
  );
}

/* --------------------------------------------------------------------------
   File Import, Drag & Drop, Paste, Copy, Download
   -------------------------------------------------------------------------- */
function loadImportedFile(file) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    const content = String(reader.result || '');
    if (state.vfs) {
      const res = createEntry(state.vfs, {
        parentId: getContextFolderId(),
        type: 'file',
        name: file.name,
        content,
        autoDeduplicate: true,
      });
      if (res.ok) {
        saveVfs();
        setView('editor');
        switchToFile(res.entry.id, true);
        showToast(`Imported ${res.entry.name}`);
        return;
      }
    }
    state.filename = file.name;
    state.activeSampleId = null;
    state.isDirty = false;
    state.collapsedIds.clear();
    state.selectedNodeId = null;
    state.baselineText = content;
    state.baselineLabel = file.name;
    els.xmlInput.value = content;
    updateSamplePillActive();
    setView('editor');
    syncAll(true);
    if (['svg', 'android-vector', 'feed', 'plist'].includes(state.analysis?.previewKind)) {
      setPreviewMode('rendered');
    }
    showToast(`Imported ${file.name}`);
  };
  reader.readAsText(file);
}

async function pasteFromClipboard() {
  try {
    const text = await navigator.clipboard.readText();
    if (text) {
      els.xmlInput.value = text;
      state.activeSampleId = null;
      state.isDirty = true;
      updateSamplePillActive();
      syncAll(true);
      if (['svg', 'android-vector', 'feed', 'plist'].includes(state.analysis?.previewKind)) {
        setPreviewMode('rendered');
      }
      showToast('Pasted XML from clipboard');
      return;
    }
  } catch {}
  els.xmlInput.focus();
  showToast('Press Ctrl/Cmd+V in the editor to paste');
}

async function copyText(text, label) {
  try {
    await navigator.clipboard.writeText(text);
    showToast(label);
  } catch {
    showToast('Copy failed — use Ctrl/Cmd+C');
  }
}

function downloadOutput(content, filename, mime) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
  showToast(`Exported ${filename}`);
}

/* --------------------------------------------------------------------------
   Split Pane Resizing & Auto-Close Tag
   -------------------------------------------------------------------------- */
function initSplitResizer() {
  let isDragging = false;

  const onPointerMove = (e) => {
    if (!isDragging) return;
    const rect = els.workbench.getBoundingClientRect();
    const isVertical = window.innerWidth <= 780;
    if (isVertical) {
      const pct = ((e.clientY - rect.top) / rect.height) * 100;
      const clamped = Math.max(25, Math.min(75, pct));
      els.editorPane.style.flex = `0 0 ${clamped}%`;
    } else {
      const pct = ((e.clientX - rect.left) / rect.width) * 100;
      const clamped = Math.max(25, Math.min(75, pct));
      els.editorPane.style.flex = `0 0 ${clamped}%`;
    }
  };

  const stopDrag = () => {
    if (!isDragging) return;
    isDragging = false;
    els.splitResizer.classList.remove('is-dragging');
    document.removeEventListener('pointermove', onPointerMove);
    document.removeEventListener('pointerup', stopDrag);
  };

  els.splitResizer.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    isDragging = true;
    els.splitResizer.classList.add('is-dragging');
    document.addEventListener('pointermove', onPointerMove);
    document.addEventListener('pointerup', stopDrag);
  });

  els.splitResizer.addEventListener('dblclick', () => {
    els.editorPane.style.flex = '0 0 50%';
  });
}

function persistActiveFileContent(markDirty = true) {
  const active = getEntry(state.vfs, state.vfs?.activeFileId);
  if (active && active.type === 'file') {
    active.content = els.xmlInput.value;
    active.dirty = markDirty;
    saveVfs();
    renderExplorerTree();
    renderTabsBar();
  }
}

function tryAutoCloseTag() {
  if (!state.autoTag) return false;
  const pos = els.xmlInput.selectionStart;
  if (pos !== els.xmlInput.selectionEnd) return false;

  const before = els.xmlInput.value.slice(0, pos);
  const after = els.xmlInput.value.slice(pos);

  // Match an unclosed <tagName ...> right before cursor (ignoring </, <?, <!, and self-closing />)
  const match = before.match(/<([a-zA-Z_][\w:.-]*)(?:\s[^<>]*?)?$/);
  if (!match || before.endsWith('/') || before.endsWith('?') || before.endsWith('-')) return false;

  const tagName = match[1];
  const closing = `</${tagName}>`;
  if (after.startsWith(closing)) return false;

  els.xmlInput.value = `${before}>${closing}${after}`;
  els.xmlInput.setSelectionRange(pos + 1, pos + 1);
  state.isDirty = true;
  persistActiveFileContent(true);
  syncAll(true);
  return true;
}

function collectAllExpandableIds(node, out = []) {
  if (!node) return out;
  if (node.kind === 'element') {
    const children = node.children || [];
    const onlySingleText = children.length === 1 && children[0].kind === 'text';
    if (children.length > 0 && !onlySingleText && node.id !== 'node-1') {
      out.push(node.id);
    }
  }
  for (const c of node.children || []) {
    collectAllExpandableIds(c, out);
  }
  return out;
}

/* --------------------------------------------------------------------------
   Event Wiring & Initialization
   -------------------------------------------------------------------------- */
function bindEvents() {
  els.btnBackHome.addEventListener('click', () => setView('home'));
  els.btnToggleSidebar.addEventListener('click', () => toggleSidebar());
  els.btnOpenTemplates.addEventListener('click', openGetStartedModal);

  // VS Code Explorer Sidebar actions & empty-space context menu
  els.btnNewFile.addEventListener('click', () => startInlineCreate(getContextFolderId(), 'file'));
  els.btnNewFolder.addEventListener('click', () => startInlineCreate(getContextFolderId(), 'folder'));
  els.btnCollapseFolders.addEventListener('click', () => {
    for (const n of state.vfs.nodes) {
      if (n.type === 'folder') n.expanded = false;
    }
    saveVfs();
    renderExplorerTree();
  });

  els.fileExplorerTree.addEventListener('contextmenu', (e) => {
    if (e.target.closest('.explorer-row')) return;
    e.preventDefault();
    openContextMenuAt(e.clientX, e.clientY, [
      { label: 'New File...', action: () => startInlineCreate(null, 'file') },
      { label: 'New Folder...', action: () => startInlineCreate(null, 'folder') },
      { sep: true },
      { label: 'Import File into Workspace', action: () => els.fileInput.click() },
    ]);
  });

  document.addEventListener('click', () => closeContextMenu());
  window.addEventListener('blur', () => closeContextMenu());

  els.xmlInput.addEventListener('input', () => {
    state.isDirty = true;
    state.activeSampleId = null;
    updateSamplePillActive();
    persistActiveFileContent(true);
    syncAll(true);
  });

  els.xmlInput.addEventListener('paste', () => {
    setTimeout(() => {
      if (state.previewMode === 'tree' && (state.analysis?.previewKind === 'android-vector' || state.analysis?.previewKind === 'svg')) {
        setPreviewMode('rendered');
      }
    }, 0);
  });

  els.xmlInput.addEventListener('scroll', syncEditorScroll);
  els.xmlInput.addEventListener('click', updateCursorMeta);
  els.xmlInput.addEventListener('keyup', updateCursorMeta);

  els.xmlInput.addEventListener('keydown', (e) => {
    const mod = e.metaKey || e.ctrlKey;

    if (e.key === 'Tab') {
      e.preventDefault();
      const start = els.xmlInput.selectionStart;
      const end = els.xmlInput.selectionEnd;
      const spaces = ' '.repeat(state.indentSize);
      const val = els.xmlInput.value;
      els.xmlInput.value = val.slice(0, start) + spaces + val.slice(end);
      els.xmlInput.setSelectionRange(start + spaces.length, start + spaces.length);
      state.isDirty = true;
      persistActiveFileContent(true);
      syncAll(true);
      return;
    }

    if (mod && e.key === '/') {
      e.preventDefault();
      const res = toggleXmlLineComment(els.xmlInput.value, els.xmlInput.selectionStart, els.xmlInput.selectionEnd);
      els.xmlInput.value = res.text;
      els.xmlInput.setSelectionRange(res.selectionStart, res.selectionEnd);
      state.isDirty = true;
      persistActiveFileContent(true);
      syncAll(true);
      return;
    }

    if (e.key === '>' && !mod && !e.altKey) {
      if (tryAutoCloseTag()) {
        e.preventDefault();
      }
    }
  });

  // Global shortcuts
  document.addEventListener('keydown', (e) => {
    const mod = e.metaKey || e.ctrlKey;
    if (e.key === 'Escape' && !els.explorerContextMenu.hidden) {
      closeContextMenu();
      return;
    }
    if (e.key === 'Escape' && !els.getStartedModal.hidden) {
      closeGetStartedModal();
      return;
    }
    if (mod && e.shiftKey && e.key.toLowerCase() === 't') {
      e.preventDefault();
      toggleTheme();
      return;
    }
    if (state.view !== 'editor') return;

    if (mod && e.key.toLowerCase() === 'b') {
      e.preventDefault();
      toggleSidebar();
    } else if (e.key === 'F2' && state.vfs?.activeFileId && document.activeElement !== els.xmlInput) {
      e.preventDefault();
      startInlineRename(state.vfs.activeFileId);
    } else if (mod && e.key.toLowerCase() === 'o') {
      e.preventDefault();
      els.fileInput.click();
    } else if (mod && e.shiftKey && e.key.toLowerCase() === 'f') {
      e.preventDefault();
      els.btnFormat.click();
    } else if (mod && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      els.searchInput.focus();
      els.searchInput.select();
    } else if (mod && e.key.toLowerCase() === 's') {
      e.preventDefault();
      els.btnDownload.click();
    }
  });

  // Traffic lights
  els.btnClearDoc.addEventListener('click', () => {
    els.xmlInput.value = '';
    state.activeSampleId = null;
    state.isDirty = true;
    state.selectedNodeId = null;
    updateSamplePillActive();
    persistActiveFileContent(true);
    syncAll(true);
    els.xmlInput.focus();
  });

  els.btnCompactMode.addEventListener('click', () => {
    state.inspectorHidden = !state.inspectorHidden;
    renderNodeInspector();
    showToast(state.inspectorHidden ? 'Inspector hidden' : 'Inspector enabled');
  });

  els.btnFullscreen.addEventListener('click', () => {
    els.editorView.classList.toggle('is-fullscreen');
  });

  els.btnThemeToggle.addEventListener('click', toggleTheme);

  // Import & compare files
  els.btnImport.addEventListener('click', () => els.fileInput.click());
  els.fileInput.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (file) loadImportedFile(file);
    els.fileInput.value = '';
  });

  els.btnCompareFile.addEventListener('click', () => els.compareFileInput.click());
  els.compareFileInput.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      state.baselineText = String(reader.result || '');
      state.baselineLabel = file.name;
      setPreviewMode('diff');
      showToast(`Comparing against ${file.name}`);
    };
    reader.readAsText(file);
    els.compareFileInput.value = '';
  });

  els.btnSetBaseline.addEventListener('click', () => {
    state.baselineText = els.xmlInput.value;
    state.baselineLabel = `${state.filename} (baseline)`;
    renderPreview();
    showToast('Updated diff baseline');
  });

  els.btnPaste.addEventListener('click', pasteFromClipboard);
  els.btnSaveSnapshot.addEventListener('click', saveSnapshot);

  els.btnFormat.addEventListener('click', () => {
    const formatted = formatXml(els.xmlInput.value, state.indentSize);
    if (!formatted) return;
    els.xmlInput.value = formatted;
    state.isDirty = true;
    const active = getEntry(state.vfs, state.vfs?.activeFileId);
    if (active && active.type === 'file') {
      active.content = formatted;
      active.dirty = true;
      saveVfs();
      renderTabsBar();
      renderExplorerTree();
    }
    syncAll(true);
    showToast('Formatted XML');
  });

  els.btnMinify.addEventListener('click', () => {
    const minified = minifyXml(els.xmlInput.value);
    if (!minified) return;
    els.xmlInput.value = minified;
    state.isDirty = true;
    const active = getEntry(state.vfs, state.vfs?.activeFileId);
    if (active && active.type === 'file') {
      active.content = minified;
      active.dirty = true;
      saveVfs();
      renderTabsBar();
      renderExplorerTree();
    }
    syncAll(true);
    showToast('Minified XML');
  });

  els.btnIndentToggle.addEventListener('click', () => {
    state.indentSize = state.indentSize === 2 ? 4 : 2;
    els.btnIndentToggle.textContent = `${state.indentSize} sp`;
    els.xmlInput.style.tabSize = String(state.indentSize);
    els.codeHighlight.style.tabSize = String(state.indentSize);
    if (state.previewMode === 'formatted' || state.previewMode === 'json') renderPreview();
  });

  els.btnWrapToggle.addEventListener('click', () => {
    state.wordWrap = !state.wordWrap;
    els.btnWrapToggle.setAttribute('aria-pressed', String(state.wordWrap));
    els.codeStage.classList.toggle('is-wrapped', state.wordWrap);
    els.xmlInput.setAttribute('wrap', state.wordWrap ? 'soft' : 'off');
  });

  els.btnAutoTagToggle.addEventListener('click', () => {
    state.autoTag = !state.autoTag;
    els.btnAutoTagToggle.setAttribute('aria-pressed', String(state.autoTag));
    showToast(state.autoTag ? 'Auto-close tags enabled' : 'Auto-close tags disabled');
  });

  els.btnFontDec.addEventListener('click', () => {
    state.fontSize = Math.max(11, state.fontSize - 1);
    applyEditorFontSize();
  });

  els.btnFontInc.addEventListener('click', () => {
    state.fontSize = Math.min(18, state.fontSize + 1);
    applyEditorFontSize();
  });

  els.btnCopySource.addEventListener('click', () => {
    copyText(els.xmlInput.value, 'Copied XML source');
  });

  els.btnDownload.addEventListener('click', () => {
    if (state.previewMode === 'json' && state.analysis?.ast) {
      const jsonText = JSON.stringify(astToJson(state.analysis.ast), null, state.indentSize);
      const outName = state.filename.replace(/\.[^.]+$/, '') + '.json';
      downloadOutput(jsonText, outName, 'application/json');
    } else if (state.previewMode === 'rendered' && state.analysis?.previewKind === 'android-vector') {
      const spec = androidVectorToSvg(state.analysis.ast);
      if (spec) {
        const outName = state.filename.replace(/\.[^.]+$/, '') + '.svg';
        downloadOutput(spec.svgString, outName, 'image/svg+xml');
      }
    } else {
      downloadOutput(els.xmlInput.value, state.filename || 'document.xml', 'application/xml');
    }
  });

  for (const btn of els.segButtons) {
    btn.addEventListener('click', () => setPreviewMode(btn.dataset.mode));
  }

  els.searchInput.addEventListener('input', () => {
    state.searchQuery = els.searchInput.value;
    updateSearchMatches();
    if (state.previewMode !== 'tree') setPreviewMode('tree');
    else renderPreview();
  });

  els.btnExpandAll.addEventListener('click', () => {
    state.collapsedIds.clear();
    renderPreview();
  });

  els.btnCollapseAll.addEventListener('click', () => {
    if (!state.analysis?.ast) return;
    state.collapsedIds = new Set(collectAllExpandableIds(state.analysis.ast));
    renderPreview();
  });

  els.btnCopyPreview.addEventListener('click', () => {
    if (state.previewMode === 'formatted') {
      copyText(formatXml(els.xmlInput.value, state.indentSize), 'Copied formatted XML');
    } else if (state.previewMode === 'json' && state.analysis?.ast) {
      copyText(JSON.stringify(astToJson(state.analysis.ast), null, state.indentSize), 'Copied JSON output');
    }
  });

  els.btnCopyXpath.addEventListener('click', () => {
    copyText(els.inspectorPath.textContent, 'Copied node XPath');
  });

  els.btnInspectorJump.addEventListener('click', () => {
    const node = findNodeById(state.analysis?.ast, state.selectedNodeId);
    if (node?.line) jumpToLine(node.line, node.col || 1);
  });

  const jumpError = () => {
    if (state.analysis?.error) jumpToLine(state.analysis.error.line, state.analysis.error.col);
  };
  els.btnJumpError.addEventListener('click', jumpError);
  els.statusPill.addEventListener('click', jumpError);

  // Drag & drop anywhere in editor
  if (els.sidebarBackdrop) {
    els.sidebarBackdrop.addEventListener('click', () => toggleSidebar(false));
  }

  if (els.mobilePaneBar) {
    for (const btn of els.mobilePaneBar.querySelectorAll('.mobile-pane-btn')) {
      btn.addEventListener('click', () => setMobilePane(btn.dataset.mobilePane || 'split'));
    }
  }

  window.addEventListener('dragenter', (e) => {
    if (state.view !== 'editor') return;
    e.preventDefault();
    dragDepth++;
    els.dropOverlay.hidden = false;
  });

  window.addEventListener('dragover', (e) => {
    e.preventDefault();
  });

  window.addEventListener('dragleave', (e) => {
    if (state.view !== 'editor') return;
    e.preventDefault();
    dragDepth = Math.max(0, dragDepth - 1);
    if (dragDepth === 0) els.dropOverlay.hidden = true;
  });

  window.addEventListener('drop', (e) => {
    e.preventDefault();
    dragDepth = 0;
    els.dropOverlay.hidden = true;
    const file = e.dataTransfer?.files?.[0];
    if (file) loadImportedFile(file);
  });

  window.addEventListener('hashchange', () => {
    if (window.location.hash === '#editor') setView('editor', false);
    else if (state.view === 'editor' && (!window.location.hash || window.location.hash === '#top')) {
      setView('home', false);
    }
  });
}

function bootstrap() {
  loadVfs();
  initSamplePills();
  initQuickStartModal();
  initHomeInteractions();
  initSplitResizer();
  bindEvents();
  loadSnapshotsFromStorage();

  let savedTheme = 'dark';
  try {
    savedTheme = localStorage.getItem(STORAGE_KEY_THEME) || 'dark';
  } catch {}

  applyTheme(savedTheme);
  applyEditorFontSize();
  renderHomeStage('android');
  setMobilePane('split');
  if (window.innerWidth <= 780) {
    toggleSidebar(false);
  }

  const activeFile = getEntry(state.vfs, state.vfs.activeFileId) || state.vfs.nodes.find((n) => n.type === 'file');
  if (activeFile) {
    switchToFile(activeFile.id, true);
  } else {
    loadSample('workspace');
  }

  // Respect #editor hash if reloaded inside editor view
  if (window.location.hash === '#editor') {
    setView('editor', false);
  } else {
    setView('home', false);
  }
}

bootstrap();
