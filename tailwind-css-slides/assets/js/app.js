/**
 * Tailwind CSS Complete Beginner Guide
 * Presentation engine: loads slides.json, renders slides, quiz, cheat sheet.
 */

(() => {
  'use strict';

  /* ---------- State ---------- */
  const state = {
    course: null,
    slides: [],
    currentIndex: 0,
    quiz: {
      answers: {},
      currentQ: 0,
      finished: false
    },
    cheatFilter: '',
    answerVisible: {}
  };

  /* ---------- DOM ---------- */
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

  const els = {
    content: $('#slide-content'),
    counter: $('#slide-counter'),
    progressFill: $('#progress-fill'),
    progressBar: $('#progress-bar'),
    category: $('#topic-category'),
    courseTitle: $('#course-title'),
    tocList: $('#toc-list'),
    tocSidebar: $('#toc-sidebar'),
    tocOverlay: $('#toc-overlay'),
    btnToc: $('#btn-toc'),
    btnTocClose: $('#btn-toc-close'),
    btnPrev: $('#btn-prev'),
    btnNext: $('#btn-next'),
    btnTheme: $('#btn-theme'),
    btnFullscreen: $('#btn-fullscreen'),
    btnRestart: $('#btn-restart'),
    btnPrint: $('#btn-print'),
    toast: $('#toast'),
    fileWarn: $('#file-protocol-warning'),
    printSummary: $('#print-summary')
  };

  /* ---------- Utilities ---------- */
  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function showToast(message, type = 'success') {
    const colors = type === 'success'
      ? 'bg-emerald-600'
      : type === 'error'
        ? 'bg-rose-600'
        : 'bg-indigo-600';

    els.toast.className = `no-print fixed bottom-6 right-6 z-[60] ${colors} text-white px-4 py-3 rounded-xl shadow-lg text-sm font-medium toast-enter`;
    els.toast.textContent = message;
    els.toast.classList.remove('hidden');

    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => {
      els.toast.classList.add('toast-leave');
      setTimeout(() => {
        els.toast.classList.add('hidden');
        els.toast.classList.remove('toast-leave', 'toast-enter');
      }, 250);
    }, 1800);
  }

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      showToast('Copied successfully');
    } catch {
      /* Fallback for older browsers */
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
        showToast('Copied successfully');
      } catch {
        showToast('Copy failed', 'error');
      }
      document.body.removeChild(ta);
    }
  }

  function isFileProtocol() {
    return window.location.protocol === 'file:';
  }

  /* ---------- Theme ---------- */
  function initTheme() {
    const saved = localStorage.getItem('tw-theme');
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    if (saved === 'dark' || (!saved && prefersDark)) {
      document.documentElement.classList.add('dark');
    }
  }

  function toggleTheme() {
    document.documentElement.classList.toggle('dark');
    const isDark = document.documentElement.classList.contains('dark');
    localStorage.setItem('tw-theme', isDark ? 'dark' : 'light');
  }

  /* ---------- TOC ---------- */
  function openToc() {
    els.tocSidebar.classList.remove('-translate-x-full');
    els.tocSidebar.setAttribute('aria-hidden', 'false');
    els.tocOverlay.classList.remove('hidden');
    els.btnToc.setAttribute('aria-expanded', 'true');
    els.tocSidebar.classList.add('sidebar-open');
  }

  function closeToc() {
    els.tocSidebar.classList.add('-translate-x-full');
    els.tocSidebar.setAttribute('aria-hidden', 'true');
    els.tocOverlay.classList.add('hidden');
    els.btnToc.setAttribute('aria-expanded', 'false');
  }

  function buildToc() {
    els.tocList.innerHTML = state.slides.map((slide, i) => {
      const active = i === state.currentIndex
        ? 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 font-semibold'
        : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300';
      return `
        <button type="button" data-goto="${i}" class="toc-item w-full text-left rounded-xl px-3 py-2.5 transition ${active}" aria-label="Go to slide ${i + 1}: ${escapeHtml(slide.title)}">
          <span class="block text-[10px] uppercase tracking-wide text-slate-400 mb-0.5">${escapeHtml(slide.category || '')}</span>
          <span class="block leading-snug">${i + 1}. ${escapeHtml(slide.title)}</span>
        </button>
      `;
    }).join('');
  }

  /* ---------- Navigation ---------- */
  function updateChrome() {
    const total = state.slides.length;
    const idx = state.currentIndex;
    const slide = state.slides[idx];

    els.counter.textContent = `${idx + 1} / ${total}`;
    els.category.textContent = slide.category || '';
    const pct = total <= 1 ? 100 : Math.round((idx / (total - 1)) * 100);
    els.progressFill.style.width = `${pct}%`;
    els.progressBar.setAttribute('aria-valuenow', String(pct));

    els.btnPrev.disabled = idx === 0;
    els.btnNext.disabled = idx === total - 1;

    buildToc();
  }

  function goTo(index) {
    if (index < 0 || index >= state.slides.length) return;
    state.currentIndex = index;
    state.answerVisible = {};
    renderSlide();
    updateChrome();
    closeToc();
    els.content.scrollTop = 0;
  }

  function nextSlide() {
    goTo(state.currentIndex + 1);
  }

  function prevSlide() {
    goTo(state.currentIndex - 1);
  }

  function restartPresentation() {
    state.quiz = { answers: {}, currentQ: 0, finished: false };
    goTo(0);
    showToast('Presentation restarted', 'info');
  }

  /* ---------- Render helpers ---------- */
  function renderClassPills(classes = []) {
    if (!classes.length) return '';
    return `
      <div class="flex flex-wrap gap-2 mt-3">
        ${classes.map(c => `
          <code class="px-2.5 py-1 rounded-lg text-xs font-mono bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300 border border-indigo-100 dark:border-indigo-900">${escapeHtml(c)}</code>
        `).join('')}
      </div>
    `;
  }

  function renderCodeBlock(code, id) {
    const safe = escapeHtml(code);
    return `
      <div class="code-reveal relative rounded-xl overflow-hidden border border-slate-700 bg-slate-900 shadow-lg">
        <div class="flex items-center justify-between px-3 py-2 bg-slate-800/80 border-b border-slate-700">
          <span class="text-[11px] uppercase tracking-wider text-slate-400">HTML</span>
          <button type="button" class="copy-btn inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-lg bg-slate-700 hover:bg-slate-600 text-slate-100 transition" data-copy="${id}" aria-label="Copy code">
            <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"/></svg>
            Copy Code
          </button>
        </div>
        <pre class="code-panel p-4 text-xs sm:text-sm text-emerald-300 overflow-x-auto leading-relaxed"><code id="code-${id}">${safe}</code></pre>
        <textarea class="sr-only" id="raw-${id}" readonly aria-hidden="true">${escapeHtml(code)}</textarea>
      </div>
    `;
  }

  function renderPreview(html) {
    return `
      <div class="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 p-4 sm:p-5 min-h-[88px] flex items-center justify-center overflow-auto">
        <div class="preview-root w-full">${html}</div>
      </div>
    `;
  }

  function renderExample(ex, idx, slideId) {
    const id = `s${slideId}-ex${idx}`;
    const classExplain = (ex.classExplanations || []).map(item => `
      <li class="flex gap-2 text-sm">
        <code class="shrink-0 font-mono text-indigo-600 dark:text-indigo-300">${escapeHtml(item.class)}</code>
        <span class="text-slate-600 dark:text-slate-300">= ${escapeHtml(item.meaning)}</span>
      </li>
    `).join('');

    return `
      <article class="rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden bg-white dark:bg-slate-900/40">
        <div class="px-4 py-3 border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60">
          <h4 class="font-semibold text-sm">${escapeHtml(ex.title || 'Example')}</h4>
          ${ex.explanation ? `<p class="text-xs text-slate-500 dark:text-slate-400 mt-1">${escapeHtml(ex.explanation)}</p>` : ''}
        </div>
        <div class="grid md:grid-cols-2 gap-0 divide-y md:divide-y-0 md:divide-x divide-slate-200 dark:divide-slate-700">
          <div class="p-3 sm:p-4">${renderCodeBlock(ex.code, id)}</div>
          <div class="p-3 sm:p-4">
            <p class="text-[11px] uppercase tracking-wider text-slate-400 mb-2">Live Preview</p>
            ${renderPreview(ex.code)}
          </div>
        </div>
        ${classExplain ? `
          <div class="px-4 py-3 border-t border-slate-200 dark:border-slate-700">
            <p class="text-xs font-semibold text-slate-500 mb-2">Class explanation</p>
            <ul class="space-y-1.5">${classExplain}</ul>
          </div>
        ` : ''}
      </article>
    `;
  }

  function renderMistake(mistake) {
    if (!mistake) return '';
    return `
      <div class="rounded-2xl border border-amber-200 dark:border-amber-900/50 bg-amber-50 dark:bg-amber-950/30 p-4 space-y-3">
        <h4 class="font-semibold text-amber-800 dark:text-amber-200 text-sm flex items-center gap-2">
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/></svg>
          Common Mistake
        </h4>
        <div class="grid sm:grid-cols-2 gap-3 text-sm">
          <div class="rounded-xl bg-rose-100 dark:bg-rose-950/40 p-3">
            <p class="text-xs font-semibold text-rose-700 dark:text-rose-300 mb-1">Wrong</p>
            <code class="font-mono text-rose-800 dark:text-rose-200">${escapeHtml(mistake.wrong)}</code>
          </div>
          <div class="rounded-xl bg-emerald-100 dark:bg-emerald-950/40 p-3">
            <p class="text-xs font-semibold text-emerald-700 dark:text-emerald-300 mb-1">Correct</p>
            <code class="font-mono text-emerald-800 dark:text-emerald-200">${escapeHtml(mistake.correct)}</code>
          </div>
        </div>
        <p class="text-sm text-amber-900/80 dark:text-amber-100/80">${escapeHtml(mistake.reason)}</p>
      </div>
    `;
  }

  function renderChallenge(slide) {
    if (!slide.challenge) return '';
    const key = `ch-${slide.id}`;
    const shown = state.answerVisible[key];
    return `
      <div class="rounded-2xl border border-indigo-200 dark:border-indigo-900/50 bg-gradient-to-br from-indigo-50 to-cyan-50 dark:from-indigo-950/40 dark:to-cyan-950/20 p-4 space-y-3">
        <h4 class="font-semibold text-indigo-800 dark:text-indigo-200 text-sm">Student Challenge</h4>
        <p class="text-sm text-slate-700 dark:text-slate-300">${escapeHtml(slide.challenge)}</p>
        ${slide.answer ? `
          <button type="button" class="show-answer-btn inline-flex items-center gap-2 text-sm font-semibold px-3 py-2 rounded-xl bg-indigo-600 text-white hover:bg-indigo-700 transition" data-answer-key="${key}" aria-expanded="${shown ? 'true' : 'false'}" aria-label="Show challenge answer">
            ${shown ? 'Hide Answer' : 'Show Answer'}
          </button>
          <div class="answer-box ${shown ? '' : 'hidden'} rounded-xl bg-white/80 dark:bg-slate-900/60 border border-indigo-100 dark:border-indigo-900 p-3" data-answer-panel="${key}">
            ${slide.answerCode ? renderCodeBlock(slide.answerCode, `ans-${slide.id}`) : ''}
            <p class="text-sm mt-2 text-slate-700 dark:text-slate-300">${escapeHtml(slide.answer)}</p>
          </div>
        ` : ''}
      </div>
    `;
  }

  function renderNote(note) {
    if (!note) return '';
    return `
      <div class="rounded-xl border border-cyan-200 dark:border-cyan-900/40 bg-cyan-50 dark:bg-cyan-950/30 px-4 py-3 text-sm text-cyan-900 dark:text-cyan-100">
        <strong class="font-semibold">Note:</strong> ${escapeHtml(note)}
      </div>
    `;
  }

  function renderVisualDemo(demo) {
    if (!demo) return '';
    if (demo.kind === 'palette') {
      return `
        <div class="space-y-2">
          <p class="text-xs font-semibold text-slate-500 uppercase tracking-wide">${escapeHtml(demo.title || 'Color Palette')}</p>
          <div class="grid grid-cols-5 sm:grid-cols-10 gap-2">
            ${(demo.items || []).map(item => `
              <div class="text-center">
                <div class="h-10 rounded-lg shadow-sm border border-black/5 ${escapeHtml(item.class)}" title="${escapeHtml(item.class)}"></div>
                <p class="text-[10px] mt-1 text-slate-500 truncate">${escapeHtml(item.label || item.class)}</p>
              </div>
            `).join('')}
          </div>
        </div>
      `;
    }
    if (demo.kind === 'sizes') {
      return `
        <div class="space-y-2 rounded-xl border border-slate-200 dark:border-slate-700 p-4 bg-slate-50 dark:bg-slate-800/40">
          ${(demo.items || []).map(item => `
            <p class="${escapeHtml(item.class)} text-slate-800 dark:text-slate-100 leading-tight">
              <span class="text-indigo-600 dark:text-indigo-300 font-mono text-xs mr-2">${escapeHtml(item.class)}</span>
              ${escapeHtml(item.text || 'Tailwind')}
            </p>
          `).join('')}
        </div>
      `;
    }
    if (demo.kind === 'weights') {
      return `
        <div class="space-y-1.5 rounded-xl border border-slate-200 dark:border-slate-700 p-4">
          ${(demo.items || []).map(item => `
            <p class="${escapeHtml(item.class)} text-lg">
              <span class="inline-block w-36 text-xs font-mono text-indigo-600 dark:text-indigo-300 font-normal">${escapeHtml(item.class)}</span>
              ${escapeHtml(item.text || 'Tailwind CSS')}
            </p>
          `).join('')}
        </div>
      `;
    }
    if (demo.kind === 'boxes') {
      return `
        <div class="flex flex-wrap items-end gap-3">
          ${(demo.items || []).map(item => `
            <div class="text-center">
              <div class="${escapeHtml(item.class)} ${escapeHtml(demo.boxClass || 'bg-indigo-500 text-white text-xs rounded')} inline-flex items-center justify-center">
                ${escapeHtml(item.label || '')}
              </div>
              <p class="text-[10px] mt-1 font-mono text-slate-500">${escapeHtml(item.class)}</p>
            </div>
          `).join('')}
        </div>
      `;
    }
    if (demo.kind === 'bars') {
      return `
        <div class="space-y-2">
          ${(demo.items || []).map(item => `
            <div>
              <p class="text-[10px] font-mono text-slate-500 mb-0.5">${escapeHtml(item.class)}</p>
              <div class="${escapeHtml(item.class)} ${escapeHtml(demo.barClass || 'h-8 bg-indigo-500 rounded-md')}"></div>
            </div>
          `).join('')}
        </div>
      `;
    }
    if (demo.kind === 'html') {
      return `<div class="rounded-xl border border-slate-200 dark:border-slate-700 p-4 bg-slate-50 dark:bg-slate-800/40 overflow-auto">${demo.html || ''}</div>`;
    }
    if (demo.kind === 'interactive-flex') {
      return `
        <div class="space-y-3" data-flex-demo>
          <div class="flex flex-wrap gap-2">
            ${(demo.controls || []).map(c => `
              <button type="button" class="flex-demo-btn px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 dark:bg-slate-800 hover:bg-indigo-100 dark:hover:bg-indigo-900 transition" data-flex-class="${escapeHtml(c.class)}" data-flex-target="${escapeHtml(c.target || 'direction')}">${escapeHtml(c.label)}</button>
            `).join('')}
          </div>
          <div id="flex-demo-box" class="flex gap-2 min-h-[120px] p-3 rounded-xl border-2 border-dashed border-indigo-300 dark:border-indigo-700 bg-indigo-50/50 dark:bg-indigo-950/30 ${escapeHtml(demo.baseClass || 'flex-row justify-start items-stretch')}">
            <div class="bg-indigo-500 text-white rounded-lg px-4 py-3 text-sm font-bold">A</div>
            <div class="bg-cyan-500 text-white rounded-lg px-4 py-3 text-sm font-bold">B</div>
            <div class="bg-purple-500 text-white rounded-lg px-4 py-3 text-sm font-bold">C</div>
          </div>
          <p class="text-xs text-slate-500">Riix buttons si aad u aragto Flexbox changes.</p>
        </div>
      `;
    }
    return '';
  }

  /* ---------- Slide type renderers ---------- */
  function renderCover(slide) {
    return `
      <div class="cover-glow h-full min-h-[420px] flex flex-col items-center justify-center text-center px-4 scale-in">
        <span class="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-indigo-100 text-indigo-700 dark:bg-indigo-900 dark:text-indigo-200 mb-4">
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 10V3L4 14h7v7l9-11h-7z"/></svg>
          ${escapeHtml(slide.category || 'Course')}
        </span>
        <h1 class="text-3xl sm:text-5xl lg:text-6xl font-black tracking-tight bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 bg-clip-text text-transparent mb-4">
          ${escapeHtml(slide.title)}
        </h1>
        <p class="text-base sm:text-xl text-slate-600 dark:text-slate-300 max-w-2xl mb-6">${escapeHtml(slide.subtitle || '')}</p>
        <p class="text-sm sm:text-base text-slate-500 dark:text-slate-400 max-w-xl">${escapeHtml(slide.explanation || '')}</p>
        <div class="mt-8 flex flex-wrap justify-center gap-3 text-xs text-slate-500">
          ${(slide.badges || []).map(b => `<span class="px-3 py-1.5 rounded-full bg-white/80 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">${escapeHtml(b)}</span>`).join('')}
        </div>
      </div>
    `;
  }

  function renderOverview(slide) {
    return `
      <div class="space-y-5 slide-from-left">
        <header>
          <p class="text-xs font-semibold uppercase tracking-wider text-indigo-500 mb-1">${escapeHtml(slide.category)}</p>
          <h2 class="text-2xl sm:text-3xl font-bold">${escapeHtml(slide.title)}</h2>
          ${slide.subtitle ? `<p class="text-slate-500 mt-1">${escapeHtml(slide.subtitle)}</p>` : ''}
        </header>
        <ul class="grid sm:grid-cols-2 gap-3">
          ${(slide.items || []).map((item, i) => `
            <li class="flex gap-3 rounded-2xl border border-slate-200 dark:border-slate-700 p-4 bg-slate-50 dark:bg-slate-800/40">
              <span class="shrink-0 w-8 h-8 rounded-xl bg-indigo-600 text-white text-sm font-bold flex items-center justify-center">${i + 1}</span>
              <div>
                <p class="font-semibold text-sm">${escapeHtml(item.title)}</p>
                <p class="text-xs text-slate-500 mt-0.5">${escapeHtml(item.text)}</p>
              </div>
            </li>
          `).join('')}
        </ul>
        ${slide.explanation ? `<p class="text-sm text-slate-600 dark:text-slate-300">${escapeHtml(slide.explanation)}</p>` : ''}
      </div>
    `;
  }

  function renderObjectives(slide) {
    return `
      <div class="space-y-5 fade-in">
        <header>
          <p class="text-xs font-semibold uppercase tracking-wider text-indigo-500 mb-1">${escapeHtml(slide.category)}</p>
          <h2 class="text-2xl sm:text-3xl font-bold">${escapeHtml(slide.title)}</h2>
        </header>
        <ol class="space-y-3">
          ${(slide.objectives || []).map((obj, i) => `
            <li class="flex gap-3 items-start rounded-xl border border-slate-200 dark:border-slate-700 p-3.5">
              <span class="mt-0.5 w-6 h-6 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-900 dark:text-emerald-300 text-xs font-bold flex items-center justify-center">${i + 1}</span>
              <p class="text-sm text-slate-700 dark:text-slate-200">${escapeHtml(obj)}</p>
            </li>
          `).join('')}
        </ol>
      </div>
    `;
  }

  function renderComparison(slide) {
    return `
      <div class="space-y-5">
        <header>
          <p class="text-xs font-semibold uppercase tracking-wider text-indigo-500 mb-1">${escapeHtml(slide.category)}</p>
          <h2 class="text-2xl sm:text-3xl font-bold">${escapeHtml(slide.title)}</h2>
          ${slide.definition ? `<p class="text-sm text-slate-600 dark:text-slate-300 mt-2">${escapeHtml(slide.definition)}</p>` : ''}
        </header>
        <div class="grid md:grid-cols-2 gap-4">
          <div class="rounded-2xl border border-slate-200 dark:border-slate-700 p-4">
            <h3 class="font-semibold text-rose-600 dark:text-rose-400 mb-3">${escapeHtml(slide.leftTitle || 'Traditional CSS')}</h3>
            ${slide.leftCode ? renderCodeBlock(slide.leftCode, `cmp-l-${slide.id}`) : ''}
            <ul class="mt-3 space-y-1 text-sm text-slate-600 dark:text-slate-300">
              ${(slide.leftPoints || []).map(p => `<li>• ${escapeHtml(p)}</li>`).join('')}
            </ul>
          </div>
          <div class="rounded-2xl border border-indigo-200 dark:border-indigo-800 p-4 bg-indigo-50/40 dark:bg-indigo-950/20">
            <h3 class="font-semibold text-indigo-600 dark:text-indigo-400 mb-3">${escapeHtml(slide.rightTitle || 'Tailwind CSS')}</h3>
            ${slide.rightCode ? renderCodeBlock(slide.rightCode, `cmp-r-${slide.id}`) : ''}
            <ul class="mt-3 space-y-1 text-sm text-slate-600 dark:text-slate-300">
              ${(slide.rightPoints || []).map(p => `<li>• ${escapeHtml(p)}</li>`).join('')}
            </ul>
          </div>
        </div>
      </div>
    `;
  }

  function renderLesson(slide) {
    return `
      <div class="space-y-5">
        <header>
          <p class="text-xs font-semibold uppercase tracking-wider text-indigo-500 mb-1">${escapeHtml(slide.category)}</p>
          <h2 class="text-2xl sm:text-3xl font-bold">${escapeHtml(slide.title)}</h2>
          ${slide.subtitle ? `<p class="text-slate-500 mt-1">${escapeHtml(slide.subtitle)}</p>` : ''}
        </header>

        ${slide.definition ? `
          <div class="rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 px-4 py-3">
            <p class="text-xs font-semibold text-slate-400 uppercase mb-1">Meaning</p>
            <p class="text-sm sm:text-base">${escapeHtml(slide.definition)}</p>
          </div>
        ` : ''}

        ${slide.syntax ? `
          <div>
            <p class="text-xs font-semibold text-slate-400 uppercase mb-1">Syntax</p>
            <code class="inline-block px-3 py-2 rounded-xl bg-slate-900 text-emerald-300 font-mono text-sm">${escapeHtml(slide.syntax)}</code>
          </div>
        ` : ''}

        ${slide.classes && slide.classes.length ? `
          <div>
            <p class="text-xs font-semibold text-slate-400 uppercase">Common classes</p>
            ${renderClassPills(slide.classes)}
          </div>
        ` : ''}

        ${slide.visualDemo ? renderVisualDemo(slide.visualDemo) : ''}

        ${(slide.examples || []).map((ex, i) => renderExample(ex, i, slide.id)).join('')}

        ${renderNote(slide.note)}
        ${renderMistake(slide.mistake)}
        ${renderChallenge(slide)}
      </div>
    `;
  }

  function renderComponent(slide) {
    return `
      <div class="space-y-5">
        <header>
          <p class="text-xs font-semibold uppercase tracking-wider text-indigo-500 mb-1">${escapeHtml(slide.category)}</p>
          <h2 class="text-2xl sm:text-3xl font-bold">${escapeHtml(slide.title)}</h2>
          ${slide.definition ? `<p class="text-sm text-slate-600 dark:text-slate-300 mt-2">${escapeHtml(slide.definition)}</p>` : ''}
        </header>
        ${(slide.examples || []).map((ex, i) => renderExample(ex, i, slide.id)).join('')}
        ${slide.interactiveHtml ? `
          <div class="rounded-2xl border border-slate-200 dark:border-slate-700 p-4" data-component-root>
            ${slide.interactiveHtml}
          </div>
        ` : ''}
        ${renderNote(slide.note)}
        ${renderChallenge(slide)}
      </div>
    `;
  }

  function renderProject(slide) {
    return `
      <div class="space-y-5">
        <header>
          <p class="text-xs font-semibold uppercase tracking-wider text-indigo-500 mb-1">${escapeHtml(slide.category)}</p>
          <h2 class="text-2xl sm:text-3xl font-bold">${escapeHtml(slide.title)}</h2>
          ${slide.definition ? `<p class="text-sm mt-2 text-slate-600 dark:text-slate-300">${escapeHtml(slide.definition)}</p>` : ''}
        </header>

        ${slide.requirements ? `
          <div class="rounded-2xl border border-slate-200 dark:border-slate-700 p-4">
            <h3 class="font-semibold text-sm mb-2">Requirements</h3>
            <ul class="grid sm:grid-cols-2 gap-2 text-sm">
              ${slide.requirements.map(r => `<li class="flex gap-2"><span class="text-emerald-500">✓</span>${escapeHtml(r)}</li>`).join('')}
            </ul>
          </div>
        ` : ''}

        ${slide.steps ? `
          <ol class="space-y-2">
            ${slide.steps.map((s, i) => `
              <li class="flex gap-3 text-sm rounded-xl border border-slate-200 dark:border-slate-700 p-3">
                <span class="font-bold text-indigo-600">${i + 1}.</span>
                <span>${escapeHtml(s)}</span>
              </li>
            `).join('')}
          </ol>
        ` : ''}

        ${(slide.examples || []).map((ex, i) => renderExample(ex, i, slide.id)).join('')}

        ${slide.studentCode ? `
          <div class="rounded-2xl border border-amber-200 dark:border-amber-900 p-4 bg-amber-50/50 dark:bg-amber-950/20 space-y-3">
            <h3 class="font-semibold text-sm text-amber-800 dark:text-amber-200">Student version — buuxi classes-ka maqan</h3>
            ${renderCodeBlock(slide.studentCode, `student-${slide.id}`)}
          </div>
        ` : ''}

        ${renderChallenge(slide)}
      </div>
    `;
  }

  function renderMistakes(slide) {
    return `
      <div class="space-y-5">
        <header>
          <p class="text-xs font-semibold uppercase tracking-wider text-indigo-500 mb-1">${escapeHtml(slide.category)}</p>
          <h2 class="text-2xl sm:text-3xl font-bold">${escapeHtml(slide.title)}</h2>
          ${slide.definition ? `<p class="text-sm mt-2">${escapeHtml(slide.definition)}</p>` : ''}
        </header>
        <div class="space-y-3">
          ${(slide.mistakes || []).map(m => renderMistake(m)).join('')}
        </div>
      </div>
    `;
  }

  function getQuizSlides() {
    return state.slides.filter(s => s.type === 'quiz');
  }

  function renderQuiz(slide) {
    /* Collect all quiz questions from quiz-type slides OR from a quiz bank on this slide */
    const questions = slide.questions || [];
    if (!questions.length) {
      return `<p class="text-sm text-rose-500">Quiz questions missing.</p>`;
    }

    const qIndex = state.quiz.currentQ;
    const finished = state.quiz.finished || qIndex >= questions.length;

    if (finished) {
      const total = questions.length;
      let correct = 0;
      questions.forEach((q, i) => {
        if (state.quiz.answers[i] === q.correct) correct += 1;
      });
      const pct = Math.round((correct / total) * 100);
      return `
        <div class="space-y-5 text-center max-w-lg mx-auto scale-in">
          <h2 class="text-2xl sm:text-3xl font-bold">${escapeHtml(slide.title || 'Quiz Results')}</h2>
          <div class="rounded-3xl border border-indigo-200 dark:border-indigo-800 bg-gradient-to-br from-indigo-50 to-purple-50 dark:from-indigo-950/40 dark:to-purple-950/30 p-8">
            <p class="text-5xl font-black text-indigo-600 dark:text-indigo-300">${pct}%</p>
            <p class="mt-2 text-slate-600 dark:text-slate-300">${correct} / ${total} sax ah</p>
            <p class="text-sm mt-3 text-slate-500">${pct >= 80 ? 'Aad u fiican! Tailwind waa kuu fudud.' : pct >= 50 ? 'Wanaagsan — dib u akhri topics-ka adag.' : 'Dib u bilow lesson-ka oo isku day mar kale.'}</p>
          </div>
          <button type="button" id="btn-restart-quiz" class="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-indigo-600 text-white font-semibold hover:bg-indigo-700 transition" aria-label="Restart quiz">
            Restart Quiz
          </button>
        </div>
      `;
    }

    const q = questions[qIndex];
    const selected = state.quiz.answers[qIndex];
    const answered = selected !== undefined;

    return `
      <div class="space-y-5 max-w-2xl mx-auto">
        <header class="flex items-start justify-between gap-3">
          <div>
            <p class="text-xs font-semibold uppercase tracking-wider text-indigo-500 mb-1">${escapeHtml(slide.category)}</p>
            <h2 class="text-xl sm:text-2xl font-bold">${escapeHtml(slide.title)}</h2>
          </div>
          <div class="text-right shrink-0">
            <p class="text-xs text-slate-500">Question</p>
            <p class="font-bold tabular-nums">${qIndex + 1} / ${questions.length}</p>
            <p class="text-xs text-slate-500 mt-1">Score: ${Object.keys(state.quiz.answers).filter(k => state.quiz.answers[k] === questions[Number(k)].correct).length}</p>
          </div>
        </header>

        <div class="rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-4">
          <p class="text-base sm:text-lg font-semibold">${escapeHtml(q.question)}</p>
          <div class="space-y-2" role="radiogroup" aria-label="Answer choices">
            ${q.choices.map((choice, ci) => {
              let cls = 'border-slate-200 dark:border-slate-700 hover:border-indigo-300 dark:hover:border-indigo-600';
              if (answered) {
                if (ci === q.correct) cls = 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 quiz-correct';
                else if (ci === selected) cls = 'border-rose-500 bg-rose-50 dark:bg-rose-950/40 quiz-incorrect';
                else cls = 'opacity-50 border-slate-200 dark:border-slate-700';
              } else if (selected === ci) {
                cls = 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/40';
              }
              return `
                <button type="button" class="quiz-choice w-full text-left rounded-xl border px-4 py-3 text-sm transition ${cls}" data-q="${qIndex}" data-choice="${ci}" ${answered ? 'disabled' : ''} aria-label="Choice ${String.fromCharCode(65 + ci)}: ${escapeHtml(choice)}">
                  <span class="font-bold text-indigo-600 dark:text-indigo-300 mr-2">${String.fromCharCode(65 + ci)}.</span>
                  ${escapeHtml(choice)}
                </button>
              `;
            }).join('')}
          </div>

          ${answered ? `
            <div class="rounded-xl px-4 py-3 text-sm ${selected === q.correct ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200' : 'bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200'}">
              <p class="font-semibold mb-1">${selected === q.correct ? 'Correct!' : 'Incorrect'}</p>
              <p>${escapeHtml(q.explanation)}</p>
            </div>
            <button type="button" id="btn-next-question" class="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 transition" aria-label="Next question">
              ${qIndex + 1 >= questions.length ? 'See Results' : 'Next Question'}
            </button>
          ` : ''}
        </div>
      </div>
    `;
  }

  function renderCheatsheet(slide) {
    const items = slide.cheatItems || [];
    const filter = state.cheatFilter.toLowerCase().trim();
    const filtered = filter
      ? items.filter(it =>
          it.class.toLowerCase().includes(filter) ||
          it.meaning.toLowerCase().includes(filter) ||
          (it.category || '').toLowerCase().includes(filter)
        )
      : items;

    const categories = [...new Set(items.map(i => i.category))];

    return `
      <div class="space-y-4">
        <header>
          <p class="text-xs font-semibold uppercase tracking-wider text-indigo-500 mb-1">${escapeHtml(slide.category)}</p>
          <h2 class="text-2xl sm:text-3xl font-bold">${escapeHtml(slide.title)}</h2>
          ${slide.definition ? `<p class="text-sm mt-1 text-slate-500">${escapeHtml(slide.definition)}</p>` : ''}
        </header>

        <div class="sticky top-0 z-10 bg-white/90 dark:bg-slate-900/90 backdrop-blur py-2">
          <label for="cheat-search" class="sr-only">Search cheat sheet</label>
          <input id="cheat-search" type="search" value="${escapeHtml(state.cheatFilter)}" placeholder="Search class, meaning, category..." class="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-800 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" aria-label="Search Tailwind cheat sheet" />
          <p class="text-xs text-slate-400 mt-1">${filtered.length} / ${items.length} classes · Categories: ${categories.length}</p>
        </div>

        <div class="grid sm:grid-cols-2 gap-2 max-h-[48vh] overflow-y-auto pr-1">
          ${filtered.map(it => `
            <div class="rounded-xl border border-slate-200 dark:border-slate-700 p-3 text-sm">
              <div class="flex items-start justify-between gap-2">
                <code class="font-mono text-indigo-600 dark:text-indigo-300 font-semibold">${escapeHtml(it.class)}</code>
                <span class="text-[10px] uppercase tracking-wide px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500">${escapeHtml(it.category)}</span>
              </div>
              <p class="text-xs text-slate-600 dark:text-slate-300 mt-1">${escapeHtml(it.meaning)}</p>
              ${it.example ? `<p class="text-[11px] font-mono text-slate-400 mt-1 truncate">${escapeHtml(it.example)}</p>` : ''}
            </div>
          `).join('') || '<p class="text-sm text-slate-500 col-span-2">Waxba lama helin.</p>'}
        </div>
      </div>
    `;
  }

  function renderClosing(slide) {
    return `
      <div class="cover-glow h-full min-h-[400px] flex flex-col items-center justify-center text-center px-4 space-y-5">
        <h2 class="text-3xl sm:text-5xl font-black bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 bg-clip-text text-transparent">${escapeHtml(slide.title)}</h2>
        <p class="text-base sm:text-lg text-slate-600 dark:text-slate-300 max-w-xl">${escapeHtml(slide.subtitle || '')}</p>
        <p class="text-sm text-slate-500 max-w-lg">${escapeHtml(slide.explanation || '')}</p>
        <ul class="text-left text-sm space-y-2 max-w-md mx-auto">
          ${(slide.items || []).map(i => `
            <li class="flex gap-2 items-start"><span class="text-emerald-500 mt-0.5">✓</span><span>${escapeHtml(typeof i === 'string' ? i : i.text || i.title)}</span></li>
          `).join('')}
        </ul>
        <button type="button" id="btn-restart-end" class="mt-4 inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-indigo-600 text-white font-semibold hover:bg-indigo-700 shadow-lg transition" aria-label="Restart presentation">
          Restart Presentation
        </button>
      </div>
    `;
  }

  function renderGeneric(slide) {
    return renderLesson(slide);
  }

  /* ---------- Main render ---------- */
  function renderSlide() {
    const slide = state.slides[state.currentIndex];
    if (!slide) {
      els.content.innerHTML = `<p class="text-rose-500">Slide not found.</p>`;
      return;
    }

    let html = '';
    switch (slide.type) {
      case 'cover':
        html = renderCover(slide);
        break;
      case 'overview':
        html = renderOverview(slide);
        break;
      case 'objectives':
        html = renderObjectives(slide);
        break;
      case 'comparison':
        html = renderComparison(slide);
        break;
      case 'lesson':
        html = renderLesson(slide);
        break;
      case 'component':
        html = renderComponent(slide);
        break;
      case 'project':
        html = renderProject(slide);
        break;
      case 'mistakes':
        html = renderMistakes(slide);
        break;
      case 'quiz':
        html = renderQuiz(slide);
        break;
      case 'cheatsheet':
        html = renderCheatsheet(slide);
        break;
      case 'closing':
        html = renderClosing(slide);
        break;
      default:
        html = renderGeneric(slide);
    }

    els.content.innerHTML = `<div class="slide-enter h-full">${html}</div>`;
    bindSlideEvents();
  }

  /* ---------- Event binding inside slides ---------- */
  function bindSlideEvents() {
    /* Copy buttons */
    $$('.copy-btn', els.content).forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-copy');
        const raw = $(`#raw-${id}`);
        const code = raw ? raw.value : ($('#code-' + id)?.textContent || '');
        copyText(code);
      });
    });

    /* Show answer */
    $$('.show-answer-btn', els.content).forEach(btn => {
      btn.addEventListener('click', () => {
        const key = btn.getAttribute('data-answer-key');
        state.answerVisible[key] = !state.answerVisible[key];
        renderSlide();
      });
    });

    /* Flex demo */
    $$('.flex-demo-btn', els.content).forEach(btn => {
      btn.addEventListener('click', () => {
        const box = $('#flex-demo-box', els.content);
        if (!box) return;
        const cls = btn.getAttribute('data-flex-class');
        const target = btn.getAttribute('data-flex-target');
        const groups = {
          direction: ['flex-row', 'flex-row-reverse', 'flex-col', 'flex-col-reverse'],
          justify: ['justify-start', 'justify-center', 'justify-end', 'justify-between', 'justify-around', 'justify-evenly'],
          items: ['items-start', 'items-center', 'items-end', 'items-stretch'],
          gap: ['gap-2', 'gap-4', 'gap-6', 'gap-8']
        };
        const group = groups[target] || [];
        group.forEach(g => box.classList.remove(g));
        box.classList.add(cls);
        $$('.flex-demo-btn', els.content).forEach(b => {
          if (b.getAttribute('data-flex-target') === target) {
            b.classList.remove('ring-2', 'ring-indigo-500', 'bg-indigo-100', 'dark:bg-indigo-900');
          }
        });
        btn.classList.add('ring-2', 'ring-indigo-500', 'bg-indigo-100', 'dark:bg-indigo-900');
      });
    });

    /* Quiz choices */
    $$('.quiz-choice', els.content).forEach(btn => {
      btn.addEventListener('click', () => {
        const q = Number(btn.getAttribute('data-q'));
        const choice = Number(btn.getAttribute('data-choice'));
        if (state.quiz.answers[q] !== undefined) return;
        state.quiz.answers[q] = choice;
        renderSlide();
      });
    });

    const nextQ = $('#btn-next-question', els.content);
    if (nextQ) {
      nextQ.addEventListener('click', () => {
        const slide = state.slides[state.currentIndex];
        const total = (slide.questions || []).length;
        if (state.quiz.currentQ + 1 >= total) {
          state.quiz.finished = true;
        } else {
          state.quiz.currentQ += 1;
        }
        renderSlide();
      });
    }

    const restartQuiz = $('#btn-restart-quiz', els.content);
    if (restartQuiz) {
      restartQuiz.addEventListener('click', () => {
        state.quiz = { answers: {}, currentQ: 0, finished: false };
        renderSlide();
      });
    }

    const restartEnd = $('#btn-restart-end', els.content);
    if (restartEnd) {
      restartEnd.addEventListener('click', restartPresentation);
    }

    /* Cheat sheet search */
    const search = $('#cheat-search', els.content);
    if (search) {
      search.addEventListener('input', (e) => {
        state.cheatFilter = e.target.value;
        const pos = search.selectionStart;
        renderSlide();
        const again = $('#cheat-search', els.content);
        if (again) {
          again.focus();
          again.setSelectionRange(pos, pos);
        }
      });
    }

    /* Mobile nav toggle inside component demos */
    const navToggle = $('#demo-nav-toggle', els.content);
    const navMenu = $('#demo-nav-menu', els.content);
    if (navToggle && navMenu) {
      navToggle.addEventListener('click', () => {
        navMenu.classList.toggle('hidden');
      });
    }

    /* Login form validation */
    const loginForm = $('#demo-login-form', els.content);
    if (loginForm) {
      loginForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const email = $('#demo-email', els.content);
        const pass = $('#demo-password', els.content);
        const msg = $('#demo-login-msg', els.content);
        if (!email.value.includes('@') || pass.value.length < 4) {
          msg.textContent = 'Email sax ah iyo password (ugu yaraan 4 xaraf) geli.';
          msg.className = 'text-sm text-rose-600 mt-2';
        } else {
          msg.textContent = 'Success! Form-ku wuu saxan yahay.';
          msg.className = 'text-sm text-emerald-600 mt-2';
        }
      });
    }

    /* Alert close buttons */
    $$('[data-alert-close]', els.content).forEach(btn => {
      btn.addEventListener('click', () => {
        btn.closest('[data-alert]')?.remove();
      });
    });
  }

  /* ---------- Print summary ---------- */
  function buildPrintSummary() {
    const lessons = state.slides.filter(s => s.type === 'lesson' || s.type === 'component');
    els.printSummary.innerHTML = `
      <h1 class="text-3xl font-bold mb-2">${escapeHtml(state.course?.title || '')}</h1>
      <p class="mb-6 text-slate-600">${escapeHtml(state.course?.subtitle || '')}</p>
      ${lessons.map(s => `
        <section class="mb-6 break-inside-avoid">
          <h2 class="text-xl font-bold">${escapeHtml(s.title)}</h2>
          <p class="text-sm text-slate-500 mb-1">${escapeHtml(s.category || '')}</p>
          ${s.definition ? `<p class="mb-2">${escapeHtml(s.definition)}</p>` : ''}
          ${s.syntax ? `<p><strong>Syntax:</strong> <code>${escapeHtml(s.syntax)}</code></p>` : ''}
          ${s.classes ? `<p class="text-sm mt-1"><strong>Classes:</strong> ${s.classes.map(escapeHtml).join(', ')}</p>` : ''}
        </section>
      `).join('')}
    `;
  }

  /* ---------- Global events ---------- */
  function bindGlobalEvents() {
    els.btnPrev.addEventListener('click', prevSlide);
    els.btnNext.addEventListener('click', nextSlide);
    els.btnTheme.addEventListener('click', toggleTheme);
    els.btnRestart.addEventListener('click', restartPresentation);
    els.btnToc.addEventListener('click', openToc);
    els.btnTocClose.addEventListener('click', closeToc);
    els.tocOverlay.addEventListener('click', closeToc);

    els.btnFullscreen.addEventListener('click', async () => {
      try {
        if (!document.fullscreenElement) {
          await document.documentElement.requestFullscreen();
        } else {
          await document.exitFullscreen();
        }
      } catch {
        showToast('Fullscreen not available', 'error');
      }
    });

    els.btnPrint?.addEventListener('click', () => {
      buildPrintSummary();
      window.print();
    });

    els.tocList.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-goto]');
      if (!btn) return;
      goTo(Number(btn.getAttribute('data-goto')));
    });

    document.addEventListener('keydown', (e) => {
      const tag = e.target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || e.target.isContentEditable) return;

      switch (e.key) {
        case 'ArrowRight':
        case ' ':
          e.preventDefault();
          nextSlide();
          break;
        case 'ArrowLeft':
          e.preventDefault();
          prevSlide();
          break;
        case 'Home':
          e.preventDefault();
          goTo(0);
          break;
        case 'End':
          e.preventDefault();
          goTo(state.slides.length - 1);
          break;
        case 'Escape':
          closeToc();
          break;
        default:
          break;
      }
    });
  }

  /* ---------- Init ---------- */
  async function loadSlides() {
    if (isFileProtocol()) {
      els.fileWarn.classList.remove('hidden');
      els.content.innerHTML = `
        <div class="text-center p-8 space-y-3">
          <p class="font-semibold text-amber-600">Live Server ayaa loo baahan yahay</p>
          <p class="text-sm text-slate-500">Right-click index.html → Open with Live Server</p>
        </div>
      `;
      return;
    }

    try {
      const res = await fetch('data/slides.json', { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (!data.slides || !Array.isArray(data.slides) || !data.slides.length) {
        throw new Error('slides array empty');
      }
      state.course = data.course || {};
      state.slides = data.slides;
      if (els.courseTitle && state.course.title) {
        els.courseTitle.textContent = state.course.title;
      }
      bindGlobalEvents();
      goTo(0);
    } catch (err) {
      console.error(err);
      els.content.innerHTML = `
        <div class="max-w-md mx-auto text-center space-y-3 p-6">
          <div class="mx-auto w-12 h-12 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center">
            <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg>
          </div>
          <h2 class="text-lg font-bold">Slides JSON lama soo gelin karin</h2>
          <p class="text-sm text-slate-500">Hubi in <code class="px-1 rounded bg-slate-100 dark:bg-slate-800">data/slides.json</code> jiro oo Live Server ku furan yahay.</p>
          <p class="text-xs text-slate-400">${escapeHtml(err.message)}</p>
        </div>
      `;
    }
  }

  initTheme();
  loadSlides();
})();
