/* ============================================================
   LUMICHROME — Color Reference Reader & Quick-Info Popover
   Handles [data-term] info buttons and #page-knowledge articles.
   ============================================================ */

import { escapeHtml } from './export.js';
import { KNOWLEDGE_ARTICLES, getKnowledgeArticle } from './knowledge-data.js';

function formatInline(text) {
  let out = escapeHtml(text);
  out = out.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  out = out.replace(/`([^`]+)`/g, '<code>$1</code>');
  return out;
}

function renderArticleBody(bodyStr = '') {
  const lines = String(bodyStr).replace(/\r\n/g, '\n').split('\n');
  const html = [];
  let inList = false;
  let inCode = false;
  let codeLines = [];

  const closeList = () => {
    if (inList) {
      html.push('</ul>');
      inList = false;
    }
  };

  for (const raw of lines) {
    const line = raw.trim();

    if (line.startsWith('```')) {
      closeList();
      const inline = line.slice(3);
      if (!inCode && inline.endsWith('```') && inline.length > 3) {
        html.push(`<pre class="know-formula"><code>${escapeHtml(inline.slice(0, -3).trim())}</code></pre>`);
        continue;
      }
      if (!inCode) {
        inCode = true;
        codeLines = inline ? [inline] : [];
      } else {
        html.push(`<pre class="know-formula"><code>${escapeHtml(codeLines.join('\n'))}</code></pre>`);
        inCode = false;
        codeLines = [];
      }
      continue;
    }

    if (inCode) {
      codeLines.push(raw);
      continue;
    }

    if (!line) {
      closeList();
      continue;
    }

    if (line.startsWith('## ')) {
      closeList();
      html.push(`<h3 class="know-h2">${formatInline(line.slice(3))}</h3>`);
    } else if (line.startsWith('### ')) {
      closeList();
      html.push(`<h4 class="know-h3">${formatInline(line.slice(4))}</h4>`);
    } else if (line.startsWith('> ')) {
      closeList();
      html.push(`<aside class="know-callout">${formatInline(line.slice(2))}</aside>`);
    } else if (line.startsWith('- ')) {
      if (!inList) {
        html.push('<ul class="know-list">');
        inList = true;
      }
      html.push(`<li>${formatInline(line.slice(2))}</li>`);
    } else {
      closeList();
      html.push(`<p>${formatInline(line)}</p>`);
    }
  }
  closeList();
  return html.join('');
}

export function initKnowledgeBase() {
  const indexEl = document.getElementById('knowledgeIndex');
  const articleEl = document.getElementById('knowledgeArticle');
  const popover = document.getElementById('termPopover');
  let activeId = KNOWLEDGE_ARTICLES[0].id;

  function renderArticle(id) {
    const art = getKnowledgeArticle(id);
    activeId = art.id;

    if (indexEl) {
      indexEl.innerHTML = KNOWLEDGE_ARTICLES.map(item => `
        <button type="button" class="know-nav-btn${item.id === activeId ? ' active' : ''}" data-know-id="${escapeHtml(item.id)}">
          <span>${escapeHtml(item.category)}</span>
          <strong>${escapeHtml(item.shortTitle)}</strong>
        </button>
      `).join('');
      indexEl.querySelectorAll('[data-know-id]').forEach(btn => {
        btn.addEventListener('click', () => {
          location.hash = `#knowledge?topic=${encodeURIComponent(btn.dataset.knowId)}`;
        });
      });
    }

    if (articleEl) {
      articleEl.innerHTML = `
        <article class="know-article-doc">
          <header class="know-doc-head">
            <div class="know-doc-meta">
              <span class="micro-label">${escapeHtml(art.category)}</span>
              <span class="micro-label">${escapeHtml(art.readTime)}</span>
            </div>
            <h2>${escapeHtml(art.title)}</h2>
            <p class="know-doc-lead">${escapeHtml(art.lead)}</p>
            <div class="know-doc-actions">
              <a class="button button-dark" href="${escapeHtml(art.toolRoute)}">${escapeHtml(art.toolLabel)}</a>
            </div>
          </header>

          <div class="know-doc-body">
            ${art.body ? renderArticleBody(art.body) : ''}
          </div>
        </article>
      `;
    }
  }

  function closePopover() {
    if (!popover) return;
    popover.classList.add('hidden');
  }

  function openTermPopover(termId, triggerEl) {
    if (!popover) return;
    const art = getKnowledgeArticle(termId);
    popover.innerHTML = `
      <div class="term-pop-head">
        <span class="micro-label">${escapeHtml(art.category)}</span>
        <button type="button" class="term-pop-close" aria-label="Close">×</button>
      </div>
      <strong>${escapeHtml(art.shortTitle)}</strong>
      <p>${escapeHtml(art.summary)}</p>
      <div class="term-pop-actions">
        <a class="button button-dark term-pop-learn" href="#knowledge?topic=${encodeURIComponent(art.id)}">Learn more →</a>
      </div>
    `;
    popover.classList.remove('hidden');

    const rect = triggerEl.getBoundingClientRect();
    const left = Math.min(window.innerWidth - 336, Math.max(12, rect.left));
    const top = Math.min(window.innerHeight - 230, rect.bottom + 8);
    popover.style.left = `${left}px`;
    popover.style.top = `${top}px`;

    popover.querySelector('.term-pop-close')?.addEventListener('click', closePopover);
    popover.querySelector('.term-pop-learn')?.addEventListener('click', closePopover);
  }

  document.addEventListener('click', e => {
    const btn = e.target.closest('[data-term]');
    if (btn) {
      e.preventDefault();
      e.stopPropagation();
      openTermPopover(btn.dataset.term, btn);
      return;
    }
    if (popover && !popover.classList.contains('hidden') && !popover.contains(e.target)) {
      closePopover();
    }
  });

  function restoreFromHash(hashStr) {
    const idx = String(hashStr || '').indexOf('?');
    let topic = KNOWLEDGE_ARTICLES[0].id;
    if (idx !== -1) {
      const q = new URLSearchParams(hashStr.slice(idx + 1));
      if (q.get('topic')) topic = q.get('topic');
    }
    renderArticle(topic);
  }

  renderArticle(activeId);
  return { renderArticle, restoreFromHash };
}
