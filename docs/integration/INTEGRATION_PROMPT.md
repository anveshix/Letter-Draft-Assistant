# Task for Claude Code agent: add EN⇄हिंदी typing switch + Hindi/English voice typing to an existing web app

Source (already built & tested): repo `anveshix/Letter-Draft-Assistant`, branch `ccr-8d346452-y58wl1`, folder `docs/integration/`.
Files: `phrasebook.js` (Roman→Devanagari phonetic engine `window.DraftStudio`), `voice.js` (`window.VoiceStudio`: spoken-command parser), `lang-voice-kit.js` (self-mounting UI: badge, mic panel, hotkeys).

## Capabilities to deliver
1. **One keyboard, two languages**: Ctrl+Space or F9 toggles English ⇄ हिंदी. In हिंदी mode, type Roman + Space/Enter → Devanagari (`savinya nivedan ` → `सविनय निवेदन `). Floating badge shows mode; click toggles. Does not transliterate inside `{{placeholders}}`.
2. **Voice typing**, user-selectable language (Same as page / हिंदी hi-IN / English en-IN), F8 or button toggles mic, live interim text, auto-restart after silence, mic-denied message.
3. **Spoken commands** (Hindi + English): नई लाइन/new line · नया पैराग्राफ/new paragraph · पूर्ण विराम/full stop (`।` in Hindi, `.` in English) · अल्प विराम/comma · प्रश्न चिह्न/question mark · कोलन/colon · इसे मिटाओ/undo that · सुनना बंद करो/stop listening · हिंदी में बोलो / switch to english (change language mid-dictation) · `<field> पर जाओ` / `go to <field>` (recipient, subject, body, closing, enclosure, copy, salutation, heading).

## Steps
1. **Inspect the host app** (framework, where inputs live, CSP, service worker, build tool). Do not rewrite it; add alongside.
2. **Copy** the 3 files into the app's static/public dir (or import as modules; they are UMD IIFEs attaching `window.DraftStudio`, `window.VoiceStudio`, `window.LangVoiceKit`, and export via `module.exports` for Node/bundlers).
3. **Load order** (plain HTML): `phrasebook.js` → `voice.js` → `lang-voice-kit.js`, then:
   ```html
   <script>
   LangVoiceKit.init({
     defaultLang: 'hi',               // 'hi' or 'en' — what "Same as page" means
     fields: {                        // voice "go to <field>" targets (CSS selectors; omit unused)
       recipient: '#to', subject: '#subject', body: '#body',
       closing: '#closing', enclosure: '#encl', copy: '#cc',
       salutation: '#sal', heading: '#heading'
     },
     onInput: (el) => {}              // optional: sync framework state
   });
   </script>
   ```
   Map selectors to the host app's real inputs.
4. **Framework notes**: React/Vue controlled inputs — kit fires a bubbling native `input` event after each change; if state still desyncs, set values via the native value setter (`Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(el,v)`) in `voice.js apply()` and `phrasebook.js attachPhoneticListener`, or handle it in `onInput`. Call `LangVoiceKit.init` once after mount (e.g. root `useEffect`). Rich-text/contenteditable editors are NOT supported by the kit (only `<input type=text|search>` and `<textarea>`); if the app uses one, write a thin adapter exposing `selectionStart/End`, `value`, `setSelectionRange`.
5. **Production hardening**: strict CSP needs `script-src 'self'` only (no inline except the init snippet — move it to a file). Do not add a `Permissions-Policy` that blocks `microphone`. Add the 3 files to the service-worker precache list and bump its cache version. Speech recognition needs HTTPS (or localhost) and Chrome/Edge; Safari/Firefox have no support — kit shows a message, keyboard switch still works.
6. **Trim (optional)**: `phrasebook.js` also contains an 80-phrase Sarkari phrasebook and share-link helper; if unwanted, keep only `HINDI_DICT`, `CONSONANTS`, `VOWELS_INDEP`, `MATRAS`, `transliterateSingleWord`, `transliterateTextToHindi`, `attachPhoneticListener` and the exports.
7. **Tests** (Playwright, mock the speech API since headless Chrome has none):
   - Typing: focus textarea, Ctrl+Space, type `savinya nivedan ` → value `सविनय निवेदन `; Ctrl+Space again, type `hello ` → stays English.
   - Voice: inject `window.SpeechRecognition = class{start(){} stop(){this.onend&&this.onend()}}`, press F8, call the instance's `onresult({resultIndex:0,results:[{0:{transcript:'विषय पर जाओ अवकाश आवेदन'},isFinal:true,length:1}]})` → subject input receives `अवकाश आवेदन`; `go to body` + `please sanction leave full stop` → body ends `please sanction leave.`; `stop listening` → mic off.
   - Unit: `VoiceStudio.parse('dear sir comma new line please issue certificate full stop','en')` → text/sym ops; `'इसे मिटाओ'` → `{t:'undo'}`.
   - No console errors; existing app tests still pass.
8. **Commit** on a feature branch with a clear message; do not open a PR unless asked.

## Acceptance criteria
- Hotkeys work on every text input/textarea in the app, with a visible mode badge.
- Hindi/English voice selectable; commands above work; mic restarts after silence; clear message on mic denied / unsupported browser.
- Nothing is sent to any server by this feature (speech goes to the browser's own recognizer only).
- Existing features and tests unaffected; no new CSP violations.

## Known limits (state them in the final report)
- Browsers cannot auto-detect Hindi vs English; the user picks, or says "हिंदी में बोलो / switch to english".
- Bare words that are also commands (e.g. "comma", "colon", "new line") are always treated as commands.
- Phonetic dictionary is rule-based; unusual names may need manual correction.
