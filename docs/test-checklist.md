# Manual test checklist

Use fake data only. Never attach a real LinkedIn export, profile photo, or account details to a bug report. Record the browser and device for every run.

## Landing page and sign-in

- [ ] The page loads at desktop and phone widths without horizontal scrolling.
- [ ] Navigation links reach the How it works, Roadmap, and Contributors sections/pages.
- [ ] The upload controls stay hidden until Google sign-in completes.
- [ ] The page explains that the app is independent and not affiliated with LinkedIn.
- [ ] Keyboard focus is visible as you tab through links and buttons.

## Export guide

- [ ] Each guide step can be selected and updates the preview.
- [ ] The LinkedIn Analytics link opens in a new tab.
- [ ] The guide video has a poster and does not autoplay when reduced motion is enabled.

## Upload and parsing

- [ ] Choose a valid fake `.xlsx` export and reach the story cards.
- [ ] Drop the same file onto the upload area and reach the story cards.
- [ ] Upload a `.pdf` and confirm a friendly file-type error appears.
- [ ] Upload a damaged workbook or a workbook without the required `ENGAGEMENT` sheet and confirm a friendly error appears.
- [ ] Upload an export with no activity and confirm the empty-state message appears without `NaN` or `undefined`.
- [ ] Add a photo and confirm it appears on the cards.

## Story cards

- [ ] Tap/click the right side or press Arrow Right to advance a card.
- [ ] Tap/click the left side or press Arrow Left to go back.
- [ ] Swipe left and right on a touch device.
- [ ] Escape and the Close button both return to the upload screen.
- [ ] Progress bars match the current card, and the first/last cards do not wrap around.
- [ ] Screen-reader output identifies the active card and its message.
- [ ] With reduced motion enabled, cards do not count up or animate.

## Sharing

- [ ] On a phone that supports sharing files, Share opens the system share sheet with the card image.
- [ ] On a laptop (or a phone without file sharing), Share downloads the cards, copies the caption, and opens the LinkedIn post box in a new tab.
- [ ] A failed image export shows a helpful error and the share button can be used again.
- [ ] The exported image has the right card, photo, and final number values.

## Responsive and accessibility checks

- [ ] Check at 360px, 390px, tablet width, and desktop width; no text or controls are clipped.
- [ ] Complete the upload-to-last-card flow using only Tab, Enter, arrow keys, and Escape.
- [ ] Check contrast and keyboard focus in the browser's accessibility tools.
- [ ] Confirm decorative icons and charts do not create noisy screen-reader output.

## Device and browser matrix

| Device/browser | Width or OS | Run date | Result / issue link |
| --- | --- | --- | --- |
| Android / Chrome | Phone, 360px or wider | | |
| iPhone / Safari | Current iOS | | |
| Windows / Chrome | Desktop | | |
| macOS / Safari | Desktop | | |
| Small phone viewport | 360px wide | | |

## Bug report template

```text
Title:
Steps to reproduce:
1.
2.
3.

Expected:
Actual:
Device and OS:
Browser and version:
Viewport width (if relevant):
Screenshot or screen recording (use fake data only):
```
