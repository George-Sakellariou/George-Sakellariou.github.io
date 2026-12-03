/* gsakellariou.dev · interactive architecture demos
   A small, dependency-free engine shared by every demo: a pipeline of components,
   scenarios made of timed steps, a live trace, metrics and optional human decisions.
   Every scenario is simulated in the browser; nothing calls a real system. */
(() => {
    'use strict';

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const CANCELLED = Symbol('cancelled');

    const FORMAT = {
        ms: (v) => (v >= 1000 ? `${(v / 1000).toFixed(2)} s` : `${Math.round(v)} ms`),
        eur: (v) => `€${v < 0.1 ? v.toFixed(4) : v.toFixed(2)}`,
        int: (v) => Math.round(v).toLocaleString('en-GB'),
        text: (v) => String(v),
    };

    const STATUS = {
        ok: 'Completed',
        warn: 'Completed with a warning',
        review: 'Sent to review',
        abstain: 'Declined to answer',
        blocked: 'Blocked',
        rejected: 'Rejected',
    };

    const el = (tag, cls, html) => {
        const node = document.createElement(tag);
        if (cls) node.className = cls;
        if (html != null) node.innerHTML = html;
        return node;
    };

    const button = (cls, html) => {
        const b = el('button', cls, html);
        b.type = 'button';
        return b;
    };

    function mount(target, config) {
        const root = typeof target === 'string' ? document.querySelector(target) : target;
        if (!root) return;

        const state = { run: 0, speed: 1, scenario: null, metrics: {}, cancelPending: null };
        const nodes = new Map();

        /* ---------- Layout ---------- */
        root.classList.add('demo-app');
        root.innerHTML = '';

        const side = el('aside', 'demo-side');
        side.append(el('h2', 'demo-side-title', 'Scenarios'));
        const list = el('div', 'demo-scenarios');
        side.append(list, el('p', 'demo-side-note', config.note || 'Every scenario is simulated in your browser. No real systems or data are involved.'));

        const stage = el('section', 'demo-stage');
        stage.setAttribute('aria-label', 'Demo');

        const prompt = el('div', 'demo-prompt');
        const promptText = el('div', 'demo-prompt-text', '<span class="demo-prompt-hint">Choose a scenario to run it.</span>');
        const controls = el('div', 'demo-controls');
        const speedBtn = button('btn btn-sm btn-ghost', 'Speed 1×');
        const replayBtn = button('btn btn-sm btn-ink', '↻ Replay');
        replayBtn.disabled = true;
        controls.append(speedBtn, replayBtn);
        prompt.append(promptText, controls);

        const pipeline = el('div', 'demo-pipeline');
        const links = [];
        config.columns.forEach((col, i) => {
            if (i) {
                const link = el('div', 'dp-link', '<i></i>');
                link.setAttribute('aria-hidden', 'true');
                links.push(link);
                pipeline.append(link);
            }
            const column = el('div', 'dp-col');
            column.append(el('span', 'dp-col-label', col.label));
            col.nodes.forEach((n) => {
                const b = button('dp-node', `<span class="dp-icon" aria-hidden="true">${n.icon || '•'}</span><span class="dp-text"><span class="dp-label">${n.label}</span>${n.sub ? `<span class="dp-sub">${n.sub}</span>` : ''}</span><span class="dp-badge" aria-hidden="true"></span>`);
                b.dataset.state = 'idle';
                b.setAttribute('aria-label', `${n.label}: show details`);
                b.addEventListener('click', () => showDetail(n));
                nodes.set(n.id, { el: b, col: i, def: n });
                column.append(b);
            });
            pipeline.append(column);
        });

        const detail = el('div', 'demo-detail', '<p class="demo-detail-hint">Select any component above to see what it does and the technology behind it.</p>');
        detail.setAttribute('aria-live', 'polite');

        const lower = el('div', 'demo-lower');
        const traceBox = el('div', 'demo-trace');
        const traceHead = el('div', 'demo-panel-head', '<span>Live trace</span>');
        const status = el('span', 'demo-status', 'Idle');
        status.dataset.status = 'idle';
        traceHead.append(status);
        const trace = el('ol', 'demo-trace-body');
        trace.setAttribute('aria-live', 'polite');
        trace.setAttribute('aria-label', 'Trace of the current run');
        traceBox.append(traceHead, trace);

        const right = el('div', 'demo-right');
        const metricsBox = el('div', 'demo-metrics');
        config.metrics.forEach((m) => {
            metricsBox.append(el('div', 'demo-metric', `<span class="dm-label">${m.label}</span><span class="dm-value" data-metric="${m.id}">–</span>`));
        });
        const result = el('div', 'demo-result', '<p class="demo-result-hint">The outcome appears here when a run finishes.</p>');
        result.setAttribute('aria-live', 'polite');
        right.append(metricsBox, result);
        lower.append(traceBox, right);

        stage.append(prompt, pipeline, detail, lower);
        root.append(side, stage);

        config.scenarios.forEach((s, i) => {
            const b = button('demo-scenario', `<span class="ds-num">${String(i + 1).padStart(2, '0')}</span><span class="ds-text"><b>${s.title}</b><span>${s.desc}</span></span>`);
            b.setAttribute('aria-pressed', 'false');
            b.addEventListener('click', () => start(s, b));
            s.button = b;
            list.append(b);
        });

        /* ---------- Helpers ---------- */
        const setStatus = (key, label) => {
            status.dataset.status = key;
            status.textContent = label;
        };

        const showDetail = (n) => {
            nodes.forEach((x) => x.el.classList.toggle('selected', x.def === n));
            const tech = n.tech ? `<ul class="chips chips-mono">${n.tech.map((t) => `<li>${t}</li>`).join('')}</ul>` : '';
            detail.innerHTML = `<h3><span aria-hidden="true">${n.icon || ''}</span> ${n.label}</h3><p>${n.info || ''}</p>${tech}`;
        };

        const renderMetrics = () => {
            config.metrics.forEach((m) => {
                const out = metricsBox.querySelector(`[data-metric="${m.id}"]`);
                const v = state.metrics[m.id];
                out.textContent = v === undefined || v === null ? '–' : FORMAT[m.format || 'int'](v);
            });
        };

        const wait = (ms, token) => new Promise((resolve, reject) => {
            const delay = reduceMotion ? 120 : ms / state.speed;
            setTimeout(() => (token === state.run ? resolve() : reject(CANCELLED)), delay);
        });

        const activate = (id, nodeState) => {
            const n = nodes.get(id);
            if (!n) return;
            nodes.forEach((x) => { if (x.el.dataset.state === 'active') x.el.dataset.state = 'done'; });
            n.el.dataset.state = nodeState || 'active';
            if (n.col > 0) links[n.col - 1].classList.add('on');
        };

        const addLine = (step) => {
            const tag = step.tag || 'info';
            const li = el('li', 'dt-line', `<span class="tag dt-${tag}">${step.label || tag}</span><span class="dt-text">${step.text}</span><span class="dt-time">${step.lat ? `+${FORMAT.ms(step.lat)}` : ''}</span>`);
            trace.append(li);
            trace.scrollTop = trace.scrollHeight;
        };

        const applyMetrics = (step) => {
            if (step.lat) state.metrics.latency = (state.metrics.latency || 0) + step.lat;
            if (step.add) Object.entries(step.add).forEach(([k, v]) => { state.metrics[k] = (Number(state.metrics[k]) || 0) + v; });
            if (step.set) Object.assign(state.metrics, step.set);
            renderMetrics();
        };

        const applyStep = (step) => {
            if (step.node) activate(step.node, step.state);
            if (step.mark) Object.entries(step.mark).forEach(([id, st]) => { const n = nodes.get(id); if (n) n.el.dataset.state = st; });
            if (step.text) addLine(step);
            applyMetrics(step);
        };

        /* ---------- Running ---------- */
        const reset = () => {
            state.run += 1;
            if (state.cancelPending) { state.cancelPending(); state.cancelPending = null; }
            nodes.forEach((n) => { n.el.dataset.state = 'idle'; });
            links.forEach((l) => l.classList.remove('on'));
            trace.innerHTML = '';
            state.metrics = {};
            config.metrics.forEach((m) => { if (m.format !== 'text') state.metrics[m.id] = 0; });
            renderMetrics();
            result.dataset.status = '';
            result.innerHTML = '<p class="demo-result-hint">Running…</p>';
        };

        const decide = (d, token) => new Promise((resolve, reject) => {
            if (d.node) activate(d.node, 'wait');
            addLine({ tag: d.tag || 'human', label: d.label, text: d.text, lat: d.lat });
            applyMetrics(d);
            setStatus('waiting', 'Waiting for you');

            const card = el('li', 'dt-decision', `<p class="dd-title">${d.title}</p>${d.detail ? `<div class="dd-detail">${d.detail}</div>` : ''}<div class="dd-actions"></div>`);
            const actions = card.querySelector('.dd-actions');
            d.options.forEach((opt) => {
                const b = button(`btn btn-sm ${opt.style === 'ghost' ? 'btn-ghost' : 'btn-ink'}`, opt.label);
                b.addEventListener('click', async () => {
                    state.cancelPending = null;
                    card.classList.add('decided');
                    actions.innerHTML = `<span class="dd-choice">You chose: ${opt.label}</span>`;
                    if (d.node) nodes.get(d.node).el.dataset.state = opt.nodeState || 'done';
                    setStatus('running', 'Running');
                    try {
                        const inner = await runSteps(opt.steps || [], token);
                        resolve(opt.result || inner);
                    } catch (e) {
                        reject(e);
                    }
                });
                actions.append(b);
            });
            trace.append(card);
            trace.scrollTop = trace.scrollHeight;
            state.cancelPending = () => reject(CANCELLED);
            const first = actions.querySelector('button');
            if (first) first.focus({ preventScroll: true });
        });

        async function runSteps(steps, token) {
            let outcome = null;
            for (const step of steps) {
                if (step.decide) {
                    await wait(step.decide.wait ?? 650, token);
                    outcome = await decide(step.decide, token);
                } else {
                    await wait(step.wait ?? 650, token);
                    applyStep(step);
                }
            }
            return outcome;
        }

        const finish = (outcome) => {
            nodes.forEach((n) => {
                if (n.el.dataset.state === 'active') n.el.dataset.state = 'done';
                else if (n.el.dataset.state === 'idle') n.el.dataset.state = 'skip';
            });
            setStatus('done', 'Finished');
            const o = outcome || {};
            const key = o.status || 'ok';
            result.dataset.status = key;
            result.innerHTML = `<div class="dr-head"><span class="dr-pill">${STATUS[key] || STATUS.ok}</span><h3>${o.title || 'Done'}</h3></div><div class="dr-body">${o.html || ''}</div>`;
        };

        async function start(s, btn) {
            list.querySelectorAll('.demo-scenario').forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
            state.scenario = s;
            replayBtn.disabled = false;
            promptText.innerHTML = `<span class="demo-prompt-who">${s.who || 'User'}</span><span class="demo-prompt-q">${s.prompt}</span>`;
            reset();
            const token = state.run;
            setStatus('running', 'Running');
            try {
                const outcome = await runSteps(s.steps, token);
                if (token === state.run) finish(outcome || s.result);
            } catch (e) {
                if (e !== CANCELLED) throw e;
            }
        }

        speedBtn.addEventListener('click', () => {
            state.speed = state.speed === 1 ? 2 : 1;
            speedBtn.textContent = `Speed ${state.speed}×`;
        });
        replayBtn.addEventListener('click', () => { if (state.scenario) start(state.scenario, state.scenario.button); });

        if (config.autostart !== false && config.scenarios[0]) start(config.scenarios[0], config.scenarios[0].button);
    }

    window.DemoEngine = { mount };
})();
