/* Lang+Voice Kit — drop-in English/हिंदी typing switch + Hindi/English voice typing for ANY web app.
   Needs (load first): phrasebook.js (DraftStudio phonetic engine) and voice.js (VoiceStudio).
   Usage: LangVoiceKit.init({ fields: { subject:'#subject', body:'#body', recipient:'#to' }, defaultLang:'en', onInput: el => {} })
   Works with <input>/<textarea>. For React/Vue pass onInput to sync state (native 'input' event is also fired). */
(function (root) {
  'use strict';
  const doc = root.document;
  let cfg = {}, hindi = false, active = null, rec = null, badge, panel, heard, status, sel;
  const vstate = { undo: [] };
  const isText = (el) => el && (el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && /^(text|search|)$/.test(el.type)));
  const fire = (el) => {
    // React-safe: use native setter so controlled inputs notice the change
    el.dispatchEvent(new Event('input', { bubbles: true }));
    if (cfg.onInput) cfg.onInput(el);
  };
  const vLang = () => sel.value === 'auto' ? (cfg.defaultLang === 'hi' ? 'hi-IN' : 'en-IN') : sel.value;

  function paint() {
    badge.textContent = hindi ? 'अ  हिंदी' : 'A  English';
    badge.style.background = hindi ? '#c2410c' : '#1e293b';
  }
  function toggleLang() { hindi = !hindi; paint(); }

  function bind(el) {
    if (!isText(el) || el._lvk) return;
    el._lvk = true;
    root.DraftStudio.attachPhoneticListener(el, () => hindi, () => fire(el));
  }

  const ctx = {
    getTarget: () => active,
    setTarget: (id, key) => { const q = cfg.fields && cfg.fields[key]; const el = q && doc.querySelector(q); if (el) { el.focus(); active = el; status.textContent = '→ ' + key; } },
    notify: fire,
    setLang: (l) => { sel.value = l === 'hi' ? 'hi-IN' : 'en-IN'; if (rec) { stop(); start(); } },
    halt: () => stop(),
  };

  function start() {
    const SR = root.SpeechRecognition || root.webkitSpeechRecognition;
    if (!SR) { status.textContent = 'Voice typing needs Chrome / Edge'; return; }
    if (rec) return;
    const r = new SR();
    r.lang = vLang(); r.continuous = true; r.interimResults = true;
    r.onresult = (ev) => {
      let interim = '';
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        const t = ev.results[i][0].transcript;
        if (ev.results[i].isFinal) {
          const ops = root.VoiceStudio.parse(t, r.lang === 'hi-IN' ? 'hi' : 'en');
          ops.forEach(o => { if (o.t === 'goto') ctx.setTarget(o.id, o.key); });
          root.VoiceStudio.apply(ops.filter(o => o.t !== 'goto'), ctx, vstate);
          heard.textContent = '✔ ' + t;
        } else interim += t;
      }
      if (interim) heard.textContent = '… ' + interim;
    };
    r.onend = () => { if (rec === r) { rec = null; try { start(); } catch (_) { paintMic(false); } } };
    r.onerror = (e) => { if (e.error === 'no-speech' || e.error === 'aborted') return; status.textContent = e.error === 'not-allowed' ? 'Microphone blocked — allow it in the browser' : 'Voice: ' + e.error; stop(); };
    rec = r; paintMic(true); r.start();
  }
  function stop() { const r = rec; rec = null; if (r) { r.onend = null; try { r.stop(); } catch (_) {} } paintMic(false); }
  function paintMic(on) {
    const b = panel.querySelector('[data-mic]');
    b.textContent = on ? '🔴 Stop' : '🎙 Start';
    status.textContent = on ? 'Listening… say "stop listening" to end' : 'Mic off · F8';
  }

  function init(config) {
    cfg = config || {};
    hindi = cfg.defaultLang === 'hi';
    const css = 'position:fixed;z-index:2147483000;font:13px system-ui;';
    badge = doc.createElement('div');
    badge.style.cssText = css + 'right:14px;bottom:14px;padding:6px 12px;border-radius:999px;font-weight:600;color:#fff;cursor:pointer;box-shadow:0 2px 8px #0004';
    badge.title = 'Ctrl+Space / F9: switch English ⇄ हिंदी typing';
    badge.onclick = toggleLang;
    panel = doc.createElement('div');
    panel.style.cssText = css + 'right:14px;bottom:54px;width:290px;padding:8px 10px;border:1px solid #cbd5e1;border-radius:8px;background:#f8fafc;color:#0f172a;box-shadow:0 2px 10px #0003';
    panel.innerHTML = '<b>🎙 Voice Typing</b> <select data-lang><option value="auto">Same as page</option><option value="hi-IN">हिंदी</option><option value="en-IN">English (India)</option></select> <button data-mic>🎙 Start</button><div data-status style="font-size:12px;color:#475569;margin-top:4px">Mic off · F8</div><div data-heard style="min-height:16px;font-size:13px;margin-top:2px"></div><details style="font-size:12px"><summary>Voice commands</summary>' + root.VoiceStudio.COMMAND_HELP.map(c => c[0] + ' — ' + c[1]).join('<br>') + '</details>';
    sel = panel.querySelector('[data-lang]'); heard = panel.querySelector('[data-heard]'); status = panel.querySelector('[data-status]');
    sel.onchange = () => { if (rec) { stop(); start(); } };
    panel.querySelector('[data-mic]').onclick = () => rec ? stop() : start();
    doc.body.append(panel, badge);
    paint();
    doc.addEventListener('focusin', (e) => { if (isText(e.target)) { active = e.target; bind(e.target); } });
    doc.querySelectorAll('input,textarea').forEach(bind);
    doc.addEventListener('keydown', (e) => {
      if ((e.ctrlKey && e.code === 'Space') || e.key === 'F9') { e.preventDefault(); toggleLang(); }
      else if (e.key === 'F8') { e.preventDefault(); rec ? stop() : start(); }
    }, true);
  }
  root.LangVoiceKit = { init, toggleLang, start, stop };
})(typeof self !== 'undefined' ? self : globalThis);
