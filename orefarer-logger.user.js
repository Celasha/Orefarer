// ==UserScript==
// @name         Orefarer Logger
// @namespace    orefarer-tools
// @version      0.1.0
// @description  Records what the game receives so it can be studied. Read-only: it sends nothing.
// @match        https://play.orefarer.space/*
// @run-at       document-start
// @grant        none
// ==/UserScript==

(function () {
    'use strict';

    // Account, login, payment, chat and admin traffic is never recorded
    const SKIP_PATH = /^\/api\/(session|email|account|pro|chat|blocked-users|player-reports|admin)(\/|$)/;
    const SKIP_TYPE = /^chat/;
    const SECRET_KEY = /token|accesskey|password|secret|authorization|email|cookie/i;
    const CHAT_KEY = /^chat/i;
    const KEEP_FIRST = 3;
    const KEEP_LATEST = 12;

    const startedAt = new Date().toISOString();
    const records = new Map(); // key -> { count, first: [], latest: [] }
    let total = 0;
    let button = null;

    /**
     * Copy a payload without secrets or chat
     * @param {*} value - Parsed JSON
     * @returns {*} Cleaned copy
     */
    function clean(value) {
        if (Array.isArray(value)) return value.map(clean);
        if (!value || typeof value !== 'object') return value;
        const out = {};
        for (const [key, child] of Object.entries(value)) {
            if (CHAT_KEY.test(key)) continue;
            out[key] = SECRET_KEY.test(key) ? '[removed]' : clean(child);
        }
        return out;
    }

    function record(key, payload) {
        let entry = records.get(key);
        if (!entry) {
            entry = { count: 0, first: [], latest: [] };
            records.set(key, entry);
        }
        entry.count++;
        total++;
        const sample = { at: new Date().toISOString(), data: clean(payload) };
        if (entry.first.length < KEEP_FIRST) {
            entry.first.push(sample);
        } else {
            entry.latest.push(sample);
            if (entry.latest.length > KEEP_LATEST) entry.latest.shift();
        }
        if (button) button.textContent = `Download log (${total})`;
    }

    function recordSocketText(text) {
        try {
            const message = JSON.parse(text);
            const type = String(message?.type ?? 'untyped');
            if (!SKIP_TYPE.test(type)) record(`ws ${type}`, message);
        } catch {
            record('ws not-json', { length: text.length });
        }
    }

    // Incoming socket messages only. Outgoing ones carry the login token and are never read.
    const NativeWebSocket = window.WebSocket;
    window.WebSocket = new Proxy(NativeWebSocket, {
        construct(target, args, newTarget) {
            const socket = Reflect.construct(target, args, newTarget);
            socket.addEventListener('message', (event) => {
                if (typeof event.data === 'string') recordSocketText(event.data);
                else record('ws binary', { kind: Object.prototype.toString.call(event.data) });
            });
            return socket;
        },
    });

    // Responses to the game's own requests. Request headers and bodies are never read.
    const nativeFetch = window.fetch;
    window.fetch = async function (input, init) {
        const response = await nativeFetch.call(this, input, init);
        try {
            const url = new URL(typeof input === 'string' ? input : (input.url ?? input.href), location.href);
            const isJson = response.headers.get('content-type')?.includes('application/json');
            if (url.pathname.startsWith('/api/') && !SKIP_PATH.test(url.pathname) && isJson) {
                const method = init?.method ?? input?.method ?? 'GET';
                response
                    .clone()
                    .json()
                    .then((body) => record(`http ${method} ${url.pathname}`, body))
                    .catch(() => {});
            }
        } catch (error) {
            console.warn('[OrefarerLogger] Could not record a response:', error);
        }
        return response;
    };

    /** Login tokens the game has stored, so they can be scrubbed from the file as a second check */
    function storedTokens() {
        const tokens = [];
        for (let i = 0; i < localStorage.length; i++) {
            try {
                const token = JSON.parse(localStorage.getItem(localStorage.key(i)))?.token;
                if (typeof token === 'string' && token.length >= 8) tokens.push(token);
            } catch {
                // Not JSON, so not a stored session
            }
        }
        return tokens;
    }

    function download() {
        let text = JSON.stringify({ startedAt, savedAt: new Date().toISOString(), records: Object.fromEntries(records) });
        for (const token of storedTokens()) text = text.split(token).join('[removed]');

        const link = document.createElement('a');
        link.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
        link.download = `orefarer-log-${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 10000);
    }

    window.addEventListener('DOMContentLoaded', () => {
        button = document.createElement('button');
        button.type = 'button';
        button.textContent = `Download log (${total})`;
        button.style.cssText =
            'position:fixed;left:8px;bottom:8px;z-index:2147483647;padding:6px 10px;' +
            'background:#222;color:#fff;border:1px solid #888;border-radius:4px;cursor:pointer;font:12px sans-serif;';
        button.addEventListener('click', download);
        document.body.appendChild(button);
    });
})();
