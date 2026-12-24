/*
 * Ghost of Arcadia — Roll20's base text, for the offline measuring scripts (Todo 118). Not a test; required by
 * measure_card_columns.js, measure_cybertech_columns.js and compare_roll_templates.js.
 *
 * Why: the sheet sets a font family (--cs_font_family, on .sheet-layout) but no font size, and the roll cards set
 * neither, so both inherit Roll20's. A bare headless page has none of Roll20's styles, so that text came out at
 * Chrome's 16px, larger than in Roll20, and an item 65 check reported wrapping Roll20 does not show.
 *
 * The values were read in the Roll20 sandbox on 2026-12-24 with a console snippet (getComputedStyle):
 *   the character sheet (inside an iframe in the sandbox): .charsheet 13px, line height 18.5667px,
 *     "Helvetica Neue", Helvetica, Arial, sans-serif; .sheet-layout and the tabs inside it keep 13px and 18.5667px
 *     and take the sheet's own family, Arial
 *   the chat: body and a plain message 13px, line height 18px; a roll message, and the card inside it, 13.65px,
 *     line height 17.0667px; family "Proxima Nova", ProximaNova-Regular, -apple-system, BlinkMacSystemFont,
 *     "Segoe UI", Roboto, Oxygen-Sans, Ubuntu, Cantarell, "Helvetica Neue", sans-serif
 * Roll20 can change these. If a measurement disagrees with the sandbox, read them again (the same snippet, or
 * css_probe.js, which also looks inside same-origin iframes) and update this file only.
 *
 * Proxima Nova is Roll20's web font and is not installed offline, so the chat stack here puts Arial after it: a
 * fixed, widely installed stand-in (Liberation Sans on Linux), where the rest of Roll20's stack would fall to
 * whichever system font the machine has. Card widths measured offline are therefore close, not exact.
 */
const SHEET = { fontSize: "13px", lineHeight: "18.5667px", fontFamily: '"Helvetica Neue", Helvetica, Arial, sans-serif' };
const CHAT = { fontSize: "13px", lineHeight: "18px" };
const CARD = { fontSize: "13.65px", lineHeight: "17.0667px" };
const CHAT_FAMILY = '"Proxima Nova", ProximaNova-Regular, Arial, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Oxygen-Sans, Ubuntu, Cantarell, "Helvetica Neue", sans-serif';

/* For a page that wraps the sheet in .ui-dialog .tab-content .charsheet, as Roll20 does */
const SHEET_BASE_CSS = `.ui-dialog .tab-content .charsheet{font-size:${SHEET.fontSize};line-height:${SHEET.lineHeight};font-family:${SHEET.fontFamily}}`;
/* For a page that wraps each card in .message, as the chat does */
const CHAT_BASE_CSS = `body{font-size:${CHAT.fontSize};line-height:${CHAT.lineHeight};font-family:${CHAT_FAMILY}}.message{font-size:${CARD.fontSize};line-height:${CARD.lineHeight}}`;

module.exports = { SHEET, CHAT, CARD, CHAT_FAMILY, SHEET_BASE_CSS, CHAT_BASE_CSS };
