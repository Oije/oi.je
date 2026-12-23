(() => {
  'use strict';

  const STORAGE_KEY = 'winNowClaim';
  const MOTION_STORAGE_KEY = 'winNowMotionPaused';
  const DEFAULT_WINNER_NAME = 'LUCKY WINNER';
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let motionPaused = false;
  let activeToast = null;

  try {
    motionPaused = window.sessionStorage.getItem(MOTION_STORAGE_KEY) === 'true';
  } catch (_err) {
    // Ignore storage errors in restricted browsing modes.
  }

  if (motionPaused) {
    document.body.classList.add('is-motion-paused');
  }

  function initMotionToggle() {
    const button = document.querySelector('[data-motion-toggle]');
    if (!button) return;

    function syncLabel() {
      button.textContent = motionPaused ? '▶ Play' : '⏸ Pause';
    }

    syncLabel();

    button.addEventListener('click', () => {
      motionPaused = !motionPaused;
      document.body.classList.toggle('is-motion-paused', motionPaused);
      syncLabel();

      try {
        window.sessionStorage.setItem(MOTION_STORAGE_KEY, String(motionPaused));
      } catch (_err) {
        // Ignore storage errors in restricted browsing modes.
      }

      if (motionPaused) {
        if (activeToast) activeToast.classList.remove('is-visible');
      } else {
        const snowLayer = document.querySelector('.snow-layer');
        if (snowLayer && !snowLayer.hasChildNodes()) initSnow();
        if (document.body.dataset.page === 'confirmed') {
          const confettiLayer = document.querySelector('.confetti-layer');
          if (confettiLayer && !confettiLayer.hasChildNodes()) launchConfetti();
        }
      }
    });
  }

  function initSnow() {
    if (prefersReducedMotion || motionPaused) return;
    const layer = document.querySelector('.snow-layer');
    if (!layer) return;

    const glyphs = ['❄️', '🎁', '🎄', '✨', '❄️', '❄️'];
    const fragment = document.createDocumentFragment();

    for (let i = 0; i < 18; i += 1) {
      const flake = document.createElement('span');
      flake.className = 'snowflake';
      flake.textContent = glyphs[i % glyphs.length];
      flake.setAttribute('aria-hidden', 'true');
      flake.style.left = `${(i * 5.7 + Math.random() * 4) % 98}%`;
      flake.style.fontSize = `${0.9 + Math.random() * 1.1}rem`;
      flake.style.animationDuration = `${8 + Math.random() * 10}s`;
      flake.style.animationDelay = `${-Math.random() * 14}s`;
      fragment.appendChild(flake);
    }

    layer.appendChild(fragment);
  }

  function formatTime(totalSeconds) {
    const mins = String(Math.floor(totalSeconds / 60)).padStart(2, '0');
    const secs = String(totalSeconds % 60).padStart(2, '0');
    return `${mins}:${secs}`;
  }

  function initCountdown() {
    const targets = document.querySelectorAll('[data-countdown]');
    if (!targets.length) return;

    let remaining = 4 * 60 + 59;
    targets.forEach((el) => {
      el.textContent = formatTime(remaining);
    });

    window.setInterval(() => {
      remaining = remaining > 0 ? remaining - 1 : 59;
      const formatted = formatTime(remaining);
      targets.forEach((el) => {
        el.textContent = formatted;
      });
    }, 1000);
  }

  function initToasts() {
    const page = document.body.dataset.page;
    if (page !== 'landing' && page !== 'claim') return;

    const messages = [
      '🎉 Lucas from Munich just claimed Gift #87!',
      '🎁 Chloe from London just claimed Gift #86!',
      '🔥 Mateo from Madrid just claimed Gift #85!',
      '🎄 Hannah from Amsterdam just claimed Gift #84!',
      '⚡ Noah from Berlin just claimed Gift #83!',
    ];

    const toast = document.createElement('div');
    toast.className = 'winner-toast';
    toast.setAttribute('aria-live', 'off');
    toast.setAttribute('role', 'presentation');
    document.body.appendChild(toast);
    activeToast = toast;

    let index = 0;

    function showNext() {
      if (motionPaused) return;
      toast.textContent = messages[index % messages.length];
      toast.classList.add('is-visible');
      index += 1;

      window.setTimeout(() => {
        toast.classList.remove('is-visible');
      }, 3500);
    }

    window.setTimeout(() => {
      showNext();
      window.setInterval(showNext, 7000);
    }, 1800);
  }

  function initValidationAria(form) {
    const linkError = (el, shown) => {
      const errorId = el.dataset.error;
      if (!errorId) return;
      const ids = (el.getAttribute('aria-describedby') || '')
        .split(/\s+/)
        .filter((id) => id && id !== errorId);
      if (shown) ids.push(errorId);
      if (ids.length) el.setAttribute('aria-describedby', ids.join(' '));
      else el.removeAttribute('aria-describedby');
    };

    const announcer = document.createElement('div');
    announcer.setAttribute('aria-live', 'polite');
    announcer.classList.add('visually-hidden');
    document.body.append(announcer);
    let announceTimer;
    let announcedField;

    const spokenText = (node) => {
      const copy = node.cloneNode(true);
      copy.querySelectorAll('[aria-hidden="true"]').forEach((n) => n.remove());
      copy.querySelectorAll('[role="img"][aria-label]').forEach((n) => {
        n.replaceWith(`${n.getAttribute('aria-label')}: `);
      });
      return copy.textContent.replace(/\s+/g, ' ').trim();
    };

    const announceError = (el) => {
      const error = document.getElementById(el.dataset.error);
      if (!error) return;
      const label = el.labels?.[0] ? `${spokenText(el.labels[0])}: ` : '';
      window.clearTimeout(announceTimer);
      announcer.textContent = '';
      announcedField = el;
      announceTimer = window.setTimeout(() => {
        announcer.textContent = label + spokenText(error);
      }, 500);
    };

    const flagged = new WeakSet();
    const announced = new WeakSet();
    const syncAria = (el, announce = false) => {
      if (!el.matches?.('input, select, textarea')) return;
      const invalid = el.matches(':user-invalid');
      if (invalid) {
        if (announce && !announced.has(el)) {
          announceError(el);
          announced.add(el);
        }
        el.setAttribute('aria-invalid', 'true');
        linkError(el, true);
        flagged.add(el);
      } else if (flagged.has(el) || el.getAttribute('aria-invalid') !== 'true') {
        el.setAttribute('aria-invalid', 'false');
        linkError(el, false);
        flagged.delete(el);
        announced.delete(el);
        if (announcedField === el) {
          window.clearTimeout(announceTimer);
          announcer.textContent = '';
        }
      }
    };

    form.querySelectorAll('input, select, textarea').forEach((el) => syncAria(el));

    form.addEventListener('blur', (e) => syncAria(e.target, true), true);
    form.addEventListener('input', (e) => {
      if (e.target.hasAttribute('aria-invalid')) syncAria(e.target);
    });
    form.addEventListener('change', (e) => syncAria(e.target, true), true);
    form.addEventListener('invalid', (e) => {
      announced.add(e.target);
      syncAria(e.target);
    }, true);
    form.addEventListener('reset', (e) => {
      window.setTimeout(() => [...e.target.elements].forEach((el) => syncAria(el)));
    }, true);

    return syncAria;
  }

  function initClaimForm() {
    const form = document.getElementById('claim-form');
    if (!form) return;

    const nameInput = document.getElementById('name');
    const emailInput = document.getElementById('email');
    const submitBtn = form.querySelector('button[type="submit"]');
    if (!nameInput || !emailInput) return;

    const syncAria = initValidationAria(form);

    nameInput.addEventListener('input', () => {
      nameInput.setCustomValidity('');
      syncAria(nameInput);
    });

    form.addEventListener('submit', (event) => {
      const trimmedName = nameInput.value.trim();
      const trimmedEmail = emailInput.value.trim();

      if (!trimmedName) {
        event.preventDefault();
        nameInput.setCustomValidity('Please enter your name.');
        nameInput.reportValidity();
        nameInput.focus();
        syncAria(nameInput);
        return;
      }

      nameInput.setCustomValidity('');

      if (!emailInput.checkValidity() || !trimmedEmail) {
        event.preventDefault();
        emailInput.reportValidity();
        emailInput.focus();
        syncAria(emailInput);
        return;
      }

      event.preventDefault();
      if (submitBtn) submitBtn.disabled = true;

      try {
        window.sessionStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({ name: trimmedName, email: trimmedEmail })
        );
      } catch (_err) {
        // Ignore storage errors in restricted browsing modes.
      }

      window.location.href = `confirmed.html?name=${encodeURIComponent(trimmedName)}`;
    });
  }

  function readWinnerName() {
    const params = new URLSearchParams(window.location.search);
    const fromQuery = params.get('name');
    if (fromQuery && fromQuery.trim()) {
      return fromQuery.trim().slice(0, 80);
    }

    try {
      const raw = window.sessionStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed.name === 'string' && parsed.name.trim()) {
          return parsed.name.trim().slice(0, 80);
        }
      }
    } catch (_err) {
      // Ignore storage errors and fall back to default name.
    }

    return DEFAULT_WINNER_NAME;
  }

  function launchConfetti() {
    if (prefersReducedMotion || motionPaused) return;
    const layer = document.querySelector('.confetti-layer');
    if (!layer) return;

    const colors = ['#ffe600', '#00e5ff', '#ff007f', '#39ff14', '#ff1e27', '#ffffff'];
    const fragment = document.createDocumentFragment();

    for (let i = 0; i < 60; i += 1) {
      const piece = document.createElement('span');
      piece.className = 'confetti-piece';
      piece.style.left = `${Math.random() * 100}%`;
      piece.style.backgroundColor = colors[i % colors.length];
      piece.style.width = `${8 + Math.random() * 8}px`;
      piece.style.height = `${12 + Math.random() * 10}px`;
      piece.style.animationDuration = `${2.6 + Math.random() * 2.4}s`;
      piece.style.animationDelay = `${Math.random() * 0.8}s`;
      piece.style.setProperty('--drift-x', `${(Math.random() - 0.5) * 220}px`);
      piece.style.setProperty('--spin-z', `${360 + Math.random() * 720}deg`);
      fragment.appendChild(piece);
    }

    layer.appendChild(fragment);
  }

  function initConfirmation() {
    if (document.body.dataset.page !== 'confirmed') return;

    const winnerName = readWinnerName();
    document.querySelectorAll('[data-winner-name]').forEach((el) => {
      el.textContent = winnerName;
    });

    document.title = `YOU MADE IT, ${winnerName}! | MrBeast Christmas Giveaway`;
    launchConfetti();
  }

  initMotionToggle();
  initSnow();
  initCountdown();
  initToasts();
  initClaimForm();
  initConfirmation();
})();
