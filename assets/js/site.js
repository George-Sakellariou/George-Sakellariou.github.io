/* gsakellariou.dev · shared behaviour (homepage + architecture pages) */
(() => {
    'use strict';

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const $ = (sel, root = document) => root.querySelector(sel);
    const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

    /* ---------- Navigation ---------- */
    const nav = $('.nav');
    const toggle = $('.nav-toggle');

    if (nav) {
        const onScroll = () => nav.classList.toggle('scrolled', window.scrollY > 24);
        onScroll();
        window.addEventListener('scroll', onScroll, { passive: true });
    }

    if (nav && toggle) {
        const setOpen = (open) => {
            nav.classList.toggle('open', open);
            toggle.setAttribute('aria-expanded', String(open));
            toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
        };
        toggle.addEventListener('click', () => setOpen(!nav.classList.contains('open')));
        $$('.mobile-menu a').forEach((a) => a.addEventListener('click', () => setOpen(false)));
        document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setOpen(false); });
        document.addEventListener('click', (e) => { if (!nav.contains(e.target)) setOpen(false); });
    }

    /* ---------- Active section in the nav ---------- */
    const navLinks = $$('.nav-links a[href^="#"]');
    if (navLinks.length && 'IntersectionObserver' in window) {
        const byId = new Map(navLinks.map((a) => [a.getAttribute('href').slice(1), a]));
        const spy = new IntersectionObserver((entries) => {
            entries.forEach((entry) => {
                if (!entry.isIntersecting) return;
                navLinks.forEach((a) => a.classList.remove('active'));
                const link = byId.get(entry.target.id);
                if (link) link.classList.add('active');
            });
        }, { rootMargin: '-45% 0px -50% 0px' });
        byId.forEach((_, id) => { const el = document.getElementById(id); if (el) spy.observe(el); });
    }

    /* ---------- Reveal on scroll ---------- */
    const revealables = $$('.reveal');
    if (!('IntersectionObserver' in window) || reduceMotion) {
        revealables.forEach((el) => el.classList.add('in'));
    } else {
        // Stagger siblings that share a parent
        const groups = new Map();
        revealables.forEach((el) => {
            const list = groups.get(el.parentElement) || [];
            list.push(el);
            groups.set(el.parentElement, list);
        });
        groups.forEach((list) => list.forEach((el, i) => el.style.setProperty('--d', `${Math.min(i, 6) * 0.07}s`)));

        const io = new IntersectionObserver((entries) => {
            entries.forEach((entry) => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('in');
                    io.unobserve(entry.target);
                }
            });
        }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
        revealables.forEach((el) => io.observe(el));
    }

    /* ---------- Spotlight hover ---------- */
    $$('.spot').forEach((el) => {
        el.addEventListener('pointermove', (e) => {
            const r = el.getBoundingClientRect();
            el.style.setProperty('--mx', `${e.clientX - r.left}px`);
            el.style.setProperty('--my', `${e.clientY - r.top}px`);
        });
    });

    /* ---------- Count-up numbers ---------- */
    const counters = $$('[data-count]');
    if (counters.length && !reduceMotion && 'IntersectionObserver' in window) {
        const run = (el) => {
            const target = Number(el.dataset.count);
            const start = performance.now();
            const dur = 1100;
            const tick = (now) => {
                const p = Math.min((now - start) / dur, 1);
                el.textContent = String(Math.round(target * (1 - Math.pow(1 - p, 3))));
                if (p < 1) requestAnimationFrame(tick);
            };
            requestAnimationFrame(tick);
        };
        const co = new IntersectionObserver((entries) => {
            entries.forEach((entry) => {
                if (entry.isIntersecting) { run(entry.target); co.unobserve(entry.target); }
            });
        }, { threshold: 0.6 });
        counters.forEach((el) => co.observe(el));
    }

    /* ---------- Agent trace animation ---------- */
    const trace = $('.trace');
    if (trace && !reduceMotion) {
        const lines = $$('.t-line', trace);
        let timers = [];
        let playing = false;

        const clear = () => { timers.forEach(clearTimeout); timers = []; };
        const play = () => {
            clear();
            playing = true;
            trace.classList.add('is-playing');
            lines.forEach((l) => l.classList.remove('on'));
            lines.forEach((l, i) => timers.push(setTimeout(() => l.classList.add('on'), 350 + i * 850)));
            timers.push(setTimeout(play, 350 + lines.length * 850 + 4200));
        };
        const stop = () => {
            clear();
            playing = false;
            lines.forEach((l) => l.classList.add('on'));
        };

        if ('IntersectionObserver' in window) {
            new IntersectionObserver((entries) => {
                entries.forEach((entry) => {
                    if (entry.isIntersecting && !playing) play();
                    else if (!entry.isIntersecting && playing) stop();
                });
            }, { threshold: 0.3 }).observe(trace);
        } else {
            play();
        }
    }

    /* ---------- Copy email ---------- */
    const toast = $('.toast');
    const showToast = (msg) => {
        if (!toast) return;
        toast.textContent = msg;
        toast.classList.add('show');
        clearTimeout(showToast.t);
        showToast.t = setTimeout(() => toast.classList.remove('show'), 2200);
    };
    $$('.copy-email').forEach((btn) => {
        btn.addEventListener('click', async () => {
            const email = btn.dataset.email;
            try {
                await navigator.clipboard.writeText(email);
                showToast('Email copied to clipboard');
                const label = $('span', btn);
                if (label) { label.textContent = 'Copied'; setTimeout(() => { label.textContent = 'Copy'; }, 2000); }
            } catch {
                window.location.href = `mailto:${email}`;
            }
        });
    });

    /* ---------- Current year ---------- */
    $$('[data-year]').forEach((el) => { el.textContent = String(new Date().getFullYear()); });
})();
