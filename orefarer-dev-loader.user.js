// ==UserScript==
// @name         Orefarer Tracker DEV
// @namespace    orefarer-tools
// @version      1.1.0
// @description  Loads the tracker from a local server, so a page refresh picks up changes.
// @match        https://play.orefarer.space/*
// @run-at       document-start
// @grant        GM_xmlhttpRequest
// @grant        unsafeWindow
// @connect      127.0.0.1
// ==/UserScript==

// Start the server first: npx serve ~/Orefarer --listen tcp://127.0.0.1:8766
(async () => {
    const code = await new Promise((resolve, reject) => {
        GM_xmlhttpRequest({
            method: 'GET',
            url: 'http://127.0.0.1:8766/orefarer-tracker.user.js?v=' + Date.now(),
            onload: (r) => (r.status === 200 ? resolve(r.responseText) : reject(new Error(`HTTP ${r.status}`))),
            onerror: reject,
        });
    });
    eval(code);
})().catch((error) => console.error('[Orefarer DEV] Could not load the tracker:', error));
