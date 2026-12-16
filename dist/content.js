(() => {
  // src/content/content.css
  var content_default = '/* \u8BD1\u5E55 YIMU \u2014 injected UI (rendered inside a shadow root) */\n\n* {\n  box-sizing: border-box;\n}\n\n[hidden] {\n  display: none !important;\n}\n\n.ym-stage {\n  --ym-paper: #f7f1e6;\n  --ym-paper-deep: #efe7d8;\n  --ym-ink: #181511;\n  --ym-ink-soft: #554b3f;\n  --ym-muted: #8b7e6c;\n  --ym-line: rgba(24, 21, 17, 0.14);\n  --ym-accent: #ff5b2e;\n  --ym-accent-deep: #d9431a;\n  position: absolute;\n  inset: 0;\n  pointer-events: none;\n  color: var(--ym-ink);\n  font-family: "Manrope", "Avenir Next", "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif;\n  font-size: 14px;\n  line-height: 1.5;\n  -webkit-font-smoothing: antialiased;\n  text-rendering: optimizeLegibility;\n  text-align: left;\n  letter-spacing: normal;\n}\n\n.ym-stage button {\n  font-family: inherit;\n  -webkit-appearance: none;\n  appearance: none;\n  margin: 0;\n  text-transform: none;\n  letter-spacing: normal;\n}\n\n.ym-stage button:focus-visible {\n  outline: 2px solid var(--ym-accent);\n  outline-offset: 2px;\n}\n\n.ym-stage svg {\n  display: block;\n}\n\n/* ------------------------------------------------------------------ */\n/*  Brand mark                                                         */\n/* ------------------------------------------------------------------ */\n\n.ym-mark {\n  display: inline-grid;\n  place-items: center;\n  width: 26px;\n  height: 26px;\n  flex: none;\n  border-radius: 8px;\n  background: var(--ym-ink);\n  box-shadow: inset 0 0 0 1px rgba(255, 91, 46, 0.28);\n  overflow: hidden;\n}\n\n.ym-mark svg {\n  width: 100%;\n  height: 100%;\n}\n\n/* ------------------------------------------------------------------ */\n/*  Selection bubble                                                   */\n/* ------------------------------------------------------------------ */\n\n.ym-bubble {\n  position: fixed;\n  z-index: 30;\n  display: inline-flex;\n  align-items: center;\n  gap: 7px;\n  height: 38px;\n  padding: 0 13px 0 6px;\n  border: 1.5px solid var(--ym-ink);\n  border-radius: 999px;\n  background: #fffaf0;\n  color: var(--ym-ink);\n  box-shadow: 2px 3px 0 var(--ym-ink), 0 8px 20px rgba(15, 12, 8, 0.16);\n  font-size: 13px;\n  font-weight: 700;\n  line-height: 1;\n  white-space: nowrap;\n  cursor: pointer;\n  pointer-events: auto;\n  transition: transform 0.12s ease, box-shadow 0.12s ease, background 0.12s ease;\n  animation: ym-pop-in 0.16s cubic-bezier(0.2, 0.9, 0.3, 1.2) both;\n}\n\n.ym-bubble .ym-mark {\n  width: 25px;\n  height: 25px;\n  border-radius: 7px;\n}\n\n.ym-bubble:hover {\n  background: #ffffff;\n  transform: translate(-1px, -1px);\n  box-shadow: 3px 4px 0 var(--ym-ink), 0 10px 22px rgba(15, 12, 8, 0.2);\n}\n\n.ym-bubble:active {\n  transform: translate(1px, 1px);\n  box-shadow: 1px 1px 0 var(--ym-ink);\n}\n\n.ym-bubble:disabled {\n  opacity: 0.6;\n  cursor: progress;\n}\n\n.ym-bubble-label {\n  display: inline-flex;\n  align-items: baseline;\n  gap: 5px;\n}\n\n.ym-bubble-label small {\n  color: var(--ym-muted);\n  font-size: 10px;\n  font-weight: 700;\n  letter-spacing: 0.08em;\n}\n\n/* ------------------------------------------------------------------ */\n/*  Translation card                                                   */\n/* ------------------------------------------------------------------ */\n\n.ym-card {\n  position: fixed;\n  z-index: 40;\n  display: flex;\n  flex-direction: column;\n  width: 372px;\n  max-width: calc(100vw - 24px);\n  max-height: min(478px, calc(100vh - 24px));\n  overflow: hidden;\n  border: 1.5px solid var(--ym-ink);\n  border-radius: 18px;\n  background: var(--ym-paper);\n  color: var(--ym-ink);\n  box-shadow: 5px 6px 0 rgba(24, 21, 17, 0.94), 0 26px 64px rgba(10, 8, 5, 0.28);\n  pointer-events: auto;\n  animation: ym-card-in 0.18s cubic-bezier(0.2, 0.8, 0.2, 1) both;\n}\n\n.ym-card-head {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 8px;\n  padding: 11px 10px 10px 13px;\n  border-bottom: 1px dashed rgba(24, 21, 17, 0.2);\n  background: linear-gradient(180deg, rgba(255, 255, 255, 0.5), rgba(255, 255, 255, 0));\n}\n\n.ym-card-brand {\n  display: flex;\n  align-items: center;\n  gap: 8px;\n  min-width: 0;\n}\n\n.ym-card-brand .ym-mark {\n  width: 24px;\n  height: 24px;\n  border-radius: 7px;\n}\n\n.ym-card-name {\n  font-size: 14px;\n  font-weight: 800;\n  letter-spacing: 0.02em;\n}\n\n.ym-engine-chip {\n  display: inline-flex;\n  align-items: center;\n  height: 20px;\n  padding: 0 7px;\n  border: 1px solid rgba(24, 21, 17, 0.28);\n  border-radius: 999px;\n  background: transparent;\n  color: var(--ym-ink-soft);\n  font-size: 10px;\n  font-weight: 800;\n  letter-spacing: 0.04em;\n  white-space: nowrap;\n}\n\n.ym-engine-chip.is-ai {\n  border-color: var(--ym-ink);\n  background: var(--ym-accent);\n  color: var(--ym-ink);\n}\n\n.ym-icon-btn {\n  display: inline-grid;\n  place-items: center;\n  width: 28px;\n  height: 28px;\n  flex: none;\n  padding: 0;\n  border: 0;\n  border-radius: 9px;\n  background: transparent;\n  color: var(--ym-ink-soft);\n  cursor: pointer;\n  transition: background 0.12s ease, color 0.12s ease;\n}\n\n.ym-icon-btn:hover {\n  background: rgba(24, 21, 17, 0.08);\n  color: var(--ym-ink);\n}\n\n.ym-icon-btn svg {\n  width: 15px;\n  height: 15px;\n}\n\n.ym-card-body {\n  flex: 1 1 auto;\n  min-height: 0;\n  overflow-y: auto;\n  padding: 12px 16px 10px;\n  scrollbar-width: thin;\n  scrollbar-color: rgba(24, 21, 17, 0.25) transparent;\n}\n\n.ym-card-body::-webkit-scrollbar {\n  width: 6px;\n}\n\n.ym-card-body::-webkit-scrollbar-thumb {\n  border-radius: 999px;\n  background: rgba(24, 21, 17, 0.22);\n}\n\n.ym-source-block {\n  padding-bottom: 10px;\n  margin-bottom: 11px;\n  border-bottom: 1px solid rgba(24, 21, 17, 0.11);\n}\n\n.ym-label {\n  display: flex;\n  align-items: center;\n  gap: 6px;\n  margin-bottom: 4px;\n  color: var(--ym-muted);\n  font-size: 10px;\n  font-weight: 800;\n  letter-spacing: 0.14em;\n  line-height: 1.2;\n  text-transform: uppercase;\n}\n\n.ym-label::before {\n  content: "";\n  width: 5px;\n  height: 5px;\n  border-radius: 50%;\n  background: var(--ym-accent);\n}\n\n.ym-source {\n  max-height: 88px;\n  overflow-y: auto;\n  color: #6b6052;\n  font-size: 12.5px;\n  font-weight: 500;\n  line-height: 1.62;\n  white-space: pre-wrap;\n  overflow-wrap: anywhere;\n  scrollbar-width: thin;\n}\n\n.ym-result {\n  min-height: 28px;\n  color: var(--ym-ink);\n  font-size: 16.5px;\n  font-weight: 600;\n  line-height: 1.72;\n  letter-spacing: 0.005em;\n  white-space: pre-wrap;\n  overflow-wrap: anywhere;\n}\n\n.ym-result.is-error {\n  font-size: 13px;\n}\n\n.ym-result-note {\n  margin-top: 8px;\n  color: var(--ym-muted);\n  font-size: 11px;\n  line-height: 1.55;\n}\n\n.ym-skeleton {\n  display: flex;\n  flex-direction: column;\n  gap: 9px;\n  padding: 5px 0 4px;\n}\n\n.ym-skeleton i {\n  display: block;\n  height: 12px;\n  border-radius: 6px;\n  background: linear-gradient(\n    90deg,\n    rgba(24, 21, 17, 0.08) 20%,\n    rgba(24, 21, 17, 0.17) 38%,\n    rgba(24, 21, 17, 0.08) 56%\n  );\n  background-size: 300% 100%;\n  animation: ym-shimmer 1.25s ease-in-out infinite;\n}\n\n.ym-skeleton i:nth-child(1) {\n  width: 96%;\n}\n\n.ym-skeleton i:nth-child(2) {\n  width: 84%;\n}\n\n.ym-skeleton i:nth-child(3) {\n  width: 52%;\n}\n\n.ym-error-box {\n  padding: 10px 12px;\n  border: 1px solid rgba(217, 67, 26, 0.34);\n  border-radius: 11px;\n  background: #fdebe3;\n  color: #82280f;\n  font-size: 12.5px;\n  font-weight: 500;\n  line-height: 1.62;\n  overflow-wrap: anywhere;\n}\n\n.ym-error-box strong {\n  display: flex;\n  align-items: center;\n  gap: 6px;\n  margin-bottom: 3px;\n  color: #6e1e09;\n  font-size: 12.5px;\n  font-weight: 800;\n}\n\n.ym-error-box small {\n  display: block;\n  margin-top: 5px;\n  color: #9a5a45;\n  font-size: 11.5px;\n  font-weight: 500;\n}\n\n.ym-card-foot {\n  display: flex;\n  align-items: center;\n  gap: 7px;\n  padding: 9px 12px;\n  border-top: 1px solid rgba(24, 21, 17, 0.1);\n  background: rgba(24, 21, 17, 0.035);\n}\n\n.ym-chip-btn {\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  gap: 5px;\n  height: 30px;\n  padding: 0 11px;\n  border: 1px solid rgba(24, 21, 17, 0.24);\n  border-radius: 999px;\n  background: #fffbf3;\n  color: var(--ym-ink);\n  font-size: 12px;\n  font-weight: 700;\n  line-height: 1;\n  white-space: nowrap;\n  cursor: pointer;\n  transition: background 0.12s ease, color 0.12s ease, border-color 0.12s ease, transform 0.1s ease;\n}\n\n.ym-chip-btn svg {\n  width: 13px;\n  height: 13px;\n}\n\n.ym-chip-btn:hover:not(:disabled) {\n  border-color: var(--ym-ink);\n  background: var(--ym-ink);\n  color: var(--ym-paper);\n}\n\n.ym-chip-btn:active:not(:disabled) {\n  transform: translateY(1px);\n}\n\n.ym-chip-btn:disabled {\n  opacity: 0.38;\n  cursor: default;\n}\n\n.ym-chip-btn.is-active {\n  border-color: var(--ym-ink);\n  background: var(--ym-accent);\n  color: var(--ym-ink);\n}\n\n.ym-foot-spacer {\n  flex: 1;\n}\n\n.ym-card-brandline {\n  color: #9b8f7d;\n  font-family: Georgia, "Times New Roman", serif;\n  font-size: 10px;\n  font-weight: 700;\n  letter-spacing: 0.2em;\n  line-height: 1;\n  user-select: none;\n}\n\n/* ------------------------------------------------------------------ */\n/*  Subtitle dock                                                      */\n/* ------------------------------------------------------------------ */\n\n.ym-dock {\n  --ym-tr-size: clamp(19px, 1.25vw + 12px, 27px);\n  --ym-src-size: clamp(12px, 0.55vw + 8px, 15px);\n  position: fixed;\n  left: var(--ym-anchor-left, 50%);\n  bottom: var(--ym-anchor-bottom, max(58px, 8.5vh));\n  z-index: 20;\n  display: flex;\n  flex-direction: column;\n  align-items: center;\n  gap: 9px;\n  width: var(--ym-anchor-width, min(940px, calc(100vw - 40px)));\n  pointer-events: none;\n  transform: translateX(-50%);\n  transition: opacity 0.18s ease, transform 0.18s ease, visibility 0.18s;\n}\n\n.ym-dock[data-size="sm"] {\n  --ym-tr-size: clamp(16px, 0.85vw + 9px, 21px);\n  --ym-src-size: clamp(11px, 0.4vw + 7px, 13px);\n}\n\n.ym-dock[data-size="lg"] {\n  --ym-tr-size: clamp(22px, 1.65vw + 13px, 34px);\n  --ym-src-size: clamp(13px, 0.65vw + 8px, 17px);\n}\n\n.ym-dock.is-empty {\n  opacity: 0;\n  visibility: hidden;\n  transform: translate(-50%, 8px);\n}\n\n.ym-notices,\n.ym-captions {\n  display: flex;\n  flex-direction: column;\n  align-items: center;\n  gap: 8px;\n  width: 100%;\n}\n\n/* Notices ----------------------------------------------------------- */\n\n.ym-notice {\n  display: inline-flex;\n  align-items: flex-start;\n  gap: 8px;\n  max-width: min(600px, 100%);\n  padding: 8px 15px 8px 13px;\n  border: 1px solid rgba(255, 255, 255, 0.14);\n  border-radius: 999px;\n  background: rgba(20, 18, 16, 0.88);\n  color: #f7f1e6;\n  box-shadow: 0 10px 28px rgba(0, 0, 0, 0.28);\n  backdrop-filter: blur(16px) saturate(1.15);\n  -webkit-backdrop-filter: blur(16px) saturate(1.15);\n  font-size: 13px;\n  font-weight: 600;\n  line-height: 1.5;\n  text-align: left;\n  pointer-events: none;\n  animation: ym-cap-in 0.2s cubic-bezier(0.2, 0.8, 0.2, 1) both;\n}\n\n.ym-notice-dot {\n  flex: none;\n  width: 7px;\n  height: 7px;\n  margin-top: 6px;\n  border-radius: 50%;\n  background: #ff7a4d;\n  box-shadow: 0 0 0 3px rgba(255, 122, 77, 0.18);\n}\n\n.ym-notice.is-info .ym-notice-dot {\n  animation: ym-pulse-dot 1.5s ease-in-out infinite;\n}\n\n.ym-notice.is-warn .ym-notice-dot {\n  background: #f6b94a;\n  box-shadow: 0 0 0 3px rgba(246, 185, 74, 0.18);\n}\n\n.ym-notice.is-error {\n  border-color: rgba(255, 106, 80, 0.42);\n  background: rgba(46, 17, 12, 0.93);\n}\n\n.ym-notice.is-error .ym-notice-dot {\n  background: #ff6a50;\n  box-shadow: 0 0 0 3px rgba(255, 106, 80, 0.2);\n}\n\n.ym-notice.is-success .ym-notice-dot {\n  background: #86d99a;\n  box-shadow: 0 0 0 3px rgba(134, 217, 154, 0.18);\n}\n\n.ym-notice.is-leaving {\n  animation: ym-fade-out 0.16s ease forwards;\n}\n\n/* Captions ---------------------------------------------------------- */\n\n.ym-cap {\n  max-width: 100%;\n  padding: 9px 22px 11px;\n  border: 1px solid rgba(255, 255, 255, 0.14);\n  border-radius: 14px;\n  background: rgba(12, 12, 13, 0.74);\n  color: #ffffff;\n  box-shadow: 0 14px 40px rgba(0, 0, 0, 0.34), inset 0 1px 0 rgba(255, 255, 255, 0.08);\n  backdrop-filter: blur(18px) saturate(1.2);\n  -webkit-backdrop-filter: blur(18px) saturate(1.2);\n  text-align: center;\n  pointer-events: none;\n  animation: ym-cap-in 0.22s cubic-bezier(0.2, 0.8, 0.2, 1) both;\n}\n\n.ym-cap-main {\n  display: flex;\n  flex-direction: column;\n  align-items: center;\n  min-width: 0;\n}\n\n.ym-cap-tr {\n  max-width: 100%;\n  color: #ffffff;\n  font-size: var(--ym-tr-size);\n  font-weight: 650;\n  line-height: 1.36;\n  letter-spacing: 0.012em;\n  text-wrap: balance;\n  white-space: pre-line;\n  overflow-wrap: anywhere;\n  text-shadow: 0 2px 12px rgba(0, 0, 0, 0.35);\n}\n\n.ym-cap-tr.is-placeholder {\n  opacity: 0.72;\n  font-weight: 500;\n}\n\n.ym-cap-src {\n  max-width: 100%;\n  margin-top: 5px;\n  color: rgba(255, 255, 255, 0.68);\n  font-size: var(--ym-src-size);\n  font-weight: 500;\n  line-height: 1.42;\n  letter-spacing: 0.005em;\n  white-space: pre-line;\n  overflow-wrap: anywhere;\n}\n\n.ym-dock[data-bilingual="false"] .ym-cap-src {\n  display: none;\n}\n\n.ym-cap.is-loading .ym-cap-tr::after {\n  content: "";\n  display: inline-block;\n  width: 0.32em;\n  height: 0.32em;\n  margin-left: 0.42em;\n  border-radius: 50%;\n  background: currentColor;\n  vertical-align: 0.18em;\n  opacity: 0.65;\n  animation: ym-blink 0.9s ease-in-out infinite;\n}\n\n.ym-cap-badge {\n  margin-top: 5px;\n  padding: 2px 8px;\n  border-radius: 999px;\n  background: rgba(255, 106, 80, 0.18);\n  color: #ffd7cd;\n  font-size: 11px;\n  font-weight: 700;\n  line-height: 1.5;\n  letter-spacing: 0.03em;\n}\n\n.ym-cap.is-leaving {\n  animation: ym-fade-out 0.16s ease forwards;\n}\n\n/* Theme: outline (classic broadcast captions) ------------------------ */\n\n.ym-dock[data-theme="outline"] .ym-cap {\n  padding: 5px 14px;\n  border-color: transparent;\n  border-radius: 0;\n  background: transparent;\n  box-shadow: none;\n  backdrop-filter: none;\n  -webkit-backdrop-filter: none;\n}\n\n.ym-dock[data-theme="outline"] .ym-cap-tr {\n  color: #ffffff;\n  font-weight: 800;\n  letter-spacing: 0.008em;\n  text-shadow:\n    0 0 2px #000,\n    0 0 2px #000,\n    0 2px 4px rgba(0, 0, 0, 0.95),\n    0 0 14px rgba(0, 0, 0, 0.85),\n    2px 2px 0 #000,\n    -2px -2px 0 #000,\n    2px -2px 0 #000,\n    -2px 2px 0 #000;\n}\n\n.ym-dock[data-theme="outline"] .ym-cap-src {\n  color: #ffffff;\n  font-weight: 600;\n  opacity: 0.9;\n  text-shadow:\n    0 0 2px #000,\n    0 2px 3px rgba(0, 0, 0, 0.95),\n    1px 1px 0 #000,\n    -1px -1px 0 #000,\n    1px -1px 0 #000,\n    -1px 1px 0 #000;\n}\n\n.ym-dock[data-theme="outline"] .ym-cap-badge {\n  background: rgba(0, 0, 0, 0.55);\n  color: #ffd7cd;\n  text-shadow: none;\n}\n\n.ym-dock[data-theme="outline"] .ym-notice {\n  background: rgba(16, 15, 14, 0.9);\n}\n\n/* Theme: paper (editorial card) -------------------------------------- */\n\n.ym-dock[data-theme="paper"] .ym-cap {\n  padding: 9px 24px 11px;\n  border: 1.5px solid #1b1712;\n  border-radius: 12px;\n  background: #f5efe3;\n  color: #1b1712;\n  box-shadow: 4px 4px 0 rgba(24, 21, 17, 0.92), 0 18px 44px rgba(0, 0, 0, 0.3);\n  backdrop-filter: none;\n  -webkit-backdrop-filter: none;\n}\n\n.ym-dock[data-theme="paper"] .ym-cap-tr {\n  color: #1b1712;\n  font-family: "Songti SC", "Noto Serif SC", "Source Han Serif SC", "STSong", "SimSun", serif;\n  font-weight: 800;\n  letter-spacing: 0.015em;\n  text-shadow: none;\n}\n\n.ym-dock[data-theme="paper"] .ym-cap-src {\n  color: #6d6152;\n  font-weight: 550;\n  text-shadow: none;\n}\n\n.ym-dock[data-theme="paper"] .ym-cap-badge {\n  background: rgba(217, 67, 26, 0.12);\n  color: #9d3216;\n}\n\n/* Animations -------------------------------------------------------- */\n\n@keyframes ym-cap-in {\n  from {\n    opacity: 0;\n    transform: translateY(10px) scale(0.985);\n  }\n  to {\n    opacity: 1;\n    transform: translateY(0) scale(1);\n  }\n}\n\n@keyframes ym-fade-out {\n  from {\n    opacity: 1;\n    transform: translateY(0);\n  }\n  to {\n    opacity: 0;\n    transform: translateY(4px);\n  }\n}\n\n@keyframes ym-card-in {\n  from {\n    opacity: 0;\n    transform: translateY(8px) scale(0.975);\n  }\n  to {\n    opacity: 1;\n    transform: translateY(0) scale(1);\n  }\n}\n\n@keyframes ym-pop-in {\n  from {\n    opacity: 0;\n    transform: translateY(4px) scale(0.92);\n  }\n  to {\n    opacity: 1;\n    transform: translateY(0) scale(1);\n  }\n}\n\n@keyframes ym-shimmer {\n  0% {\n    background-position: 100% 0;\n  }\n  100% {\n    background-position: -100% 0;\n  }\n}\n\n@keyframes ym-pulse-dot {\n  0%,\n  100% {\n    opacity: 1;\n    transform: scale(1);\n  }\n  50% {\n    opacity: 0.45;\n    transform: scale(0.82);\n  }\n}\n\n@keyframes ym-blink {\n  0%,\n  100% {\n    opacity: 0.25;\n  }\n  50% {\n    opacity: 0.8;\n  }\n}\n\n@media (prefers-reduced-motion: reduce) {\n  .ym-bubble,\n  .ym-card,\n  .ym-cap,\n  .ym-notice,\n  .ym-cap.is-leaving,\n  .ym-notice.is-leaving {\n    animation: none !important;\n  }\n  .ym-dock,\n  .ym-bubble {\n    transition: none !important;\n  }\n  .ym-skeleton i,\n  .ym-cap.is-loading .ym-cap-tr::after,\n  .ym-notice.is-info .ym-notice-dot {\n    animation: none !important;\n  }\n}\n\n@media (max-width: 560px) {\n  .ym-card {\n    width: calc(100vw - 20px);\n  }\n  .ym-dock {\n    width: var(--ym-anchor-width, calc(100vw - 20px));\n  }\n  .ym-cap {\n    padding: 8px 14px 9px;\n  }\n  .ym-notice {\n    border-radius: 14px;\n  }\n}\n';

  // src/shared/config.js
  var DEFAULT_SETTINGS = Object.freeze({
    engine: "free",
    baseUrl: "https://api.openai.com/v1",
    apiKey: "",
    chatModel: "gpt-4o-mini",
    sttBaseUrl: "",
    sttApiKey: "",
    sttModel: "whisper-1",
    sourceLang: "auto",
    targetLang: "zh-CN",
    selectionEnabled: true,
    bilingual: true,
    subtitleSize: "md",
    subtitleTheme: "cinema"
  });
  var LANGUAGES = Object.freeze([
    { code: "auto", label: "\u81EA\u52A8\u68C0\u6D4B", stt: "" },
    { code: "zh-CN", label: "\u7B80\u4F53\u4E2D\u6587", stt: "zh" },
    { code: "zh-TW", label: "\u7E41\u9AD4\u4E2D\u6587", stt: "zh" },
    { code: "en", label: "English", stt: "en" },
    { code: "ja", label: "\u65E5\u672C\u8A9E", stt: "ja" },
    { code: "ko", label: "\uD55C\uAD6D\uC5B4", stt: "ko" },
    { code: "es", label: "Espa\xF1ol", stt: "es" },
    { code: "fr", label: "Fran\xE7ais", stt: "fr" },
    { code: "de", label: "Deutsch", stt: "de" },
    { code: "ru", label: "\u0420\u0443\u0441\u0441\u043A\u0438\u0439", stt: "ru" },
    { code: "pt", label: "Portugu\xEAs", stt: "pt" },
    { code: "it", label: "Italiano", stt: "it" },
    { code: "ar", label: "\u0627\u0644\u0639\u0631\u0628\u064A\u0629", stt: "ar" },
    { code: "th", label: "\u0E44\u0E17\u0E22", stt: "th" },
    { code: "vi", label: "Ti\u1EBFng Vi\u1EC7t", stt: "vi" }
  ]);
  var TARGET_LANGUAGES = Object.freeze(LANGUAGES.filter((l) => l.code !== "auto"));
  var SUBTITLE_SIZES = Object.freeze(["sm", "md", "lg"]);
  var SUBTITLE_THEMES = Object.freeze(["cinema", "outline", "paper"]);
  var LOCAL_STT = Object.freeze({
    baseUrl: "http://127.0.0.1:8765/v1",
    healthUrl: "http://127.0.0.1:8765/health",
    model: "sensevoice",
    label: "\u672C\u5730\u6A21\u578B\uFF08SenseVoice\uFF09"
  });
  var LOCAL_TRANSLATE = Object.freeze({
    endpoint: "http://127.0.0.1:8765/v1/translate",
    healthUrl: "http://127.0.0.1:8765/health",
    model: "nllb",
    modelName: "NLLB-200",
    label: "\u672C\u673A\u7FFB\u8BD1\u6A21\u578B\uFF08NLLB-200\uFF09"
  });
  var PROVIDERS = Object.freeze([
    {
      id: "openai",
      name: "OpenAI",
      baseUrl: "https://api.openai.com/v1",
      chatModel: "gpt-4o-mini",
      sttModel: "whisper-1",
      note: "\u7FFB\u8BD1\u4E0E\u542C\u8BD1\u5F00\u7BB1\u5373\u7528"
    },
    {
      id: "deepseek",
      name: "DeepSeek",
      baseUrl: "https://api.deepseek.com/v1",
      chatModel: "deepseek-chat",
      sttModel: "",
      note: "\u7FFB\u8BD1\u6027\u4EF7\u6BD4\u9AD8\uFF1B\u542C\u8BD1\u9700\u53E6\u914D\u8BED\u97F3\u8BC6\u522B"
    },
    {
      id: "groq",
      name: "Groq",
      baseUrl: "https://api.groq.com/openai/v1",
      chatModel: "llama-3.3-70b-versatile",
      sttModel: "whisper-large-v3-turbo",
      note: "\u54CD\u5E94\u5FEB\uFF0C\u542C\u8BD1\u5EF6\u8FDF\u4F4E"
    },
    {
      id: "custom",
      name: "\u81EA\u5B9A\u4E49",
      baseUrl: "",
      chatModel: "",
      sttModel: "",
      note: "\u4EFB\u610F OpenAI \u517C\u5BB9\u63A5\u53E3"
    }
  ]);
  var FREE_LANG_MAP = Object.freeze({
    "zh-CN": "zh-CN",
    "zh-TW": "zh-TW",
    en: "en",
    ja: "ja",
    ko: "ko",
    es: "es",
    fr: "fr",
    de: "de",
    ru: "ru",
    pt: "pt-BR",
    it: "it",
    ar: "ar",
    th: "th",
    vi: "vi"
  });
  function normalizeBaseUrl(value) {
    let url = String(value == null ? "" : value).trim();
    if (!url) return "";
    if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(url)) url = `https://${url}`;
    url = url.replace(/\/+$/, "");
    return url;
  }
  function pickString(value, fallback) {
    return typeof value === "string" ? value.trim() : fallback;
  }
  function pickBool(value, fallback) {
    return typeof value === "boolean" ? value : fallback;
  }
  function normalizeSettings(raw) {
    const input = raw && typeof raw === "object" ? raw : {};
    const merged = { ...DEFAULT_SETTINGS, ...input };
    const engine = merged.engine === "ai" ? "ai" : "free";
    const sourceLang = LANGUAGES.some((l) => l.code === merged.sourceLang) ? merged.sourceLang : DEFAULT_SETTINGS.sourceLang;
    const targetLang = TARGET_LANGUAGES.some((l) => l.code === merged.targetLang) ? merged.targetLang : DEFAULT_SETTINGS.targetLang;
    const subtitleSize = SUBTITLE_SIZES.includes(merged.subtitleSize) ? merged.subtitleSize : DEFAULT_SETTINGS.subtitleSize;
    const subtitleTheme = SUBTITLE_THEMES.includes(merged.subtitleTheme) ? merged.subtitleTheme : DEFAULT_SETTINGS.subtitleTheme;
    return {
      engine,
      baseUrl: normalizeBaseUrl(merged.baseUrl) || DEFAULT_SETTINGS.baseUrl,
      apiKey: pickString(input.apiKey, DEFAULT_SETTINGS.apiKey),
      chatModel: pickString(input.chatModel, DEFAULT_SETTINGS.chatModel),
      sttBaseUrl: normalizeBaseUrl(input.sttBaseUrl !== void 0 ? input.sttBaseUrl : DEFAULT_SETTINGS.sttBaseUrl),
      sttApiKey: pickString(input.sttApiKey, DEFAULT_SETTINGS.sttApiKey),
      sttModel: input.sttModel === void 0 ? DEFAULT_SETTINGS.sttModel : String(input.sttModel).trim(),
      sourceLang,
      targetLang,
      selectionEnabled: pickBool(input.selectionEnabled, DEFAULT_SETTINGS.selectionEnabled),
      bilingual: pickBool(input.bilingual, DEFAULT_SETTINGS.bilingual),
      subtitleSize,
      subtitleTheme
    };
  }
  function sameLanguage(sourceLang, targetLang) {
    return sourceLang !== "auto" && sourceLang === targetLang;
  }
  function isMostlyTargetScript(text, targetLang) {
    const chars = String(text || "").replace(/\s+/g, "");
    if (!chars) return false;
    const total = chars.length;
    if (targetLang === "zh-CN" || targetLang === "zh-TW") {
      const cjk = chars.match(/[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/g);
      return Boolean(cjk && cjk.length / total > 0.45);
    }
    if (targetLang === "ja") {
      const kana = chars.match(/[\u3040-\u30ff\u31f0-\u31ff]/g);
      const cjk = chars.match(/[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/g);
      return Boolean(kana && kana.length > 0 && (kana.length + (cjk ? cjk.length : 0)) / total > 0.4);
    }
    if (targetLang === "ko") {
      const hangul = chars.match(/[\uac00-\ud7af\u1100-\u11ff\u3130-\u318f]/g);
      return Boolean(hangul && hangul.length / total > 0.45);
    }
    return false;
  }
  function shouldSkipText(text, settings) {
    const s = normalizeSettings(settings);
    const clean = String(text || "").trim();
    if (clean.length < 2) return true;
    if (!new RegExp("\\p{L}", "u").test(clean)) return true;
    if (/^(https?:\/\/|www\.)\S+$/i.test(clean)) return true;
    if (sameLanguage(s.sourceLang, s.targetLang)) return true;
    if (s.sourceLang === "auto" && isMostlyTargetScript(clean, s.targetLang)) return true;
    return false;
  }

  // src/content/overlay.js
  function normalizeForCompare(value) {
    return String(value || "").replace(/\s+/g, " ").trim();
  }
  function buildCaptionElement() {
    const el = document.createElement("div");
    el.className = "ym-cap";
    el.setAttribute("role", "status");
    el.setAttribute("aria-live", "polite");
    const main = document.createElement("div");
    main.className = "ym-cap-main";
    const tr = document.createElement("div");
    tr.className = "ym-cap-tr";
    const src = document.createElement("div");
    src.className = "ym-cap-src";
    const badge = document.createElement("div");
    badge.className = "ym-cap-badge";
    badge.hidden = true;
    main.append(tr, src, badge);
    el.append(main);
    return el;
  }
  var Overlay = class {
    constructor(stage, host) {
      this.host = host;
      this.entries = /* @__PURE__ */ new Map();
      this.notices = /* @__PURE__ */ new Map();
      this.entryEls = /* @__PURE__ */ new Map();
      this.noticeEls = /* @__PURE__ */ new Map();
      this.popoverActive = false;
      this.anchorActive = false;
      this.dock = document.createElement("div");
      this.dock.className = "ym-dock is-empty";
      this.dock.setAttribute("data-yimu-ui", "");
      this.dock.setAttribute("data-theme", "cinema");
      this.dock.setAttribute("data-size", "md");
      this.dock.setAttribute("data-bilingual", "true");
      this.noticeBox = document.createElement("div");
      this.noticeBox.className = "ym-notices";
      this.captionBox = document.createElement("div");
      this.captionBox.className = "ym-captions";
      this.dock.append(this.noticeBox, this.captionBox);
      stage.append(this.dock);
      this.timer = setInterval(() => this.sweep(), 220);
      this.onFullscreen = () => this.syncHostParent();
      document.addEventListener("fullscreenchange", this.onFullscreen, true);
      document.addEventListener("webkitfullscreenchange", this.onFullscreen, true);
    }
    setStyle({ theme, size, bilingual } = {}) {
      if (theme) this.dock.setAttribute("data-theme", theme);
      if (size) this.dock.setAttribute("data-size", size);
      if (typeof bilingual === "boolean") this.dock.setAttribute("data-bilingual", bilingual ? "true" : "false");
    }
    clearDockAnchor() {
      if (!this.anchorActive) return;
      this.dock.style.removeProperty("--ym-anchor-left");
      this.dock.style.removeProperty("--ym-anchor-bottom");
      this.dock.style.removeProperty("--ym-anchor-width");
      this.anchorActive = false;
    }
    /**
     * Anchor the subtitle dock to the active video's rectangle (windowed playback) so subtitles
     * always sit just above the video's bottom edge. Pass null in fullscreen / when no video exists.
     */
    setDockAnchor(rect) {
      if (!rect) {
        this.clearDockAnchor();
        return;
      }
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      if (!vw || !vh || rect.bottom < 60 || rect.top > vh - 60 || rect.right < 80 || rect.left > vw - 80) {
        this.clearDockAnchor();
        return;
      }
      const halfMax = Math.min(170, vw / 2);
      const centerX = Math.min(Math.max(rect.left + rect.width / 2, halfMax), vw - halfMax);
      const margin = Math.min(74, Math.max(18, rect.height * 0.085 + 12));
      const bottom = Math.max(14, Math.min(vh - rect.bottom + margin, vh * 0.5));
      const width = Math.max(220, Math.min(920, rect.width - 24, vw - 32));
      this.dock.style.setProperty("--ym-anchor-left", `${Math.round(centerX)}px`);
      this.dock.style.setProperty("--ym-anchor-bottom", `${Math.round(bottom)}px`);
      this.dock.style.setProperty("--ym-anchor-width", `${Math.round(width)}px`);
      this.anchorActive = true;
    }
    hasEntry(id) {
      return this.entries.has(id);
    }
    getEntry(id) {
      const entry = this.entries.get(id);
      return entry ? { ...entry } : null;
    }
    setEntry(id, data = {}, ttlMs = 0) {
      const previous = this.entries.get(id);
      const merged = {
        original: "",
        translation: "",
        loading: false,
        degraded: false,
        ...previous || {},
        ...data
      };
      const ttl = ttlMs > 0 ? ttlMs : data.ttlMs !== void 0 ? Number(data.ttlMs) : previous ? previous.ttlMs : 0;
      merged.ttlMs = ttl > 0 ? ttl : 0;
      merged.expiresAt = merged.ttlMs > 0 ? Date.now() + merged.ttlMs : 0;
      if (!previous) this.entries.set(id, merged);
      else this.entries.set(id, merged);
      let el = this.entryEls.get(id);
      if (!el) {
        el = buildCaptionElement();
        el.dataset.entryId = id;
        this.entryEls.set(id, el);
        this.captionBox.append(el);
      }
      this.updateEntryElement(el, merged);
      this.updateDockVisibility();
    }
    touchEntry(id, ttlMs) {
      const entry = this.entries.get(id);
      if (!entry) return false;
      const ttl = Math.max(0, Number(ttlMs) || 0);
      entry.ttlMs = ttl;
      entry.expiresAt = ttl > 0 ? Date.now() + ttl : 0;
      return true;
    }
    updateEntryElement(el, entry) {
      const tr = el.querySelector(".ym-cap-tr");
      const src = el.querySelector(".ym-cap-src");
      const badge = el.querySelector(".ym-cap-badge");
      const original = String(entry.original || "");
      const translated = String(entry.translation || "");
      const degraded = Boolean(entry.degraded);
      const loading = Boolean(entry.loading) && !degraded;
      el.classList.toggle("is-degraded", degraded);
      el.classList.toggle("is-loading", loading);
      if (loading && !translated) {
        tr.textContent = "\u7FFB\u8BD1\u4E2D";
        tr.classList.add("is-placeholder");
      } else {
        tr.textContent = translated || original;
        tr.classList.remove("is-placeholder");
      }
      const sameAsSource = Boolean(translated) && normalizeForCompare(translated) === normalizeForCompare(original);
      src.textContent = original;
      src.hidden = degraded || sameAsSource || !original.trim();
      badge.hidden = !degraded;
      badge.textContent = degraded ? "\u5B57\u5E55\u7FFB\u8BD1\u6682\u4E0D\u53EF\u7528 \xB7 \u663E\u793A\u539F\u6587" : "";
    }
    removeEntry(id) {
      if (!this.entries.has(id)) return;
      this.entries.delete(id);
      const el = this.entryEls.get(id);
      if (el) {
        this.entryEls.delete(id);
        el.classList.add("is-leaving");
        setTimeout(() => {
          if (el.parentNode) el.remove();
        }, 180);
      }
      this.updateDockVisibility();
    }
    removeEntriesByPrefix(prefix) {
      for (const id of Array.from(this.entries.keys())) {
        if (id.startsWith(prefix)) this.removeEntry(id);
      }
    }
    trimEntriesByPrefix(prefix, max) {
      const ids = Array.from(this.entries.keys()).filter((id) => id.startsWith(prefix));
      while (ids.length > max) {
        const oldest = ids.shift();
        this.removeEntry(oldest);
      }
    }
    setNotice(id, data = {}) {
      const previous = this.notices.get(id);
      const item = {
        text: String(data.text || ""),
        tone: ["info", "warn", "error", "success"].includes(data.tone) ? data.tone : "info",
        ttl: data.ttl !== void 0 ? Number(data.ttl) || 0 : previous ? previous.ttl : 0
      };
      item.expiresAt = item.ttl > 0 ? Date.now() + item.ttl : 0;
      this.notices.set(id, item);
      let el = this.noticeEls.get(id);
      if (!el) {
        el = document.createElement("div");
        el.className = "ym-notice";
        el.setAttribute("role", "status");
        const dot = document.createElement("span");
        dot.className = "ym-notice-dot";
        const text = document.createElement("span");
        text.className = "ym-notice-text";
        el.append(dot, text);
        this.noticeEls.set(id, el);
        this.noticeBox.append(el);
      }
      el.className = `ym-notice is-${item.tone}`;
      el.querySelector(".ym-notice-text").textContent = item.text;
      this.updateDockVisibility();
    }
    removeNotice(id) {
      if (!this.notices.has(id)) return;
      this.notices.delete(id);
      const el = this.noticeEls.get(id);
      if (el) {
        this.noticeEls.delete(id);
        el.classList.add("is-leaving");
        setTimeout(() => {
          if (el.parentNode) el.remove();
        }, 180);
      }
      this.updateDockVisibility();
    }
    updateDockVisibility() {
      const empty = this.entries.size === 0 && this.notices.size === 0;
      this.dock.classList.toggle("is-empty", empty);
    }
    sweep() {
      const now = Date.now();
      for (const [id, entry] of Array.from(this.entries.entries())) {
        if (entry.expiresAt && now >= entry.expiresAt) this.removeEntry(id);
      }
      for (const [id, notice] of Array.from(this.notices.entries())) {
        if (notice.expiresAt && now >= notice.expiresAt) this.removeNotice(id);
      }
    }
    disablePopover() {
      if (!this.host.hasAttribute("popover")) {
        this.popoverActive = false;
        return;
      }
      try {
        if (this.host.matches(":popover-open")) this.host.hidePopover();
      } catch {
      }
      this.host.removeAttribute("popover");
      this.popoverActive = false;
    }
    tryEnablePopover() {
      if (this.popoverActive) return;
      this.host.setAttribute("popover", "manual");
      try {
        this.host.showPopover();
        this.popoverActive = true;
      } catch {
        this.host.removeAttribute("popover");
        this.popoverActive = false;
      }
    }
    /**
     * Keep the overlay visible when the page enters fullscreen.
     * Container fullscreen (YouTube, Bilibili, custom players) can host the overlay directly.
     * Native <video> fullscreen uses a manual popover so the overlay sits in the top layer above it.
     */
    syncHostParent() {
      const fs = document.fullscreenElement || document.webkitFullscreenElement || null;
      if (fs && fs.tagName !== "VIDEO") {
        this.disablePopover();
        if (this.host.parentNode !== fs) {
          try {
            fs.appendChild(this.host);
          } catch {
            if (this.host.parentNode !== document.documentElement) document.documentElement.appendChild(this.host);
          }
        }
        return;
      }
      if (this.host.parentNode !== document.documentElement) {
        document.documentElement.appendChild(this.host);
      }
      if (fs && fs.tagName === "VIDEO") this.tryEnablePopover();
      else this.disablePopover();
    }
  };

  // src/content/page-translator.js
  var MAX_JOBS = 800;
  var BATCH_ITEMS = 24;
  var BATCH_CHARS = 3e3;
  var BLOCK_MAX_CHARS = 3e3;
  var TEXT_MAX_CHARS = 2500;
  var TEXT_BLOCK_TAGS = /* @__PURE__ */ new Set([
    "P",
    "H1",
    "H2",
    "H3",
    "H4",
    "H5",
    "H6",
    "LI",
    "BLOCKQUOTE",
    "FIGCAPTION",
    "TD",
    "TH",
    "DT",
    "DD",
    "CAPTION",
    "SUMMARY",
    "ADDRESS"
  ]);
  var SKIP_TAGS = /* @__PURE__ */ new Set([
    "SCRIPT",
    "STYLE",
    "NOSCRIPT",
    "TEMPLATE",
    "TEXTAREA",
    "SELECT",
    "OPTION",
    "CODE",
    "PRE",
    "SVG",
    "CANVAS",
    "IFRAME",
    "OBJECT",
    "EMBED",
    "VIDEO",
    "AUDIO",
    "KBD",
    "SAMP",
    "VAR",
    "MATH",
    "HEAD",
    "TITLE",
    "META",
    "LINK",
    "BASE",
    "MAP",
    "AREA",
    "DATALIST",
    "PROGRESS",
    "METER"
  ]);
  var NON_BLOCK_DISPLAYS = /* @__PURE__ */ new Set([
    "inline",
    "inline-block",
    "inline-flex",
    "inline-grid",
    "inline-table",
    "contents",
    "ruby",
    "ruby-text",
    "ruby-base",
    "ruby-base-container",
    "ruby-text-container",
    "none"
  ]);
  var SKIP_DESCENDANT_SELECTOR = [
    "code",
    "pre",
    "svg",
    "canvas",
    "iframe",
    "video",
    "audio",
    "script",
    "style",
    "noscript",
    "textarea",
    "select",
    "[data-yimu-ui]",
    '[translate="no"]',
    ".notranslate",
    '[contenteditable="true"]',
    '[contenteditable=""]',
    '[aria-hidden="true"]'
  ].join(",");
  var SKIP_ROOT_SELECTOR = [
    "[data-yimu-ui]",
    '[translate="no"]',
    ".notranslate",
    '[contenteditable="true"]',
    '[contenteditable=""]',
    '[aria-hidden="true"]',
    "script",
    "style",
    "noscript",
    "code",
    "pre",
    "textarea",
    "select"
  ].join(",");
  function normalizeSpace(value) {
    return String(value == null ? "" : value).replace(/\s+/g, " ").trim();
  }
  function readElementText(root) {
    let out = "";
    const visit = (node) => {
      if (node.nodeType === Node.TEXT_NODE) {
        out += node.nodeValue || "";
        return;
      }
      if (node.nodeType !== Node.ELEMENT_NODE) return;
      const tag = node.tagName;
      if (tag === "BR") {
        out += " ";
        return;
      }
      if (SKIP_TAGS.has(tag)) return;
      for (const child of node.childNodes) visit(child);
    };
    for (const child of root.childNodes) visit(child);
    return normalizeSpace(out);
  }
  var PageTranslator = class {
    constructor({ store, translate, host }) {
      this.store = store;
      this.translate = translate;
      this.host = host;
      this.active = false;
      this.collecting = false;
      this.processing = false;
      this.mutating = false;
      this.runId = 0;
      this.error = "";
      this.errorCode = "";
      this.total = 0;
      this.done = 0;
      this.failed = 0;
      this.jobCount = 0;
      this.queue = [];
      this.records = [];
      this.observer = null;
      this.seenNodes = /* @__PURE__ */ new WeakSet();
      this.seenPlaceholders = /* @__PURE__ */ new WeakSet();
      this.processedBlocks = /* @__PURE__ */ new WeakSet();
    }
    getState() {
      return {
        active: this.active,
        total: this.total,
        done: this.done,
        failed: this.failed,
        error: this.error,
        code: this.errorCode,
        translated: this.records.length
      };
    }
    isTranslatable(text) {
      if (!text || text.length < 2 || text.length > BLOCK_MAX_CHARS) return false;
      if (!new RegExp("\\p{L}", "u").test(text)) return false;
      return !shouldSkipText(text, this.store.value);
    }
    shouldSkipElement(el) {
      if (!el || el.nodeType !== Node.ELEMENT_NODE) return true;
      if (SKIP_TAGS.has(el.tagName)) return true;
      if (el.hasAttribute("data-yimu-ui")) return true;
      if (el.classList && el.classList.contains("notranslate")) return true;
      const translateAttr = el.getAttribute("translate");
      if (translateAttr && translateAttr.toLowerCase() === "no") return true;
      const editable = el.getAttribute("contenteditable");
      if (editable !== null && editable !== "false") return true;
      if (el.getAttribute("aria-hidden") === "true") return true;
      return false;
    }
    isHiddenElement(el) {
      let style;
      try {
        style = getComputedStyle(el);
      } catch {
        return false;
      }
      return style.display === "none" || style.visibility === "hidden" || style.visibility === "collapse";
    }
    isLeafTextBlock(el) {
      if (!TEXT_BLOCK_TAGS.has(el.tagName)) return false;
      for (const child of el.children) {
        if (SKIP_TAGS.has(child.tagName) || this.shouldSkipElement(child)) return false;
        let display = "";
        try {
          display = getComputedStyle(child).display;
        } catch {
          display = "inline";
        }
        if (!NON_BLOCK_DISPLAYS.has(display)) return false;
      }
      if (el.querySelector(SKIP_DESCENDANT_SELECTOR)) return false;
      const text = readElementText(el);
      if (text.length > BLOCK_MAX_CHARS) return false;
      return this.isTranslatable(text);
    }
    enqueue(jobs) {
      if (!this.active || this.error) return;
      if (!jobs || !jobs.length) return;
      const room = MAX_JOBS - this.jobCount;
      if (room <= 0) return;
      const list = jobs.length > room ? jobs.slice(0, room) : jobs;
      this.jobCount += list.length;
      this.total += list.length;
      for (const job of list) this.queue.push(job);
      this.kick();
    }
    addBlock(el) {
      const text = readElementText(el);
      if (!this.isTranslatable(text)) return;
      if (this.processedBlocks.has(el)) return;
      this.processedBlocks.add(el);
      const record = {
        type: "block",
        el,
        originalHTML: "",
        originalText: text,
        applied: ""
      };
      const job = {
        text,
        apply: (translated) => {
          const clean = normalizeSpace(translated);
          if (!clean || clean === text) return;
          record.originalHTML = el.innerHTML;
          record.originalText = text;
          record.applied = translated;
          el.textContent = translated;
          this.records.push(record);
        }
      };
      this.enqueue([job]);
    }
    addTextNode(node) {
      if (!node || node.nodeType !== Node.TEXT_NODE) return;
      if (this.seenNodes.has(node)) return;
      const parent = node.parentElement;
      if (!parent) return;
      const original = node.nodeValue || "";
      const core = normalizeSpace(original);
      if (core.length > TEXT_MAX_CHARS) return;
      if (!this.isTranslatable(core)) return;
      this.seenNodes.add(node);
      const match = original.match(/^(\s*)([\s\S]*?)(\s*)$/);
      const lead = match ? match[1] : "";
      const trail = match ? match[3] : "";
      const job = {
        text: core,
        apply: (translated) => {
          if (normalizeSpace(translated) === core) return;
          if (!node.isConnected || node.nodeValue !== original) return;
          const value = `${lead}${translated}${trail}`;
          node.nodeValue = value;
          this.records.push({ type: "text", node, original, applied: value });
        }
      };
      this.enqueue([job]);
    }
    addPlaceholder(el) {
      if (!el.hasAttribute("placeholder")) return;
      if (this.seenPlaceholders.has(el)) return;
      const original = el.getAttribute("placeholder") || "";
      const text = normalizeSpace(original);
      if (!text || !this.isTranslatable(text)) return;
      this.seenPlaceholders.add(el);
      const job = {
        text,
        apply: (translated) => {
          if (normalizeSpace(translated) === text) return;
          if (el.getAttribute("placeholder") !== original) return;
          el.setAttribute("placeholder", translated);
          this.records.push({ type: "attr", el, attr: "placeholder", original, applied: translated });
        }
      };
      this.enqueue([job]);
    }
    walk(el) {
      if (!el || el.nodeType !== Node.ELEMENT_NODE) return;
      if (this.jobCount >= MAX_JOBS) return;
      if (el.tagName === "INPUT" || el.tagName === "TEXTAREA") {
        if (!this.isHiddenElement(el)) this.addPlaceholder(el);
        return;
      }
      if (this.shouldSkipElement(el)) return;
      if (this.isHiddenElement(el)) return;
      if (this.isLeafTextBlock(el)) {
        this.addBlock(el);
        return;
      }
      for (const child of el.childNodes) {
        if (this.jobCount >= MAX_JOBS) return;
        if (child.nodeType === Node.TEXT_NODE) this.addTextNode(child);
        else if (child.nodeType === Node.ELEMENT_NODE && child.tagName !== "BR") this.walk(child);
      }
    }
    setupObserver() {
      if (this.observer) this.observer.disconnect();
      this.observer = new MutationObserver((mutations) => {
        if (!this.active || this.error || this.collecting || this.mutating) return;
        const roots = [];
        for (const mutation of mutations) {
          if (mutation.type !== "childList") continue;
          for (const node of mutation.addedNodes) {
            if (node.nodeType === Node.ELEMENT_NODE) {
              if (node.matches && node.matches("[data-yimu-ui]")) continue;
              roots.push(node);
            } else if (node.nodeType === Node.TEXT_NODE) {
              const parent = node.parentElement;
              if (!parent) continue;
              try {
                if (parent.closest(SKIP_ROOT_SELECTOR)) continue;
              } catch {
                continue;
              }
              roots.push(node);
            }
          }
        }
        if (!roots.length || !this.active) return;
        const wasCollecting = this.collecting;
        this.collecting = true;
        try {
          for (const root of roots) {
            if (root.nodeType === Node.ELEMENT_NODE) this.walk(root);
            else if (root.nodeType === Node.TEXT_NODE) this.addTextNode(root);
          }
        } finally {
          this.collecting = wasCollecting;
        }
        this.kick();
      });
      const target = document.body || document.documentElement;
      this.observer.observe(target, { childList: true, subtree: true });
    }
    disconnectObserver() {
      if (this.observer) {
        this.observer.disconnect();
        this.observer = null;
      }
    }
    kick() {
      if (!this.active || this.error || this.collecting || this.processing) return;
      if (!this.queue.length) return;
      const runId = this.runId;
      this.processing = true;
      this.processLoop(runId).catch((error) => {
        if (runId === this.runId && this.active) this.failWithError(error, []);
      }).finally(() => {
        if (runId !== this.runId) return;
        this.processing = false;
        if (this.active && !this.error && this.queue.length) this.kick();
      });
    }
    takeBatch() {
      const batch = [];
      let chars = 0;
      while (this.queue.length && batch.length < BATCH_ITEMS) {
        const next = this.queue[0];
        if (batch.length > 0 && chars + next.text.length > BATCH_CHARS) break;
        batch.push(this.queue.shift());
        chars += next.text.length;
      }
      return batch;
    }
    async processLoop(runId) {
      while (this.active && !this.error && runId === this.runId && this.queue.length) {
        const batch = this.takeBatch();
        if (!batch.length) break;
        let translations;
        try {
          translations = await this.translate(
            batch.map((job) => job.text),
            { domain: "page" }
          );
        } catch (error) {
          if (runId === this.runId && this.active) this.failWithError(error, batch);
          return;
        }
        if (!this.active || runId !== this.runId || this.error) return;
        this.mutating = true;
        try {
          for (let i = 0; i < batch.length; i += 1) {
            const value = typeof translations[i] === "string" ? translations[i].trim() : "";
            if (!value) {
              this.failed += 1;
              continue;
            }
            try {
              batch[i].apply(value);
              this.done += 1;
            } catch {
              this.failed += 1;
            }
          }
        } finally {
          queueMicrotask(() => {
            if (runId === this.runId) this.mutating = false;
          });
        }
      }
    }
    failWithError(error, batch) {
      if (this.error) return;
      this.error = error && error.message || "\u7FFB\u8BD1\u5931\u8D25\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5";
      this.errorCode = error && error.code || "error";
      if (batch && batch.length) this.failed += batch.length;
      this.queue.length = 0;
      this.total = this.done + this.failed;
      this.disconnectObserver();
    }
    start() {
      if (this.active) return this.getState();
      this.runId += 1;
      this.active = true;
      this.error = "";
      this.errorCode = "";
      this.total = 0;
      this.done = 0;
      this.failed = 0;
      this.jobCount = 0;
      this.queue = [];
      this.processing = false;
      this.mutating = false;
      this.records = [];
      this.seenNodes = /* @__PURE__ */ new WeakSet();
      this.seenPlaceholders = /* @__PURE__ */ new WeakSet();
      this.processedBlocks = /* @__PURE__ */ new WeakSet();
      const root = document.body || document.documentElement;
      this.collecting = true;
      try {
        this.walk(root);
      } finally {
        this.collecting = false;
      }
      if (this.jobCount === 0) {
        this.active = false;
        this.runId += 1;
        return { ...this.getState(), empty: true };
      }
      this.setupObserver();
      this.kick();
      return this.getState();
    }
    restore() {
      this.active = false;
      this.runId += 1;
      this.queue = [];
      this.jobCount = 0;
      this.processing = false;
      this.error = "";
      this.errorCode = "";
      this.disconnectObserver();
      const records = this.records.slice().reverse();
      this.records = [];
      for (const record of records) {
        try {
          if (record.type === "text") {
            if (record.node.isConnected && record.node.nodeValue === record.applied) {
              record.node.nodeValue = record.original;
            }
          } else if (record.type === "block") {
            if (record.el.isConnected && normalizeSpace(record.el.textContent) === normalizeSpace(record.applied)) {
              record.el.innerHTML = record.originalHTML;
            }
          } else if (record.type === "attr") {
            if (record.el.getAttribute(record.attr) === record.applied) {
              record.el.setAttribute(record.attr, record.original);
            }
          }
        } catch {
        }
      }
      this.total = 0;
      this.done = 0;
      this.failed = 0;
      return this.getState();
    }
  };

  // src/content/stream-translator.js
  var BATCH_ITEMS2 = 12;
  var BATCH_CHARS2 = 700;
  var MAX_PENDING = 80;
  var MAX_INFLIGHT = 2;
  var KICK_DELAY_MS = 65;
  var SCROLL_THROTTLE_MS = 240;
  var MAX_TEXT_CHARS = 600;
  var GENERIC_SCAN_LIMIT = 900;
  var SKIP_TAGS2 = /* @__PURE__ */ new Set([
    "SCRIPT",
    "STYLE",
    "NOSCRIPT",
    "TEMPLATE",
    "TEXTAREA",
    "SELECT",
    "OPTION",
    "CODE",
    "PRE",
    "SVG",
    "CANVAS",
    "IFRAME",
    "OBJECT",
    "EMBED",
    "VIDEO",
    "AUDIO",
    "KBD",
    "SAMP",
    "VAR",
    "MATH",
    "HEAD",
    "TITLE",
    "META",
    "LINK",
    "BASE",
    "MAP",
    "AREA",
    "DATALIST",
    "PROGRESS",
    "METER",
    "INPUT",
    "BUTTON"
  ]);
  var SKIP_CLOSEST = [
    "[data-yimu-ui]",
    '[translate="no"]',
    ".notranslate",
    '[contenteditable="true"]',
    '[contenteditable=""]',
    '[aria-hidden="true"]',
    "script",
    "style",
    "noscript",
    "code",
    "pre",
    "svg",
    "canvas",
    "textarea",
    "select",
    "option",
    "button",
    "input",
    "kbd",
    "samp"
  ].join(",");
  var GENERIC_SKIP_CLOSEST = [
    SKIP_CLOSEST,
    "a",
    "nav",
    "header",
    "footer",
    "label",
    '[role="button"]',
    '[role="navigation"]',
    '[role="menu"]',
    '[class*="username" i]',
    '[class*="user-name" i]',
    '[class*="timestamp" i]',
    '[class*="chat-author" i]',
    '[data-a-target="chat-username"]'
  ].join(",");
  var TWITCH_ROW_SELECTOR = ".chat-line__message";
  var TWITCH_TARGET_SELECTOR = '[data-a-target="chat-message-text"], .text-fragment';
  var TWITCH_IGNORE_SELECTOR = '.chat-author__display-name, .chat-line__username, .chat-line__message--badges, [data-a-target="chat-username"], [class*="timestamp" i], [class*="badge" i]';
  var YOUTUBE_ROW_SELECTOR = "yt-live-chat-text-message-renderer, yt-live-chat-paid-message-renderer, yt-live-chat-membership-item-renderer, yt-live-chat-paid-sticker-renderer";
  function normalizeText(value) {
    return String(value == null ? "" : value).replace(/\s+/g, " ").trim();
  }
  function isVisibleInViewport(el, margin = 120) {
    if (!el || !el.isConnected) return false;
    let rect;
    try {
      rect = el.getBoundingClientRect();
    } catch {
      return false;
    }
    if (!rect || rect.width === 0 && rect.height === 0) return false;
    const vw = window.innerWidth || document.documentElement.clientWidth || 0;
    const vh = window.innerHeight || document.documentElement.clientHeight || 0;
    return rect.bottom >= -margin && rect.top <= vh + margin && rect.right >= -margin && rect.left <= vw + margin;
  }
  function elementHasArea(el) {
    if (!el || !el.isConnected) return false;
    try {
      const rect = el.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0;
    } catch {
      return false;
    }
  }
  function resolveStreamAdapter(hostname = location.hostname, doc = document) {
    const hasTwitchRows = Boolean(
      doc && (doc.querySelector(TWITCH_ROW_SELECTOR) || doc.querySelector('[data-a-target="chat-line-message"]'))
    );
    if (/(^|\.)twitch\.tv$/i.test(hostname) || hasTwitchRows) {
      return {
        id: "twitch",
        label: "Twitch \u804A\u5929",
        jitter: false,
        isVisibleRow: (row) => elementHasArea(row) && isVisibleInViewport(row),
        collectRow: (row) => {
          const targets = [];
          const preferred = row.querySelectorAll(TWITCH_TARGET_SELECTOR);
          for (const el of preferred) {
            const ignored = el.closest(TWITCH_IGNORE_SELECTOR);
            if (ignored && row.contains(ignored) && ignored !== row) continue;
            targets.push(el);
          }
          if (!targets.length) {
            for (const child of row.querySelectorAll("span, div")) {
              if (child.children.length) continue;
              if (child.closest(TWITCH_IGNORE_SELECTOR)) continue;
              if (normalizeText(child.textContent)) targets.push(child);
            }
          }
          return targets;
        }
      };
    }
    if (/(^|\.)youtube\.com$/i.test(hostname) || Boolean(doc && doc.querySelector(YOUTUBE_ROW_SELECTOR))) {
      return {
        id: "youtube",
        label: "YouTube \u76F4\u64AD\u804A\u5929",
        isVisibleRow: (row) => elementHasArea(row) && isVisibleInViewport(row),
        collectRow: (row) => {
          const message = row.querySelector("#message");
          return message ? [message] : [];
        }
      };
    }
    return { id: "generic", label: "", collectRow: null };
  }
  var StreamTranslator = class {
    constructor({ store, translate }) {
      this.store = store;
      this.translate = translate;
      this.active = false;
      this.runId = 0;
      this.adapter = resolveStreamAdapter();
      this.error = "";
      this.errorCode = "";
      this.total = 0;
      this.done = 0;
      this.failed = 0;
      this.inFlight = 0;
      this.queue = [];
      this.records = [];
      this.nodeStates = /* @__PURE__ */ new WeakMap();
      this.observer = null;
      this.kickTimer = null;
      this.scrollTimer = null;
      this.scrollHandler = null;
      this.rowsSeen = 0;
    }
    getState() {
      return {
        active: this.active,
        site: this.adapter ? this.adapter.id : "generic",
        label: this.adapter ? this.adapter.label : "",
        total: this.total,
        done: this.done,
        failed: this.failed,
        pending: this.queue.length + this.inFlight,
        rows: this.rowsSeen,
        error: this.error,
        code: this.errorCode
      };
    }
    isIgnoredNode(node) {
      const parent = node && node.parentElement;
      if (!parent) return true;
      if (SKIP_TAGS2.has(parent.tagName)) return true;
      try {
        const selector = this.adapter && this.adapter.id === "generic" ? GENERIC_SKIP_CLOSEST : SKIP_CLOSEST;
        return Boolean(parent.closest(selector));
      } catch {
        return false;
      }
    }
    scheduleNode(node, { force = false } = {}) {
      if (!this.active || this.error) return false;
      if (!node || node.nodeType !== Node.TEXT_NODE || !node.isConnected) return false;
      if (this.isIgnoredNode(node)) return false;
      const raw = node.nodeValue || "";
      const core = normalizeText(raw);
      if (!core || core.length < 2 || core.length > MAX_TEXT_CHARS) return false;
      if (!new RegExp("\\p{L}", "u").test(core)) return false;
      if (shouldSkipText(core, this.store.value)) return false;
      const existing = this.nodeStates.get(node);
      if (existing) {
        if (existing.original === raw || existing.applied === raw) {
          if (!force) return false;
          if (existing.applied === raw) return false;
        }
      }
      const state = { original: raw, applied: "", status: "queued" };
      this.nodeStates.set(node, state);
      const job = {
        node,
        text: core,
        original: raw,
        state,
        applied: false
      };
      this.queue.push(job);
      this.total += 1;
      if (this.queue.length > MAX_PENDING) {
        const dropped = this.queue.splice(0, this.queue.length - MAX_PENDING);
        for (const old of dropped) {
          if (this.nodeStates.get(old.node) === old.state) this.nodeStates.delete(old.node);
        }
      }
      this.scheduleKick(KICK_DELAY_MS);
      return true;
    }
    collectTextNodes(rootEl) {
      if (!rootEl || !this.active || this.error) return;
      if (rootEl.nodeType === Node.TEXT_NODE) {
        this.scheduleNode(rootEl);
        return;
      }
      if (rootEl.nodeType !== Node.ELEMENT_NODE) return;
      if (!rootEl.isConnected) return;
      try {
        if (rootEl.matches(SKIP_CLOSEST)) return;
      } catch {
      }
      const walker = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT);
      let node = walker.nextNode();
      let guard = 0;
      while (node && guard < 200 && this.queue.length < MAX_PENDING) {
        guard += 1;
        this.scheduleNode(node);
        node = walker.nextNode();
      }
    }
    scanTwitchRows() {
      const rows = document.querySelectorAll(TWITCH_ROW_SELECTOR);
      let visibleRows = 0;
      for (const row of rows) {
        if (!this.adapter.isVisibleRow(row)) continue;
        visibleRows += 1;
        for (const target of this.adapter.collectRow(row)) {
          if (this.queue.length >= MAX_PENDING) break;
          this.collectTextNodes(target);
        }
        if (this.queue.length >= MAX_PENDING) break;
      }
      this.rowsSeen = visibleRows;
    }
    scanYouTubeRows() {
      const rows = document.querySelectorAll(YOUTUBE_ROW_SELECTOR);
      let visibleRows = 0;
      for (const row of rows) {
        if (!this.adapter.isVisibleRow(row)) continue;
        visibleRows += 1;
        for (const target of this.adapter.collectRow(row)) {
          if (this.queue.length >= MAX_PENDING) break;
          this.collectTextNodes(target);
        }
        if (this.queue.length >= MAX_PENDING) break;
      }
      this.rowsSeen = visibleRows;
    }
    scanGeneric() {
      if (!document.body) return;
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      let node = walker.nextNode();
      let visited = 0;
      let touched = 0;
      while (node && visited < GENERIC_SCAN_LIMIT && this.queue.length < MAX_PENDING) {
        visited += 1;
        const raw = node.nodeValue || "";
        if (raw.trim().length >= 2) {
          const existing = this.nodeStates.get(node);
          if (!existing && this.scheduleNode(node)) touched += 1;
        }
        node = walker.nextNode();
      }
      this.rowsSeen = touched;
    }
    scanVisible() {
      if (!this.active || this.error) return;
      if (this.adapter.id === "twitch") this.scanTwitchRows();
      else if (this.adapter.id === "youtube") this.scanYouTubeRows();
      else this.scanGeneric();
      if (this.queue.length) this.scheduleKick(KICK_DELAY_MS);
    }
    handleAddedNode(node) {
      if (!this.active || this.error || !node) return;
      if (node.nodeType === Node.TEXT_NODE) {
        if (this.adapter.id === "twitch" || this.adapter.id === "youtube") {
          const host = node.parentElement;
          if (!host) return;
          const target = host.closest(this.adapter.id === "twitch" ? TWITCH_TARGET_SELECTOR : "#message");
          if (!target) return;
          if (this.adapter.id === "twitch" && target.closest(TWITCH_IGNORE_SELECTOR)) return;
          this.collectTextNodes(target);
        } else {
          const parent = node.parentElement;
          if (parent && isVisibleInViewport(parent)) this.scheduleNode(node);
        }
        return;
      }
      if (node.nodeType !== Node.ELEMENT_NODE) return;
      if (node.hasAttribute && node.hasAttribute("data-yimu-ui")) return;
      if (this.adapter.id === "twitch") {
        const rows = [];
        if (node.matches && node.matches(TWITCH_ROW_SELECTOR)) rows.push(node);
        if (node.querySelectorAll) rows.push(...node.querySelectorAll(TWITCH_ROW_SELECTOR));
        if (rows.length) {
          for (const row of rows) {
            if (!this.adapter.isVisibleRow(row)) continue;
            for (const target of this.adapter.collectRow(row)) {
              if (this.queue.length >= MAX_PENDING) break;
              this.collectTextNodes(target);
            }
          }
          return;
        }
        const direct = node.closest ? node.closest(TWITCH_TARGET_SELECTOR) : null;
        if (direct) {
          const row = direct.closest(TWITCH_ROW_SELECTOR);
          if (row && this.adapter.isVisibleRow(row) && !direct.closest(TWITCH_IGNORE_SELECTOR)) {
            this.collectTextNodes(direct);
          }
        }
        return;
      }
      if (this.adapter.id === "youtube") {
        const rows = [];
        if (node.matches && node.matches(YOUTUBE_ROW_SELECTOR)) rows.push(node);
        if (node.querySelectorAll) rows.push(...node.querySelectorAll(YOUTUBE_ROW_SELECTOR));
        for (const row of rows) {
          if (!this.adapter.isVisibleRow(row)) continue;
          for (const target of this.adapter.collectRow(row)) {
            if (this.queue.length >= MAX_PENDING) break;
            this.collectTextNodes(target);
          }
        }
        return;
      }
      if (isVisibleInViewport(node)) {
        this.collectTextNodes(node);
        if (this.queue.length < MAX_PENDING) {
          for (const child of node.querySelectorAll("*")) {
            if (this.queue.length >= MAX_PENDING) break;
            if (child.children.length === 0 && isVisibleInViewport(child)) this.collectTextNodes(child);
          }
        }
      }
    }
    handleCharacterData(node) {
      if (!this.active || this.error || !node || node.nodeType !== Node.TEXT_NODE) return;
      const value = node.nodeValue || "";
      const existing = this.nodeStates.get(node);
      if (existing && (existing.applied === value || existing.original === value)) return;
      if (this.adapter.id === "twitch" || this.adapter.id === "youtube") {
        const host = node.parentElement;
        if (!host) return;
        const target = host.closest(this.adapter.id === "twitch" ? TWITCH_TARGET_SELECTOR : "#message");
        if (!target) return;
        if (this.adapter.id === "twitch") {
          const row = target.closest(TWITCH_ROW_SELECTOR);
          if (!row || !this.adapter.isVisibleRow(row) || target.closest(TWITCH_IGNORE_SELECTOR)) return;
        }
        this.scheduleNode(node, { force: true });
        return;
      }
      const parent = node.parentElement;
      if (parent && isVisibleInViewport(parent)) this.scheduleNode(node, { force: true });
    }
    setupObserver() {
      if (this.observer) this.observer.disconnect();
      this.observer = new MutationObserver((mutations) => {
        if (!this.active || this.error) return;
        let added = false;
        for (const mutation of mutations) {
          if (mutation.type === "childList") {
            for (const node of mutation.addedNodes) {
              this.handleAddedNode(node);
              added = true;
            }
          } else if (mutation.type === "characterData") {
            this.handleCharacterData(mutation.target);
            added = true;
          }
        }
        if (added && this.queue.length) this.scheduleKick(KICK_DELAY_MS);
      });
      const target = document.body || document.documentElement;
      this.observer.observe(target, { childList: true, subtree: true, characterData: true });
    }
    disconnectObserver() {
      if (this.observer) {
        this.observer.disconnect();
        this.observer = null;
      }
    }
    setupScrollListener() {
      this.scrollHandler = () => {
        if (!this.active || this.error || this.scrollTimer) return;
        this.scrollTimer = setTimeout(() => {
          this.scrollTimer = null;
          if (this.active && !this.error) this.scanVisible();
        }, SCROLL_THROTTLE_MS);
      };
      window.addEventListener("scroll", this.scrollHandler, true);
    }
    teardownScrollListener() {
      if (this.scrollHandler) window.removeEventListener("scroll", this.scrollHandler, true);
      this.scrollHandler = null;
      if (this.scrollTimer) {
        clearTimeout(this.scrollTimer);
        this.scrollTimer = null;
      }
    }
    scheduleKick(delay = KICK_DELAY_MS) {
      if (!this.active || this.error || this.kickTimer) return;
      this.kickTimer = setTimeout(() => {
        this.kickTimer = null;
        this.flush();
      }, delay);
    }
    takeBatch() {
      const batch = [];
      let chars = 0;
      while (this.queue.length && batch.length < BATCH_ITEMS2) {
        const next = this.queue[0];
        if (batch.length > 0 && chars + next.text.length > BATCH_CHARS2) break;
        batch.push(this.queue.shift());
        chars += next.text.length;
      }
      return batch;
    }
    flush() {
      if (!this.active || this.error) return;
      while (this.inFlight < MAX_INFLIGHT && this.queue.length) {
        const batch = this.takeBatch();
        if (!batch.length) break;
        this.runBatch(batch);
      }
    }
    async runBatch(batch) {
      const runId = this.runId;
      this.inFlight += 1;
      try {
        const translations = await this.translate(
          batch.map((job) => job.text),
          { domain: "stream" }
        );
        if (!this.active || this.error || runId !== this.runId) return;
        for (let i = 0; i < batch.length; i += 1) {
          const job = batch[i];
          if (!job || job.applied) continue;
          job.applied = true;
          const node = job.node;
          const value = typeof translations[i] === "string" ? translations[i].trim() : "";
          if (!node || !node.isConnected || node.nodeValue !== job.original || this.nodeStates.get(node) !== job.state) {
            this.failed += 1;
            continue;
          }
          if (!value || value === job.text) {
            job.state.status = "same";
            this.failed += 1;
            continue;
          }
          const match = job.original.match(/^(\s*)([\s\S]*?)(\s*)$/);
          const lead = match ? match[1] : "";
          const trail = match ? match[3] : "";
          const applied = `${lead}${value}${trail}`;
          try {
            node.nodeValue = applied;
            job.state.status = "done";
            job.state.applied = applied;
            this.records.push({ node, original: job.original, applied });
            this.done += 1;
          } catch {
            job.state.status = "error";
            this.failed += 1;
          }
        }
      } catch (error) {
        if (!this.active || runId !== this.runId) return;
        this.error = error && error.message || "\u5B9E\u65F6\u7FFB\u8BD1\u5931\u8D25\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5";
        this.errorCode = error && error.code || "error";
        this.failed += batch.length;
        this.queue.length = 0;
        if (this.kickTimer) {
          clearTimeout(this.kickTimer);
          this.kickTimer = null;
        }
      } finally {
        this.inFlight = Math.max(0, this.inFlight - 1);
        if (this.active && !this.error && this.queue.length) this.scheduleKick(0);
      }
    }
    start() {
      if (this.active) return this.getState();
      this.runId += 1;
      this.adapter = resolveStreamAdapter();
      this.active = true;
      this.error = "";
      this.errorCode = "";
      this.total = 0;
      this.done = 0;
      this.failed = 0;
      this.inFlight = 0;
      this.queue = [];
      this.records = [];
      this.nodeStates = /* @__PURE__ */ new WeakMap();
      this.rowsSeen = 0;
      this.setupObserver();
      this.setupScrollListener();
      this.scanVisible();
      if (this.queue.length) this.scheduleKick(0);
      return this.getState();
    }
    restore() {
      this.active = false;
      this.runId += 1;
      if (this.kickTimer) {
        clearTimeout(this.kickTimer);
        this.kickTimer = null;
      }
      this.queue = [];
      this.disconnectObserver();
      this.teardownScrollListener();
      const records = this.records.slice().reverse();
      this.records = [];
      for (const record of records) {
        try {
          if (record.node.isConnected && record.node.nodeValue === record.applied) {
            record.node.nodeValue = record.original;
          }
        } catch {
        }
      }
      this.nodeStates = /* @__PURE__ */ new WeakMap();
      this.error = "";
      this.errorCode = "";
      this.total = 0;
      this.done = 0;
      this.failed = 0;
      this.inFlight = 0;
      this.rowsSeen = 0;
      return this.getState();
    }
  };

  // src/content/selection.js
  var MARK_HTML = `<svg viewBox="0 0 128 128" aria-hidden="true"><path d="M47 32.5c0-3.6 3.9-5.8 7-4L93.5 55c3 1.8 3 6.2 0 8L54 89.5c-3.1 1.8-7-.4-7-4v-53Z" fill="#FF5B2E"/><rect x="34" y="99" width="46" height="8" rx="4" fill="#F7F1E6"/><circle cx="90" cy="103" r="5" fill="#FF5B2E"/></svg>`;
  var ICON_CLOSE = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>`;
  var ICON_COPY = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2.5"/><path d="M5 15V6.5A2.5 2.5 0 0 1 7.5 4H15"/></svg>`;
  var ICON_SPEAK = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6.5 9H3v6h3.5L11 19V5Z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/></svg>`;
  var ICON_STOP = `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2.4" fill="currentColor"/></svg>`;
  async function copyToClipboard(text) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch {
    }
    try {
      const area = document.createElement("textarea");
      area.value = text;
      area.setAttribute("readonly", "");
      area.setAttribute("data-yimu-ui", "");
      area.setAttribute("aria-hidden", "true");
      area.style.cssText = "position:fixed;left:-9999px;top:0;opacity:0;pointer-events:none;";
      document.documentElement.appendChild(area);
      area.focus({ preventScroll: true });
      area.select();
      area.setSelectionRange(0, area.value.length);
      const ok = document.execCommand("copy");
      area.remove();
      return ok;
    } catch {
      return false;
    }
  }
  var SelectionTranslator = class {
    constructor({ stage, shadowRoot, host, store, translate }) {
      this.stage = stage;
      this.shadowRoot = shadowRoot;
      this.host = host;
      this.store = store;
      this.translate = translate;
      this.pointerDown = false;
      this.bubbleVisible = false;
      this.cardOpen = false;
      this.bubbleText = "";
      this.bubbleAnchor = null;
      this.cardAnchor = null;
      this.lastAnchor = null;
      this.lastAnchorAt = 0;
      this.cardText = "";
      this.sourceText = "";
      this.translation = "";
      this.engine = "free";
      this.seq = 0;
      this.speaking = false;
      this.selTimer = null;
      this.build();
      this.bind();
    }
    build() {
      const bubble = document.createElement("button");
      bubble.type = "button";
      bubble.className = "ym-bubble";
      bubble.hidden = true;
      bubble.setAttribute("aria-label", "\u7528\u8BD1\u5E55\u7FFB\u8BD1\u6240\u9009\u6587\u672C");
      bubble.innerHTML = `<span class="ym-mark">${MARK_HTML}</span><span class="ym-bubble-label">\u7FFB\u8BD1</span>`;
      this.bubble = bubble;
      const card = document.createElement("div");
      card.className = "ym-card";
      card.hidden = true;
      card.setAttribute("role", "dialog");
      card.setAttribute("aria-label", "\u8BD1\u5E55\u7FFB\u8BD1\u5361\u7247");
      card.innerHTML = `
      <div class="ym-card-head">
        <div class="ym-card-brand">
          <span class="ym-mark">${MARK_HTML}</span>
          <span class="ym-card-name">\u8BD1\u5E55</span>
          <span class="ym-engine-chip">\u6781\u901F\u5F15\u64CE</span>
        </div>
        <button type="button" class="ym-icon-btn ym-card-close" aria-label="\u5173\u95ED\u7FFB\u8BD1\u5361\u7247" title="\u5173\u95ED">${ICON_CLOSE}</button>
      </div>
      <div class="ym-card-body">
        <div class="ym-source-block">
          <div class="ym-label">\u539F\u6587</div>
          <div class="ym-source"></div>
        </div>
        <div class="ym-label">\u8BD1\u6587</div>
        <div class="ym-result" aria-live="polite"></div>
        <div class="ym-result-note" hidden></div>
      </div>
      <div class="ym-card-foot">
        <button type="button" class="ym-chip-btn ym-copy" disabled><span class="ym-btn-icon">${ICON_COPY}</span><span class="ym-btn-text">\u590D\u5236\u8BD1\u6587</span></button>
        <button type="button" class="ym-chip-btn ym-speak" disabled><span class="ym-btn-icon">${ICON_SPEAK}</span><span class="ym-btn-text">\u6717\u8BFB</span></button>
        <span class="ym-foot-spacer"></span>
        <span class="ym-card-brandline">YIMU</span>
      </div>`;
      this.card = card;
      this.engineChip = card.querySelector(".ym-engine-chip");
      this.sourceEl = card.querySelector(".ym-source");
      this.resultEl = card.querySelector(".ym-result");
      this.resultNote = card.querySelector(".ym-result-note");
      this.copyBtn = card.querySelector(".ym-copy");
      this.speakBtn = card.querySelector(".ym-speak");
      this.closeBtn = card.querySelector(".ym-card-close");
      this.copyTextEl = this.copyBtn.querySelector(".ym-btn-text");
      this.speakTextEl = this.speakBtn.querySelector(".ym-btn-text");
      this.speakIconEl = this.speakBtn.querySelector(".ym-btn-icon");
      this.stage.append(bubble, card);
    }
    bind() {
      this.onDocPointerDown = (event) => {
        if (this.isInsideUi(event)) return;
        this.pointerDown = true;
        this.hideBubble();
        if (this.cardOpen) this.closeCard();
      };
      this.onDocPointerUp = (event) => {
        if (this.isInsideUi(event)) return;
        this.pointerDown = false;
        setTimeout(() => this.evaluateSelection(), 10);
      };
      this.onSelectionChange = () => {
        if (this.pointerDown) return;
        clearTimeout(this.selTimer);
        this.selTimer = setTimeout(() => this.evaluateSelection(), 240);
      };
      this.onDocKeyDown = (event) => {
        if (event.key === "Escape") {
          this.hideBubble();
          if (this.cardOpen) this.closeCard();
        }
      };
      this.onScroll = () => {
        if (this.bubbleVisible) this.hideBubble();
      };
      document.addEventListener("pointerdown", this.onDocPointerDown, true);
      document.addEventListener("pointerup", this.onDocPointerUp, true);
      document.addEventListener("selectionchange", this.onSelectionChange);
      document.addEventListener("keydown", this.onDocKeyDown, true);
      window.addEventListener("scroll", this.onScroll, true);
      this.bubble.addEventListener("pointerdown", (event) => {
        event.preventDefault();
        event.stopPropagation();
      });
      this.bubble.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        if (!this.bubbleText || this.bubble.disabled) return;
        const anchor = this.bubbleAnchor || this.lastAnchor;
        this.openCard(this.bubbleText, anchor);
      });
      this.closeBtn.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        this.closeCard();
      });
      this.copyBtn.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        this.handleCopy();
      });
      this.speakBtn.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        this.handleSpeak();
      });
    }
    isInsideUi(event) {
      const path = typeof event.composedPath === "function" ? event.composedPath() : [];
      return path.includes(this.host);
    }
    syncSettings(settings) {
      if (!settings.selectionEnabled) {
        this.hideBubble();
        if (this.cardOpen) this.closeCard();
      }
    }
    evaluateSelection() {
      if (this.pointerDown) return;
      if (!this.store.value.selectionEnabled) {
        this.hideBubble();
        return;
      }
      const selection = window.getSelection();
      if (!selection || selection.isCollapsed || !selection.rangeCount) {
        this.hideBubble();
        return;
      }
      const anchorNode = selection.anchorNode;
      if (anchorNode) {
        const root = typeof anchorNode.getRootNode === "function" ? anchorNode.getRootNode() : null;
        if (root === this.shadowRoot || this.shadowRoot.contains(anchorNode)) return;
      }
      const text = String(selection.toString() || "").replace(/\s+/g, " ").trim();
      if (!text || text.length < 1 || text.length > 2e3 || !new RegExp("\\p{L}", "u").test(text)) {
        this.hideBubble();
        return;
      }
      let rect;
      try {
        rect = selection.getRangeAt(0).getBoundingClientRect();
      } catch {
        return;
      }
      if (!rect || rect.width === 0 && rect.height === 0) return;
      const anchor = {
        left: rect.left,
        top: rect.top,
        right: rect.right,
        bottom: rect.bottom,
        width: rect.width,
        height: rect.height
      };
      this.lastAnchor = anchor;
      this.lastAnchorAt = Date.now();
      if (this.cardOpen && this.cardText === text) {
        this.hideBubble();
        return;
      }
      this.showBubble(text, anchor);
    }
    showBubble(text, anchor) {
      this.bubbleText = text;
      this.bubble.hidden = false;
      this.bubble.disabled = false;
      this.bubble.style.visibility = "hidden";
      this.bubble.style.left = "0px";
      this.bubble.style.top = "0px";
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const bw = this.bubble.offsetWidth || 104;
      const bh = this.bubble.offsetHeight || 38;
      let left = anchor.left;
      if (left + bw > vw - 8) left = anchor.right - bw;
      left = Math.max(8, Math.min(left, vw - bw - 8));
      let top = anchor.bottom + 8;
      if (top + bh > vh - 8) top = anchor.top - bh - 8;
      top = Math.max(8, Math.min(top, vh - bh - 8));
      this.bubble.style.left = `${Math.round(left)}px`;
      this.bubble.style.top = `${Math.round(top)}px`;
      this.bubble.style.visibility = "visible";
      this.bubbleAnchor = {
        left,
        top,
        right: left + bw,
        bottom: top + bh,
        width: bw,
        height: bh
      };
      this.bubbleVisible = true;
    }
    hideBubble() {
      if (!this.bubble.hidden) this.bubble.hidden = true;
      this.bubbleVisible = false;
    }
    async openCard(text, anchor) {
      const clean = String(text || "").replace(/\s+/g, " ").trim().slice(0, 2e3);
      if (!clean) return;
      this.hideBubble();
      this.stopSpeakingIfNeeded();
      this.seq += 1;
      const seq = this.seq;
      const settings = this.store.value;
      this.engine = settings.engine;
      this.cardOpen = true;
      this.cardText = clean;
      this.sourceText = clean;
      this.translation = "";
      this.cardAnchor = anchor || null;
      this.engineChip.textContent = settings.engine === "ai" ? "AI \u5927\u6A21\u578B" : "\u6781\u901F\u5F15\u64CE";
      this.engineChip.classList.toggle("is-ai", settings.engine === "ai");
      this.sourceEl.textContent = clean;
      this.sourceEl.scrollTop = 0;
      this.setLoading();
      this.card.hidden = false;
      this.card.style.visibility = "hidden";
      this.card.style.left = "0px";
      this.card.style.top = "0px";
      this.positionCard();
      if (seq === this.seq && this.cardOpen) this.card.style.visibility = "visible";
      try {
        const translations = await this.translate([clean], { domain: "selection" });
        if (seq !== this.seq || !this.cardOpen) return;
        const translation = String(translations && translations[0] || "").trim();
        if (!translation) throw new Error("\u6CA1\u6709\u83B7\u5F97\u8BD1\u6587\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5");
        this.translation = translation;
        this.setResult(translation);
        this.positionCard();
      } catch (error) {
        if (seq !== this.seq || !this.cardOpen) return;
        this.setError(error);
        this.positionCard();
      }
    }
    setLoading() {
      this.resultEl.classList.remove("is-error");
      this.resultEl.innerHTML = '<div class="ym-skeleton" aria-label="\u6B63\u5728\u7FFB\u8BD1"><i></i><i></i><i></i></div>';
      this.resultNote.hidden = true;
      this.copyBtn.disabled = true;
      this.speakBtn.disabled = true;
      this.copyTextEl.textContent = "\u590D\u5236\u8BD1\u6587";
    }
    setResult(translation) {
      this.resultEl.classList.remove("is-error");
      this.resultEl.textContent = translation;
      this.resultNote.hidden = true;
      this.copyBtn.disabled = false;
      this.speakBtn.disabled = !("speechSynthesis" in window);
    }
    setError(error) {
      const box = document.createElement("div");
      box.className = "ym-error-box";
      const title = document.createElement("strong");
      title.textContent = "\u7FFB\u8BD1\u6CA1\u6709\u6210\u529F";
      const message = document.createElement("div");
      message.textContent = error && error.message || "\u8BF7\u6C42\u5931\u8D25\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5";
      const tip = document.createElement("small");
      tip.textContent = this.engine === "ai" ? "\u8BF7\u5230\u6269\u5C55\u300C\u8BBE\u7F6E\u300D\u68C0\u67E5 API Key\u3001Base URL \u4E0E\u6A21\u578B\u540D\u79F0\u3002" : "\u514D\u8D39\u5F15\u64CE\u53EF\u80FD\u89E6\u53D1\u4E86\u989D\u5EA6\u9650\u5236\uFF0C\u53EF\u5728\u6269\u5C55\u300C\u8BBE\u7F6E\u300D\u4E2D\u5207\u6362\u5230 AI \u5F15\u64CE\u3002";
      box.append(title, message, tip);
      this.resultEl.classList.add("is-error");
      this.resultEl.replaceChildren(box);
      this.copyBtn.disabled = true;
      this.speakBtn.disabled = true;
    }
    positionCard() {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const margin = 12;
      const cardW = Math.min(372, vw - margin * 2);
      const cardH = Math.min(this.card.offsetHeight || 190, vh - margin * 2);
      const anchor = this.cardAnchor;
      let left;
      let top;
      if (anchor && Number.isFinite(anchor.left)) {
        left = anchor.left;
        if (left + cardW > vw - margin) left = vw - margin - cardW;
        left = Math.max(margin, Math.min(left, vw - margin - cardW));
        top = anchor.bottom + 9;
        if (top + cardH > vh - margin) {
          const above = anchor.top - 9 - cardH;
          top = above >= margin ? above : Math.max(margin, vh - margin - cardH);
        }
      } else {
        left = (vw - cardW) / 2;
        top = Math.max(margin, Math.min(84, vh - cardH - margin));
      }
      this.card.style.left = `${Math.round(left)}px`;
      this.card.style.top = `${Math.round(top)}px`;
    }
    closeCard() {
      if (!this.cardOpen) return;
      this.cardOpen = false;
      this.seq += 1;
      this.card.hidden = true;
      this.translation = "";
      this.stopSpeakingIfNeeded();
      this.resultEl.replaceChildren();
      this.copyBtn.disabled = true;
      this.speakBtn.disabled = true;
      this.copyTextEl.textContent = "\u590D\u5236\u8BD1\u6587";
    }
    async handleCopy() {
      if (!this.translation) return;
      const ok = await copyToClipboard(this.translation);
      clearTimeout(this.copyResetTimer);
      this.copyTextEl.textContent = ok ? "\u5DF2\u590D\u5236" : "\u590D\u5236\u5931\u8D25";
      this.copyResetTimer = setTimeout(() => {
        this.copyTextEl.textContent = "\u590D\u5236\u8BD1\u6587";
      }, 1400);
    }
    handleSpeak() {
      if (!("speechSynthesis" in window)) return;
      if (this.speaking) {
        this.stopSpeakingIfNeeded();
        return;
      }
      const text = this.translation;
      if (!text) return;
      const synth = window.speechSynthesis;
      synth.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      const lang = this.store.value.targetLang;
      utterance.lang = lang;
      utterance.rate = 1.04;
      utterance.pitch = 1;
      try {
        const voices = synth.getVoices();
        const norm = lang.toLowerCase();
        const exact = voices.find((voice) => voice.lang && voice.lang.toLowerCase().replace("_", "-") === norm);
        const prefix = voices.find((voice) => voice.lang && voice.lang.toLowerCase().startsWith(norm.split("-")[0]));
        if (exact || prefix) utterance.voice = exact || prefix;
      } catch {
      }
      const reset = () => {
        if (this.currentUtterance !== utterance) return;
        this.speaking = false;
        this.currentUtterance = null;
        this.speakBtn.classList.remove("is-active");
        this.speakTextEl.textContent = "\u6717\u8BFB";
        this.speakIconEl.innerHTML = ICON_SPEAK;
      };
      utterance.onend = reset;
      utterance.onerror = reset;
      this.currentUtterance = utterance;
      this.speaking = true;
      this.speakBtn.classList.add("is-active");
      this.speakTextEl.textContent = "\u505C\u6B62";
      this.speakIconEl.innerHTML = ICON_STOP;
      try {
        synth.speak(utterance);
      } catch {
        reset();
      }
    }
    stopSpeakingIfNeeded() {
      if (!this.speaking) return;
      this.speaking = false;
      this.currentUtterance = null;
      try {
        window.speechSynthesis.cancel();
      } catch {
      }
      this.speakBtn.classList.remove("is-active");
      this.speakTextEl.textContent = "\u6717\u8BFB";
      this.speakIconEl.innerHTML = ICON_SPEAK;
    }
    showFromContextMenu(text) {
      const clean = String(text || "").replace(/\s+/g, " ").trim().slice(0, 2e3);
      if (!clean) return;
      const anchor = this.lastAnchor && Date.now() - this.lastAnchorAt < 2e4 ? this.lastAnchor : null;
      this.openCard(clean, anchor);
    }
  };

  // src/shared/ai.js
  var NAMED_ENTITIES = {
    amp: "&",
    lt: "<",
    gt: ">",
    quot: '"',
    apos: "'",
    nbsp: " "
  };
  function decodeEntities(text) {
    return String(text == null ? "" : text).replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, code) => {
      if (code[0] === "#") {
        const point = code[1].toLowerCase() === "x" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
        if (Number.isFinite(point) && point > 0 && point <= 1114111) {
          try {
            return String.fromCodePoint(point);
          } catch {
            return match;
          }
        }
        return match;
      }
      const named = NAMED_ENTITIES[code.toLowerCase()];
      return named !== void 0 ? named : match;
    });
  }
  var FREE_QUOTA_COOLDOWN_MS = 10 * 60 * 1e3;
  var FREE_ERROR_COOLDOWN_MS = 20 * 1e3;
  var FREE_GOOGLE_QUOTA_COOLDOWN_MS = 60 * 1e3;

  // src/content/captions.js
  var DOM_CAPTION_SOURCES = [
    {
      selector: ".ytp-caption-window-container .ytp-caption-segment, .ytp-caption-segment",
      label: "youtube"
    },
    {
      selector: ".bpx-player-subtitle-panel-text",
      label: "bilibili"
    }
  ];
  var HIDE_NATIVE_DOM_CAPTION_CSS = `
.ytp-caption-window-container { opacity: 0 !important; pointer-events: none !important; }
.bpx-player-subtitle-panel { opacity: 0 !important; pointer-events: none !important; }
`;
  var CAPTION_TTL_MS = 1500;
  var MAX_VIDEOS = 4;
  var CACHE_LIMIT = 400;
  function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
  function cleanCueText(raw) {
    let text = String(raw == null ? "" : raw);
    text = text.replace(/<br\s*\/?>/gi, "\n").replace(/<\/(?:p|div|v|c)>/gi, "\n").replace(/<[^>]*>/g, "");
    text = decodeEntities(text);
    return text.split(/\r?\n/).map((line) => line.replace(/[\t ]+/g, " ").trim()).filter(Boolean).join("\n");
  }
  function dedupeLines(lines) {
    const out = [];
    for (const raw of lines) {
      const line = String(raw || "").replace(/[\t ]+/g, " ").trim();
      if (!line) continue;
      if (out[out.length - 1] !== line) out.push(line);
    }
    return out;
  }
  function normalizeKey(text) {
    return String(text || "").replace(/\s+/g, " ").trim();
  }
  function isYouTubeHost() {
    return /(^|\.)youtube\.com$|(^|\.)youtube-nocookie\.com$/i.test(location.hostname);
  }
  function unsupportedTwitchPageMessage(hostname = location.hostname, pathname = location.pathname) {
    if (!/(^|\.)twitch\.tv$/i.test(String(hostname || ""))) return "";
    const path = (pathname || "/").replace(/\/+$/, "") || "/";
    if (/^\/[^/]+\/schedule$/i.test(path)) {
      return "\u8FD9\u662F\u9891\u9053\u7684\u76F4\u64AD\u65F6\u95F4\u8868\u9875\uFF0C\u9875\u9762\u4E0A\u6CA1\u6709\u6B63\u5728\u64AD\u653E\u7684\u76F4\u64AD\u3002\u8BF7\u6253\u5F00\u76F4\u64AD\u6216\u56DE\u653E\u9875\u9762\u518D\u5F00\u542F\u5B57\u5E55\uFF1B\u6CA1\u6709\u5B57\u5E55\u7684\u76F4\u64AD\u8BF7\u7528\u300CAI \u542C\u8BD1\u300D\u3002";
    }
    if (/^\/[^/]+\/(about|clips|videos)$/i.test(path) || /^\/directory(\/|$)/i.test(path)) {
      return "\u8FD9\u662F\u9891\u9053\u7684\u5217\u8868\u6216\u8D44\u6599\u9875\uFF0C\u6CA1\u6709\u6B63\u5728\u64AD\u653E\u7684\u89C6\u9891\u3002\u8BF7\u6253\u5F00\u76F4\u64AD\u6216\u56DE\u653E\u9875\u9762\uFF1B\u6CA1\u6709\u5B57\u5E55\u7684\u76F4\u64AD\u8BF7\u7528\u300CAI \u542C\u8BD1\u300D\u3002";
    }
    return "";
  }
  function describeCaptionHint({
    host = "",
    visible = 0,
    playing = 0,
    audible = 0,
    withCaptionTracks = 0,
    hasDomCaptions = false
  } = {}) {
    const cleanHost = String(host || "").toLowerCase();
    const isYouTube = /(^|\.)youtube\.com$|(^|\.)youtube-nocookie\.com$/.test(cleanHost);
    const isTwitch = /(^|\.)twitch\.tv$/.test(cleanHost);
    if (isYouTube) {
      return {
        code: "youtube_cc",
        tone: "info",
        short: "\u786E\u8BA4\u64AD\u653E\u5668\u5DF2\u6253\u5F00 CC\uFF0C\u6216\u6539\u7528 AI \u542C\u8BD1",
        message: "\u8FD8\u6CA1\u7B49\u5230\u5B57\u5E55\uFF1A\u8BF7\u786E\u8BA4\u64AD\u653E\u5668\u5DF2\u6253\u5F00 CC\uFF0C\u5E76\u5728 CC \u83DC\u5355\u91CC\u9009\u597D\u5B57\u5E55\u8BED\u8A00\uFF1B\u4E5F\u53EF\u4EE5\u6539\u7528\u300CAI \u542C\u8BD1\u300D\u3002"
      };
    }
    if (isTwitch) {
      return {
        code: "twitch_no_captions",
        tone: "warn",
        short: "Twitch \u9ED8\u8BA4\u6CA1\u6709\u81EA\u52A8\u5B57\u5E55\uFF1A\u8BF7\u5728\u770B\u76F4\u64AD/\u56DE\u653E\u65F6\u6539\u7528\u300CAI \u542C\u8BD1\u300D",
        message: "\u8FD8\u6CA1\u7B49\u5230\u5B57\u5E55\uFF1ATwitch \u9ED8\u8BA4\u4E0D\u63D0\u4F9B\u81EA\u52A8\u5B57\u5E55\uFF08\u4EC5\u90E8\u5206\u4E3B\u64AD\u5F00\u542F CC \u65F6\u624D\u6709\uFF09\uFF0C\u65E5\u7A0B\u9875\u6216\u9891\u9053\u9875\u91CC\u7684\u9884\u89C8\u89C6\u9891\u4E5F\u6CA1\u6709\u5B57\u5E55\u3002\u8BF7\u6253\u5F00\u6B63\u5728\u64AD\u653E\u7684\u76F4\u64AD\u6216\u56DE\u653E\u9875\u9762\uFF0C\u6539\u7528\u300CAI \u542C\u8BD1\u300D\u76F4\u63A5\u542C\u5199\u5E76\u7FFB\u8BD1\u6807\u7B7E\u9875\u58F0\u97F3\u3002"
      };
    }
    if (visible > 0 && withCaptionTracks === 0 && !hasDomCaptions) {
      if (playing === 0 || audible === 0) {
        return {
          code: "preview_or_paused",
          tone: "warn",
          short: "\u68C0\u6D4B\u5230\u7684\u662F\u9759\u97F3/\u6682\u505C\u7684\u9884\u89C8\u89C6\u9891\uFF0C\u4E0D\u662F\u6B63\u5728\u64AD\u653E\u7684\u89C6\u9891",
          message: "\u8FD8\u6CA1\u7B49\u5230\u5B57\u5E55\uFF1A\u68C0\u6D4B\u5230\u7684\u89C6\u9891\u5904\u4E8E\u6682\u505C\u6216\u9759\u97F3\u72B6\u6001\uFF08\u4F8B\u5982\u9875\u9762\u4E0A\u7684\u9884\u89C8\u7247\u6BB5\uFF09\uFF0C\u53EF\u80FD\u6CA1\u6709\u5B57\u5E55\u3002\u8BF7\u6253\u5F00\u6B63\u5728\u64AD\u653E\u7684\u89C6\u9891\u9875\u9762\uFF1B\u6CA1\u6709\u5B57\u5E55\u7684\u89C6\u9891\u8BF7\u6539\u7528\u300CAI \u542C\u8BD1\u300D\u3002"
        };
      }
      return {
        code: "no_caption_track",
        tone: "warn",
        short: "\u5F53\u524D\u89C6\u9891\u6CA1\u6709\u5B57\u5E55\u8F68\uFF1A\u8BF7\u6539\u7528\u300CAI \u542C\u8BD1\u300D",
        message: "\u8FD8\u6CA1\u7B49\u5230\u5B57\u5E55\uFF1A\u5F53\u524D\u89C6\u9891\u6CA1\u6709\u53EF\u7528\u7684\u5B57\u5E55\u8F68\uFF08\u7F51\u7AD9\u672A\u63D0\u4F9B CC \u5B57\u5E55\uFF09\uFF0C\u8BF7\u6539\u7528\u300CAI \u542C\u8BD1\u300D\u5B9E\u65F6\u542C\u5199\u5E76\u7FFB\u8BD1\u58F0\u97F3\u3002"
      };
    }
    return {
      code: "waiting_cues",
      tone: "info",
      short: "\u8FD8\u6CA1\u7B49\u5230\u5B57\u5E55\uFF1A\u786E\u8BA4\u64AD\u653E\u5668\u5DF2\u6253\u5F00 CC\uFF0C\u6216\u6539\u7528 AI \u542C\u8BD1",
      message: "\u8FD8\u6CA1\u7B49\u5230\u5B57\u5E55\uFF1A\u8BF7\u786E\u8BA4\u89C6\u9891\u6B63\u5728\u64AD\u653E\u3001\u64AD\u653E\u5668\u5DF2\u6253\u5F00 CC \u5E76\u9009\u597D\u5B57\u5E55\u8BED\u8A00\uFF1B\u4E5F\u53EF\u4EE5\u6539\u7528\u300CAI \u542C\u8BD1\u300D\u3002"
    };
  }
  function mergeCueParts(parts) {
    const lines = [];
    for (const part of parts) {
      for (const line of String(part || "").split("\n")) lines.push(line);
    }
    return dedupeLines(lines).join("\n").slice(0, 600);
  }
  var CaptionController = class {
    constructor({ overlay, store, translate }) {
      this.overlay = overlay;
      this.store = store;
      this.translate = translate;
      this.nativeActive = false;
      this.nativeEpoch = 0;
      this.tickTimer = null;
      this.hintTimer = null;
      this.youtubeTimer = null;
      this.tickCount = 0;
      this.videoStates = /* @__PURE__ */ new Map();
      this.attachedVideos = /* @__PURE__ */ new WeakSet();
      this.trackRestores = /* @__PURE__ */ new Map();
      this.styleEl = null;
      this.videoCount = 0;
      this.detected = false;
      this.segmentCount = 0;
      this.startedAt = 0;
      this.nativeHint = "";
      this.nativeHintCode = "";
      this.lastKey = "";
      this.currentSource = "";
      this.reqSeq = 0;
      this.cache = /* @__PURE__ */ new Map();
      this.errorCooldownUntil = 0;
      this.liveActive = false;
      this.liveCount = 0;
      this.livePhase = "";
      this.liveError = "";
      this.liveSeq = 0;
      this.liveHiddenTracks = /* @__PURE__ */ new Map();
      this.anchorTimer = setInterval(() => {
        if (this.liveActive) {
          this.suppressNativeForLive();
          this.updateDockAnchor();
        } else if (this.nativeActive) {
          this.updateDockAnchor();
        }
      }, 420);
      this.onFullscreenChange = () => this.updateDockAnchor();
      document.addEventListener("fullscreenchange", this.onFullscreenChange, true);
      document.addEventListener("webkitfullscreenchange", this.onFullscreenChange, true);
    }
    /**
     * Windowed playback: anchor captions just above the active video's bottom edge.
     * Fullscreen: fall back to the viewport (the dock's fullscreen parent is handled by Overlay).
     */
    updateDockAnchor() {
      if (!this.nativeActive && !this.liveActive) return;
      const fs = document.fullscreenElement || document.webkitFullscreenElement;
      if (fs) {
        this.overlay.setDockAnchor(null);
        return;
      }
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      let best = null;
      let bestScore = 0;
      let videos;
      try {
        videos = document.querySelectorAll("video");
      } catch {
        videos = [];
      }
      for (const video of videos) {
        let rect;
        try {
          rect = video.getBoundingClientRect();
        } catch {
          continue;
        }
        const visibleW = Math.max(0, Math.min(rect.right, vw) - Math.max(rect.left, 0));
        const visibleH = Math.max(0, Math.min(rect.bottom, vh) - Math.max(rect.top, 0));
        if (visibleW < 120 || visibleH < 68) continue;
        const score = visibleW * visibleH * (video.paused ? 0.82 : 1);
        if (score > bestScore) {
          bestScore = score;
          best = rect;
        }
      }
      if (!best) {
        this.overlay.setDockAnchor(null);
        return;
      }
      this.overlay.setDockAnchor({
        left: best.left,
        top: best.top,
        right: best.right,
        bottom: best.bottom,
        width: best.width,
        height: best.height
      });
    }
    getState() {
      return {
        native: {
          active: this.nativeActive,
          videos: this.videoCount,
          detected: this.detected,
          segments: this.segmentCount,
          startedAt: this.startedAt,
          hint: this.nativeHint,
          hintCode: this.nativeHintCode
        },
        live: {
          active: this.liveActive,
          count: this.liveCount,
          phase: this.livePhase,
          error: this.liveError
        }
      };
    }
    /* ------------------------------------------------------------------ */
    /*  Native caption mode                                                */
    /* ------------------------------------------------------------------ */
    async startNative() {
      if (this.nativeActive) {
        return { ok: true, videos: this.videoCount, state: this.getState() };
      }
      if (this.liveActive) {
        return { ok: false, error: "AI \u542C\u8BD1\u6B63\u5728\u8FD0\u884C\uFF0C\u8BF7\u5148\u505C\u6B62\u540E\u518D\u5207\u6362\u5230\u5B57\u5E55\u7FFB\u8BD1" };
      }
      const unsupported = unsupportedTwitchPageMessage();
      if (unsupported) {
        return { ok: false, code: "not_watch_page", error: unsupported };
      }
      this.nativeEpoch += 1;
      const epoch = this.nativeEpoch;
      this.nativeActive = true;
      this.detected = false;
      this.segmentCount = 0;
      this.startedAt = Date.now();
      this.nativeHint = "";
      this.nativeHintCode = "";
      this.lastKey = "";
      this.currentSource = "";
      this.reqSeq += 1;
      this.errorCooldownUntil = 0;
      this.cache.clear();
      this.tickCount = 0;
      this.scanVideos();
      if (this.videoCount === 0) {
        await sleep(1100);
        if (!this.nativeActive || epoch !== this.nativeEpoch) return { ok: false, error: "\u5DF2\u53D6\u6D88" };
        this.scanVideos();
      }
      if (this.videoCount === 0) {
        this.nativeActive = false;
        this.nativeEpoch += 1;
        this.cleanupNativeSession();
        return {
          ok: false,
          code: "no_video",
          error: "\u5F53\u524D\u9875\u9762\u6CA1\u6709\u68C0\u6D4B\u5230\u89C6\u9891\u3002\u8BF7\u5148\u6253\u5F00\u89C6\u9891\u64AD\u653E\u9875\uFF0C\u6216\u7B49\u64AD\u653E\u5668\u52A0\u8F7D\u51FA\u6765\u540E\u518D\u8BD5\u3002"
        };
      }
      if (sameLanguage(this.store.value.sourceLang, this.store.value.targetLang)) {
        this.nativeActive = false;
        this.nativeEpoch += 1;
        this.cleanupNativeSession();
        return {
          ok: false,
          code: "same_language",
          error: "\u6E90\u8BED\u8A00\u548C\u76EE\u6807\u8BED\u8A00\u76F8\u540C\uFF0C\u8BF7\u5230\u8BBE\u7F6E\u91CC\u8C03\u6574\u8BED\u8A00\u3002"
        };
      }
      this.installPageStyle();
      this.enableYouTubeCC(epoch);
      this.startTicking();
      this.scheduleHint(epoch);
      return { ok: true, videos: this.videoCount, state: this.getState() };
    }
    scanVideos() {
      if (!this.nativeActive) return;
      const all = Array.from(document.querySelectorAll("video"));
      if (!all.length) {
        this.videoCount = this.videoStates.size;
        return;
      }
      const ranked = all.map((video) => {
        let area = 0;
        let visible = false;
        try {
          const rect = video.getBoundingClientRect();
          area = Math.max(0, rect.width) * Math.max(0, rect.height);
          visible = rect.width >= 80 && rect.height >= 45;
        } catch {
        }
        return { video, area, visible };
      }).sort((a, b) => Number(b.visible) - Number(a.visible) || b.area - a.area).slice(0, MAX_VIDEOS);
      for (const item of ranked) {
        if (!this.attachedVideos.has(item.video)) this.attachVideo(item.video);
      }
      for (const [video, state] of Array.from(this.videoStates.entries())) {
        if (!video.isConnected) {
          this.detachVideoState(state);
        }
      }
      this.videoCount = this.videoStates.size;
    }
    attachVideo(video) {
      if (this.attachedVideos.has(video)) return;
      this.attachedVideos.add(video);
      const state = { video, chosen: null, initialized: false, cleanup: [] };
      this.videoStates.set(video, state);
      try {
        const tracks = video.textTracks;
        const onAddTrack = () => {
          if (!state.chosen) {
            let hasShowing = false;
            try {
              for (const track of tracks) {
                if ((track.kind === "subtitles" || track.kind === "captions") && track.mode === "showing") {
                  hasShowing = true;
                  break;
                }
              }
            } catch {
            }
            if (!hasShowing) state.initialized = false;
          }
        };
        tracks.addEventListener("addtrack", onAddTrack);
        state.cleanup.push(() => {
          try {
            tracks.removeEventListener("addtrack", onAddTrack);
          } catch {
          }
        });
      } catch {
      }
      this.selectTrack(state);
    }
    detachVideoState(state) {
      for (const fn of state.cleanup || []) {
        try {
          fn();
        } catch {
        }
      }
      if (state.chosen && state.chosen.mode !== "hidden") {
        this.trackRestores.delete(state.chosen);
      }
      this.videoStates.delete(state.video);
    }
    hideTrack(track, previousMode) {
      if (!this.trackRestores.has(track)) this.trackRestores.set(track, previousMode);
      try {
        track.mode = "hidden";
      } catch {
      }
    }
    pickTrack(video, tracks) {
      const source = this.store.value.sourceLang;
      if (source !== "auto") {
        const prefix = source.split("-")[0].toLowerCase();
        const match = tracks.find(
          (track) => track.language && track.language.toLowerCase().split(/[-_]/)[0] === prefix && track.kind !== "metadata"
        );
        if (match) return match;
      }
      try {
        const trackEls = Array.from(video.querySelectorAll("track"));
        const defaultTrack = tracks.find((track) => trackEls.some((el) => el.track === track && el.default));
        if (defaultTrack) return defaultTrack;
      } catch {
      }
      return tracks[0];
    }
    selectTrack(state) {
      const video = state.video;
      const tracks = [];
      try {
        for (const track of video.textTracks) {
          if (track.kind === "subtitles" || track.kind === "captions") tracks.push(track);
        }
      } catch {
        return;
      }
      if (!tracks.length) return;
      const showing = tracks.find((track) => track.mode === "showing");
      if (state.chosen) {
        if (!tracks.includes(state.chosen)) {
          state.chosen = null;
          state.initialized = false;
        } else if (showing && showing !== state.chosen) {
          const old = state.chosen;
          if (old.mode !== "hidden") this.trackRestores.delete(old);
          this.hideTrack(showing, "showing");
          state.chosen = showing;
          state.initialized = true;
          return;
        } else {
          if (state.chosen.mode === "disabled") {
            this.trackRestores.delete(state.chosen);
            state.chosen = null;
            state.initialized = true;
          }
          return;
        }
      }
      if (showing) {
        this.hideTrack(showing, "showing");
        state.chosen = showing;
        state.initialized = true;
        return;
      }
      if (state.initialized) return;
      const preferred = this.pickTrack(video, tracks);
      if (!preferred) return;
      const previousMode = preferred.mode;
      this.hideTrack(preferred, previousMode);
      state.chosen = preferred;
      state.initialized = true;
    }
    readVideoCue(state) {
      const track = state && state.chosen;
      if (!track || track.mode === "disabled") return "";
      let cues = null;
      try {
        cues = track.activeCues;
      } catch {
        cues = null;
      }
      if (!cues || !cues.length) return "";
      const parts = [];
      for (let i = 0; i < cues.length; i += 1) {
        const cue = cues[i];
        if (cue && typeof cue.text === "string") {
          const clean = cleanCueText(cue.text);
          if (clean) parts.push(clean);
        }
      }
      return mergeCueParts(parts);
    }
    readDomCue() {
      for (const source of DOM_CAPTION_SOURCES) {
        let nodes;
        try {
          nodes = document.querySelectorAll(source.selector);
        } catch {
          continue;
        }
        if (!nodes.length) continue;
        const parts = [];
        for (const node of nodes) {
          let rect;
          try {
            rect = node.getBoundingClientRect();
          } catch {
            continue;
          }
          if (!rect || rect.width <= 0 || rect.height <= 0) continue;
          const raw = node.innerText || node.textContent || "";
          const clean = cleanCueText(raw);
          if (clean) parts.push(clean);
        }
        if (parts.length) {
          const merged = mergeCueParts(parts);
          if (merged) return merged;
        }
      }
      return "";
    }
    installPageStyle() {
      if (this.styleEl && this.styleEl.isConnected) return;
      const style = document.createElement("style");
      style.id = "yimu-page-caption-style";
      style.setAttribute("data-yimu-ui", "");
      style.textContent = HIDE_NATIVE_DOM_CAPTION_CSS;
      (document.head || document.documentElement).appendChild(style);
      this.styleEl = style;
    }
    removePageStyle() {
      try {
        if (this.styleEl) this.styleEl.remove();
      } catch {
      }
      this.styleEl = null;
    }
    enableYouTubeCC(epoch) {
      if (!isYouTubeHost()) return;
      const clickIfOff = () => {
        if (!this.nativeActive || epoch !== this.nativeEpoch) return;
        try {
          const button = document.querySelector(".ytp-subtitles-button");
          if (button && button.getAttribute("aria-pressed") === "false") button.click();
        } catch {
        }
      };
      clickIfOff();
      clearTimeout(this.youtubeTimer);
      this.youtubeTimer = setTimeout(clickIfOff, 900);
    }
    startTicking() {
      clearInterval(this.tickTimer);
      this.tickTimer = setInterval(() => {
        try {
          this.tick();
        } catch (error) {
          console.warn("[\u8BD1\u5E55] caption tick failed", error);
        }
      }, 130);
    }
    scheduleHint(epoch) {
      clearTimeout(this.hintTimer);
      this.hintTimer = setTimeout(() => {
        if (!this.nativeActive || epoch !== this.nativeEpoch || this.detected) return;
        const diag = this.diagnoseNoCaptions();
        this.nativeHint = diag.short;
        this.nativeHintCode = diag.code;
        this.overlay.setNotice("native-hint", { text: diag.message, tone: diag.tone || "info", ttl: 1e4 });
      }, 4600);
    }
    /**
     * Explain why no caption cue has arrived yet, so a schedule/preview page or a video without
     * any caption track is not confused with a broken extension.
     */
    diagnoseNoCaptions() {
      const host = location.hostname || "";
      let visible = 0;
      let playing = 0;
      let audible = 0;
      let withCaptionTracks = 0;
      let hasDomCaptions = false;
      for (const source of DOM_CAPTION_SOURCES) {
        try {
          if (document.querySelector(source.selector)) hasDomCaptions = true;
        } catch {
        }
      }
      for (const video of Array.from(document.querySelectorAll("video"))) {
        let rect;
        try {
          rect = video.getBoundingClientRect();
        } catch {
          continue;
        }
        const onScreen = rect.width >= 80 && rect.height >= 45 && rect.right > 0 && rect.bottom > 0 && rect.left < window.innerWidth && rect.top < window.innerHeight;
        if (!onScreen) continue;
        visible += 1;
        if (!video.paused && !video.ended) playing += 1;
        const muted = video.muted === true || typeof video.volume === "number" && video.volume <= 0;
        if (!muted) audible += 1;
        try {
          for (const track of video.textTracks) {
            if (track.kind === "subtitles" || track.kind === "captions") withCaptionTracks += 1;
          }
        } catch {
        }
      }
      return describeCaptionHint({
        host,
        visible,
        playing,
        audible,
        withCaptionTracks,
        hasDomCaptions
      });
    }
    tick() {
      if (!this.nativeActive) return;
      this.tickCount += 1;
      if (this.tickCount % 4 === 0) this.scanVideos();
      if (this.tickCount % 4 === 1) this.updateDockAnchor();
      for (const state of Array.from(this.videoStates.values())) {
        if (!state.video.isConnected) {
          this.detachVideoState(state);
          continue;
        }
        this.selectTrack(state);
      }
      this.videoCount = this.videoStates.size;
      let source = "";
      for (const state of this.videoStates.values()) {
        const text = this.readVideoCue(state);
        if (text) {
          source = text;
          break;
        }
      }
      if (!source) source = this.readDomCue();
      if (source) {
        this.markDetected();
        const key = normalizeKey(source);
        if (key !== this.lastKey) {
          this.lastKey = key;
          this.currentSource = source;
          this.requestCaption(source, this.nativeEpoch);
        } else if (this.overlay.hasEntry("caption")) {
          this.overlay.touchEntry("caption", CAPTION_TTL_MS);
        } else {
          this.currentSource = source;
          this.requestCaption(source, this.nativeEpoch);
        }
        return;
      }
      if (this.lastKey && !this.overlay.hasEntry("caption")) {
        this.lastKey = "";
        this.currentSource = "";
      }
    }
    markDetected() {
      if (this.detected) return;
      this.detected = true;
      this.nativeHint = "";
      this.nativeHintCode = "";
      clearTimeout(this.hintTimer);
      this.overlay.removeNotice("native-hint");
    }
    cacheGet(key) {
      if (!this.cache.has(key)) return void 0;
      const value = this.cache.get(key);
      this.cache.delete(key);
      this.cache.set(key, value);
      return value;
    }
    cacheSet(key, value) {
      if (this.cache.has(key)) this.cache.delete(key);
      this.cache.set(key, value);
      while (this.cache.size > CACHE_LIMIT) this.cache.delete(this.cache.keys().next().value);
    }
    requestCaption(source, epoch) {
      const key = `${this.store.value.targetLang}${this.store.value.sourceLang}${source}`;
      const cached = this.cacheGet(key);
      if (cached) {
        this.segmentCount += 1;
        this.overlay.setEntry(
          "caption",
          { original: source, translation: cached, loading: false, degraded: false },
          CAPTION_TTL_MS
        );
        this.overlay.removeNotice("subtitle-error");
        return;
      }
      if (Date.now() < this.errorCooldownUntil) {
        this.showOriginalFallback(source);
        return;
      }
      const previous = this.overlay.getEntry("caption");
      if (previous && previous.translation && !previous.degraded && !previous.loading) {
        this.overlay.setEntry(
          "caption",
          { original: source, translation: previous.translation, loading: true, degraded: false },
          CAPTION_TTL_MS
        );
      } else {
        this.overlay.setEntry(
          "caption",
          { original: source, translation: "", loading: true, degraded: false },
          CAPTION_TTL_MS
        );
      }
      this.translate([source], { domain: "subtitle" }).then((translations) => {
        if (!this.nativeActive || epoch !== this.nativeEpoch) return;
        const translation = String(translations && translations[0] || "").trim();
        if (!translation) throw new Error("\u6CA1\u6709\u83B7\u5F97\u8BD1\u6587");
        this.cacheSet(key, translation);
        if (this.currentSource !== source || !this.overlay.hasEntry("caption")) return;
        this.segmentCount += 1;
        this.overlay.setEntry(
          "caption",
          { original: source, translation, loading: false, degraded: false },
          CAPTION_TTL_MS
        );
        this.overlay.removeNotice("subtitle-error");
      }).catch((error) => {
        if (!this.nativeActive || epoch !== this.nativeEpoch) return;
        if (this.currentSource !== source) return;
        this.errorCooldownUntil = Date.now() + 3500;
        this.showOriginalFallback(source);
        this.overlay.setNotice("subtitle-error", {
          text: `\u5B57\u5E55\u7FFB\u8BD1\u5931\u8D25\uFF1A${error && error.message || "\u8BF7\u6C42\u5931\u8D25"}\uFF08\u6682\u65F6\u663E\u793A\u539F\u6587\uFF09`,
          tone: "error",
          ttl: 7e3
        });
      });
    }
    showOriginalFallback(source) {
      this.segmentCount += 1;
      this.overlay.setEntry(
        "caption",
        { original: source, translation: source, loading: false, degraded: true },
        CAPTION_TTL_MS
      );
    }
    cleanupNativeSession() {
      clearInterval(this.tickTimer);
      this.tickTimer = null;
      clearTimeout(this.hintTimer);
      this.hintTimer = null;
      clearTimeout(this.youtubeTimer);
      this.youtubeTimer = null;
      for (const state of Array.from(this.videoStates.values())) {
        for (const fn of state.cleanup || []) {
          try {
            fn();
          } catch {
          }
        }
      }
      this.videoStates.clear();
      this.attachedVideos = /* @__PURE__ */ new WeakSet();
      for (const [track, mode] of Array.from(this.trackRestores.entries())) {
        try {
          if (track.mode === "hidden") track.mode = mode;
        } catch {
        }
      }
      this.trackRestores.clear();
      this.removePageStyle();
      this.overlay.removeEntry("caption");
      this.overlay.removeNotice("native-hint");
      this.overlay.removeNotice("subtitle-error");
      this.lastKey = "";
      this.currentSource = "";
      this.reqSeq += 1;
      this.tickCount = 0;
      this.videoCount = 0;
      this.detected = false;
      this.segmentCount = 0;
      this.startedAt = 0;
      this.nativeHint = "";
      this.nativeHintCode = "";
    }
    stopNative() {
      if (this.nativeActive) {
        this.nativeActive = false;
        this.nativeEpoch += 1;
      }
      this.cleanupNativeSession();
      return this.getState();
    }
    syncSettings() {
      if (!this.nativeActive) {
        this.cache.clear();
        return;
      }
      this.nativeEpoch += 1;
      this.lastKey = "";
      this.currentSource = "";
      this.cache.clear();
      this.errorCooldownUntil = 0;
      this.overlay.removeNotice("subtitle-error");
      this.overlay.removeNotice("native-hint");
    }
    /* ------------------------------------------------------------------ */
    /*  Live (AI 听译) mode                                                */
    /* ------------------------------------------------------------------ */
    suppressNativeForLive() {
      if (!this.liveActive) return;
      try {
        for (const video of document.querySelectorAll("video")) {
          for (const track of video.textTracks) {
            if ((track.kind === "subtitles" || track.kind === "captions") && track.mode === "showing") {
              if (!this.liveHiddenTracks.has(track)) this.liveHiddenTracks.set(track, "showing");
              track.mode = "hidden";
            }
          }
        }
      } catch {
      }
      this.installPageStyle();
    }
    restoreNativeAfterLive() {
      for (const [track, mode] of Array.from(this.liveHiddenTracks.entries())) {
        try {
          if (track.mode === "hidden") track.mode = mode;
        } catch {
        }
      }
      this.liveHiddenTracks.clear();
      if (!this.nativeActive) this.removePageStyle();
    }
    handleLivePrepare() {
      if (this.nativeActive) {
        this.nativeActive = false;
        this.nativeEpoch += 1;
        this.cleanupNativeSession();
      }
      this.liveActive = true;
      this.liveCount = 0;
      this.livePhase = "starting";
      this.liveError = "";
      this.liveSeq = 0;
      this.overlay.removeNotice("live-error");
      this.overlay.removeNotice("live-degraded");
      this.overlay.setNotice("live", { text: "\u6B63\u5728\u5F00\u542F AI \u542C\u8BD1\u2026", tone: "info", ttl: 0 });
      this.suppressNativeForLive();
      this.updateDockAnchor();
    }
    handleLiveStatus(phase, error) {
      if (!this.liveActive) return;
      this.livePhase = phase || this.livePhase;
      this.liveError = error ? String(error) : "";
      if (this.liveError) {
        this.overlay.setNotice("live", { text: this.liveError, tone: "warn", ttl: 0 });
        return;
      }
      if (this.liveCount > 0) {
        this.overlay.removeNotice("live");
        return;
      }
      const text = phase === "processing" ? "\u6B63\u5728\u8BC6\u522B\u8BED\u97F3\u2026" : phase === "starting" ? "\u6B63\u5728\u5F00\u542F AI \u542C\u8BD1\u2026" : "\u6B63\u5728\u8046\u542C\u89C6\u9891\u58F0\u97F3\u2026";
      this.overlay.setNotice("live", { text, tone: "info", ttl: 0 });
    }
    handleLiveSubtitle(message) {
      if (!this.liveActive) {
        this.liveActive = true;
        this.livePhase = "listening";
      }
      const seq = message.seq !== void 0 ? message.seq : this.liveSeq += 1;
      const degraded = Boolean(message.degraded);
      this.liveCount += 1;
      this.liveError = "";
      this.overlay.removeNotice("live");
      this.overlay.removeNotice("live-error");
      this.overlay.setEntry(
        `live-${seq}`,
        {
          original: message.original || "",
          translation: message.translation || message.original || "",
          degraded,
          loading: false
        },
        9e3
      );
      this.overlay.trimEntriesByPrefix("live-", 2);
      if (degraded) {
        this.overlay.setNotice("live-degraded", {
          text: "\u7FFB\u8BD1\u670D\u52A1\u6682\u65F6\u4E0D\u53EF\u7528\uFF0C\u5B57\u5E55\u6682\u65F6\u663E\u793A\u539F\u6587\uFF08\u4F1A\u81EA\u52A8\u91CD\u8BD5\uFF09",
          tone: "warn",
          ttl: 8e3
        });
      } else {
        this.overlay.removeNotice("live-degraded");
      }
    }
    handleLiveStopped(message = {}) {
      this.liveActive = false;
      this.livePhase = "";
      this.liveError = message.error ? String(message.error) : "";
      this.restoreNativeAfterLive();
      this.overlay.removeNotice("live");
      this.overlay.removeNotice("live-degraded");
      this.overlay.removeEntriesByPrefix("live-");
      this.liveCount = 0;
      if (this.liveError) {
        this.overlay.setNotice("live-error", {
          text: `\u542C\u8BD1\u5DF2\u505C\u6B62\uFF1A${this.liveError}`,
          tone: "error",
          ttl: 12e3
        });
      } else if (message.reason === "track_ended") {
        this.overlay.setNotice("live-error", {
          text: "\u6807\u7B7E\u9875\u58F0\u97F3\u6355\u83B7\u5DF2\u7ED3\u675F\u3002\u5982\u679C\u89C6\u9891\u4ECD\u5728\u64AD\u653E\uFF0C\u8BF7\u91CD\u65B0\u5F00\u542F AI \u542C\u8BD1\u3002",
          tone: "info",
          ttl: 7e3
        });
      }
    }
    attachLive(live) {
      if (!live || !live.active) return;
      this.liveActive = true;
      this.livePhase = live.phase || "listening";
      this.liveError = live.error || "";
      this.liveCount = Number(live.count) || 0;
      this.suppressNativeForLive();
      if (this.liveError) {
        this.overlay.setNotice("live", { text: this.liveError, tone: "warn", ttl: 0 });
      } else if (live.degraded) {
        this.overlay.setNotice("live-degraded", {
          text: "\u7FFB\u8BD1\u670D\u52A1\u6682\u65F6\u4E0D\u53EF\u7528\uFF0C\u5B57\u5E55\u6682\u65F6\u663E\u793A\u539F\u6587\uFF08\u4F1A\u81EA\u52A8\u91CD\u8BD5\uFF09",
          tone: "warn",
          ttl: 8e3
        });
      } else if (this.liveCount === 0) {
        this.overlay.setNotice("live", {
          text: live.phase === "processing" ? "\u6B63\u5728\u8BC6\u522B\u8BED\u97F3\u2026" : "\u6B63\u5728\u8046\u542C\u89C6\u9891\u58F0\u97F3\u2026",
          tone: "info",
          ttl: 0
        });
      }
      this.updateDockAnchor();
    }
  };

  // src/content/index.js
  (function bootstrap() {
    if (window.top !== window) return;
    if (window.__YIMU_CONTENT_LOADED__) return;
    window.__YIMU_CONTENT_LOADED__ = true;
    try {
      document.querySelectorAll("#yimu-root").forEach((old) => old.remove());
    } catch {
    }
    const host = document.createElement("div");
    host.id = "yimu-root";
    host.setAttribute("data-yimu-ui", "");
    host.style.cssText = [
      "all: initial",
      "position: fixed",
      "inset: 0",
      "width: 100vw",
      "height: 100vh",
      "margin: 0",
      "padding: 0",
      "border: 0",
      "background: transparent",
      "overflow: visible",
      "z-index: 2147483647",
      "pointer-events: none",
      "display: block"
    ].join(" !important; ") + " !important;";
    const shadow = host.attachShadow({ mode: "open" });
    let styleApplied = false;
    try {
      if ("adoptedStyleSheets" in Document.prototype || "adoptedStyleSheets" in ShadowRoot.prototype) {
        const sheet = new CSSStyleSheet();
        sheet.replaceSync(content_default);
        shadow.adoptedStyleSheets = [sheet];
        styleApplied = true;
      }
    } catch {
      styleApplied = false;
    }
    if (!styleApplied) {
      const style = document.createElement("style");
      style.textContent = content_default;
      shadow.appendChild(style);
    }
    const stage = document.createElement("div");
    stage.className = "ym-stage";
    shadow.appendChild(stage);
    (document.documentElement || document.body).appendChild(host);
    const store = {
      value: normalizeSettings(null),
      listeners: /* @__PURE__ */ new Set(),
      subscribe(fn) {
        this.listeners.add(fn);
        return () => this.listeners.delete(fn);
      },
      set(raw) {
        this.value = normalizeSettings(raw);
        for (const fn of Array.from(this.listeners)) {
          try {
            fn(this.value);
          } catch (error) {
            console.warn("[\u8BD1\u5E55] settings listener failed", error);
          }
        }
      },
      async load() {
        try {
          const stored = await chrome.storage.local.get("settings");
          if (stored && stored.settings) this.set(stored.settings);
        } catch {
        }
      }
    };
    async function translate(texts, options = {}) {
      let response;
      try {
        response = await chrome.runtime.sendMessage({
          type: "TRANSLATE_TEXTS",
          texts,
          domain: options.domain || "text",
          context: options.context || ""
        });
      } catch (error) {
        const invalidated = /context invalidated|receiving end does not exist/i.test(
          String(error && error.message || "")
        );
        const wrapped = new Error(
          invalidated ? "\u6269\u5C55\u5DF2\u66F4\u65B0\u6216\u6682\u65F6\u4E0D\u53EF\u7528\uFF0C\u8BF7\u5237\u65B0\u5F53\u524D\u9875\u9762\u540E\u91CD\u8BD5" : "\u65E0\u6CD5\u8FDE\u63A5\u8BD1\u5E55\u540E\u53F0\uFF0C\u8BF7\u5237\u65B0\u9875\u9762\u540E\u91CD\u8BD5"
        );
        wrapped.code = "messaging";
        throw wrapped;
      }
      if (!response) {
        const empty = new Error("\u8BD1\u5E55\u540E\u53F0\u6CA1\u6709\u54CD\u5E94\uFF0C\u8BF7\u5237\u65B0\u9875\u9762\u540E\u91CD\u8BD5");
        empty.code = "no_response";
        throw empty;
      }
      if (!response.ok) {
        const failure = new Error(response.error || "\u7FFB\u8BD1\u5931\u8D25\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5");
        failure.code = response.code || "error";
        failure.fatal = Boolean(response.fatal);
        failure.status = response.status || 0;
        throw failure;
      }
      return response.translations || [];
    }
    const overlay = new Overlay(stage, host);
    const pageTranslator = new PageTranslator({ store, translate, host });
    const streamTranslator = new StreamTranslator({ store, translate });
    const selection = new SelectionTranslator({ stage, shadowRoot: shadow, host, store, translate });
    const captions = new CaptionController({ overlay, store, translate });
    function applySettings(settings) {
      overlay.setStyle({
        theme: settings.subtitleTheme,
        size: settings.subtitleSize,
        bilingual: settings.bilingual
      });
    }
    applySettings(store.value);
    store.subscribe((settings) => {
      applySettings(settings);
      selection.syncSettings(settings);
      captions.syncSettings(settings);
    });
    const ready = store.load();
    chrome.storage.onChanged.addListener((changes, areaName) => {
      if (areaName === "local" && changes.settings) {
        store.set(changes.settings.newValue);
      }
    });
    const handlers = {
      PING: async () => ({ ok: true, version: chrome.runtime.getManifest().version }),
      PAGE_TRANSLATE_START: async () => {
        await ready;
        if (streamTranslator.getState().active) {
          return { ok: false, error: "\u5B9E\u65F6\u8DDF\u8BD1\u6B63\u5728\u8FD0\u884C\uFF0C\u8BF7\u5148\u505C\u6B62\u5B83\u518D\u5F00\u542F\u6574\u9875\u7FFB\u8BD1" };
        }
        const state = pageTranslator.start();
        return { ok: true, state };
      },
      PAGE_TRANSLATE_STOP: async () => {
        await ready;
        return { ok: true, state: pageTranslator.restore() };
      },
      PAGE_GET_STATE: async () => {
        return { ok: true, state: pageTranslator.getState() };
      },
      STREAM_TRANSLATE_START: async () => {
        await ready;
        if (pageTranslator.getState().active) {
          return { ok: false, error: "\u6574\u9875\u7FFB\u8BD1\u6B63\u5728\u8FD0\u884C\uFF0C\u8BF7\u5148\u505C\u6B62\u5B83\u518D\u5F00\u542F\u5B9E\u65F6\u8DDF\u8BD1" };
        }
        const state = streamTranslator.start();
        return { ok: true, state };
      },
      STREAM_TRANSLATE_STOP: async () => {
        await ready;
        return { ok: true, state: streamTranslator.restore() };
      },
      STREAM_GET_STATE: async () => {
        return { ok: true, state: streamTranslator.getState() };
      },
      SHOW_SELECTION_CARD: async (message) => {
        await ready;
        selection.showFromContextMenu(message.text);
        return { ok: true };
      },
      CAPTIONS_START: async () => {
        await ready;
        const result = await captions.startNative();
        if (result.ok) return { ok: true, videos: result.videos, state: captions.getState() };
        return { ok: false, error: result.error || "\u5F00\u542F\u5931\u8D25", code: result.code || "error", state: captions.getState() };
      },
      CAPTIONS_STOP: async () => {
        await ready;
        return { ok: true, state: captions.stopNative() };
      },
      GET_VIDEO_STATE: async () => ({ ok: true, state: captions.getState() }),
      LIVE_PREPARE: async () => {
        await ready;
        captions.handleLivePrepare();
        return { ok: true };
      },
      LIVE_STATUS: async (message) => {
        captions.handleLiveStatus(message.phase, message.error);
        return { ok: true };
      },
      LIVE_SUBTITLE: async (message) => {
        captions.handleLiveSubtitle(message);
        return { ok: true };
      },
      LIVE_STOPPED: async (message) => {
        captions.handleLiveStopped(message);
        return { ok: true };
      }
    };
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      if (!message || typeof message !== "object") return void 0;
      const handler = handlers[message.type];
      if (!handler) return void 0;
      Promise.resolve(handler(message, sender)).then((response) => sendResponse(response === void 0 ? { ok: true } : response)).catch((error) => {
        console.warn("[\u8BD1\u5E55] content handler failed", message.type, error);
        sendResponse({ ok: false, error: error && error.message || "\u64CD\u4F5C\u5931\u8D25" });
      });
      return true;
    });
    try {
      const mountObserver = new MutationObserver(() => {
        if (!host.isConnected) {
          try {
            (document.documentElement || document.body).appendChild(host);
          } catch {
          }
        }
      });
      mountObserver.observe(document.documentElement, { childList: true });
    } catch {
    }
    ready.then(
      () => chrome.runtime.sendMessage({ type: "CONTENT_HELLO" }).then((response) => {
        if (response && response.ok && response.live) captions.attachLive(response.live);
      })
    ).catch(() => void 0);
  })();
})();
