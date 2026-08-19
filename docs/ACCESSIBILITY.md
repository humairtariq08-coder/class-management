# Accessibility audit

ClassSync targets WCAG 2.2 AA for the pilot's core workflows.

## Automated and code-level results

- Every route has a descriptive document title or page heading for Next.js route announcements.
- Forms use programmatic labels, autocomplete tokens, native controls, server-side validation, and `alert`/`status` feedback.
- Interactive controls meet the 44-pixel touch-target baseline used by the shared button/input styles.
- Keyboard focus has a visible high-contrast outline, and authenticated pages include a skip link to the main landmark.
- Icons that do not carry meaning are hidden from assistive technology; status copy does not depend on color alone.
- Motion is reduced under `prefers-reduced-motion`; zoom remains enabled up to 500%.
- Desktop and Android-sized Playwright checks verify labeled sign-in, keyboard focus order, protected redirects, and no horizontal overflow.
- ESLint's JSX accessibility checks run in every quality gate.

## Manual release checks

- Complete sign-in, assignment discovery, file upload, receipt download, grading, and notification-read flows using keyboard only.
- Test NVDA with current Chrome or Edge on Windows and TalkBack with Chrome on the pilot Android devices.
- Verify text at 200% browser zoom and 320 CSS pixels without loss of content or horizontal page scrolling.
- Check light/dark contrast for normal text, muted text, status badges, focus rings, and validation messages.
- Confirm errors identify the affected field and are announced after submission.
- Verify downloadable PDFs supplied by staff are themselves accessible; the application cannot repair inaccessible uploaded documents.

Any critical keyboard, screen-reader, contrast, or reflow failure blocks production launch.
