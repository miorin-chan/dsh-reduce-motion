import type { Context } from '@deepseek-ai/cordis'

// DSH 0.3.0-rc.4 has no per-app motion preference. Keep the host's DOM,
// accessibility tree, progress values and native resting styles intact.
const styles = `
/* RunningWhaleTail uses an animated image mask. Only swap a complete pair. */
[data-chat-running] [aria-hidden="true"] > span[class$="_runningWhaleAnimated"]:has(+ svg[class$="_runningWhaleStill"]) {
  display: none !important;
  mask-image: none !important;
  will-change: auto !important;
}
[data-chat-running] [aria-hidden="true"] > span[class$="_runningWhaleAnimated"] + svg[class$="_runningWhaleStill"] {
  display: initial !important;
}

/* TextShimmer keeps its real, selectable content outside this decorative copy. */
[data-shimmer] > span[inert][aria-hidden="true"][class$="_decoration"] {
  display: none !important;
}

/* StateDot already defines the resting angles for the two arc halves. */
[data-state="ongoing"] > span[class$="_spinnerRotor"],
[data-state="ongoing"] > span[class$="_spinnerRotor"] > [data-side] > span[class$="_spinnerArc"] {
  animation-name: none !important;
  will-change: auto !important;
}

/* Scoped CSS Modules names keep common names like 'bar', 'spinner' and
   'selected' from affecting unrelated controls. See docs/README.md. */
/* Turn navigator, pending input, sending and connection dots */
._4if9eW_markBusy::before,
.JZLxKW_pending, .JZLxKW_sendingSpinner,
.xYjwRG_secondDot, .xYjwRG_thirdDot,
/* Search, plugin manager, catalog and detail skeletons */
.Kjh-qa_skeletonDot, .Kjh-qa_skeletonBar,
.w6M7KW_skeletonFill, .nLFHAG_skeletonFill, .BXqCOG_bar,
/* File and image loading. Measured progress uses inline width. */
._9AMBkW_spinner, .JelTsG_spinner,
._9AMBkW_progressBar:not([style]), .pNt0EW_progressBar:not([style]),
/* Desktop update, channel switch, sign-in and onboarding */
.G-tjAW_spinner, .Y012Ta_spinner, .SO3V2q_spinner, .t6Rxea_spinner,
.XGmX4q_selected::after,
/* Read-aloud loading dots and waveform */
.CE-Lsq_loading i, .CE-Lsq_playing i {
  animation-name: none !important;
}
.CE-Lsq_loading i { opacity: 0.6; }
`

export function apply(ctx: Context) {
  ctx.effect(() => {
    const sheet = document.createElement('style')
    sheet.dataset.dshReduceMotion = ''
    sheet.textContent = styles
    document.head.append(sheet)
    return () => sheet.remove()
  })
}
