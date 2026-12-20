# Reading, archive and vocabulary

[Product design](2026-12-20-kurzblatt-design.md) · P01, P03–P06, P10

## Entry points and navigation

| Address relative to /kurzblatt/ | Purpose | Behavior |
| --- | --- | --- |
| / | Current edition | First article, or the last article opened on a return visit to the same edition |
| /archiv/ | Calendar | Month of the latest edition with a chronological list |
| /JJJJ/ | Year | Only months with available editions |
| /JJJJ/MM/ | Month | Calendar and day links, newest first |
| /JJJJ/MM/TT/ | Day overview | Date, count, up to five headlines, categories and reading times |
| /JJJJ/MM/TT/kurztitel/ | Article | Selected story regardless of the previous visit |
| /woerter/ | Saved words | Locally saved words with definitions and original context |
| /ueber/ | Transparency | Source policy, AI, contact, corrections and privacy |

A shared article link always opens the same event. A valid `?stufe=B1` parameter applies to that visit without changing the reader’s default. Ignore unknown values. Explicitly choosing a level updates the preference. Sharing uses the permanent article URL with the visible level. The home page and article view use the same article layout.

## Sample reading view

> **kurzblatt.**　Archiv　Wörter　Einstellungen
>
> Sonntag, 20. Dezember 2026　·　2 von 5
>
> Alltag　·　1 Min.　·　A2
>
> **Eine Bibliothek öffnet am Sonntag**
>
> Ab Januar öffnet die Bibliothek auch am Sonntag. Viele Menschen haben dann Zeit. Sie können dort Bücher ausleihen.
>
> Anhören　·　Wörter im Text　·　Quellen
>
> Zurück　　　　　　　　　Weiter

This fictional excerpt illustrates the layout. A discreet “Mit KI erstellt” label opens an explanation of how the story was produced. Sources and required notices remain accessible without scripts.

## Distraction-free reading

- Use one column up to 640 px wide, with at least 16 px on either side at a viewport width of 320 px. Normal body text is 19–21 px with a line height around 1.6. Use a local serif face for headings and a system font for controls. Make no external font requests.
- The light theme uses paper #FAF9F6, text #202020 and accent #28765A for the dot in the wordmark. The dark theme uses charcoal, light text and a lighter green. Check contrast before adopting the colors.
- Settings group “Schriftgröße” with klein, normal, groß and “Darstellung” with System, hell, dunkel. Keep the level directly accessible. Allow scrolling even with large text. Never clip content to fit a fixed screen height.
- “2 von 5” indicates position. Opening a text does not demonstrate comprehension. A slim progress bar complements the text. Avoid red alerts about unread stories.
- Move forward with “Weiter”, the right arrow or a left swipe. Reverse those gestures to go back. Omit “Zurück” at the start of the edition. End with “Abschließen”. Never advance automatically. On completion show “Das war’s für heute.” with “Noch einmal lesen” and “Archiv”. For past editions show “Ende dieser Ausgabe.” Readers can revisit completed editions.
- Require at least 60 CSS pixels of horizontal movement and twice the vertical distance for a swipe. Ignore swipes during text selection, multitouch gestures and open dialogs. Disable shortcuts in controls that use arrow keys. Preserve browser history for Back.
- Changing articles stops playback, closes the word panel and focuses the heading. Changing levels keeps the article and edition position, stops playback and shows the new text from the start. Recalculate reading time. Archive visits leave progress in the current edition intact.

## Words in context

Readers can activate a subtly dotted underline by keyboard or touch. The relevant sense appears beside the expression on desktop and in a bottom dialog on mobile. Show the base form, part of speech, inflection, a definition at the selected level and two example sentences. “Anhören” reads the base form. “Speichern” changes to “Gespeichert”. Activating it again removes the entry and offers “Rückgängig”. Escape or “Schließen” returns focus to the expression. Hover alone never opens a dialog.

Sort saved words newest first. Show the level, explanation and original article link. Saving the same sense twice produces one entry. Distinguish different senses with identical spelling. The empty state reads “Tippe im Text auf ein markiertes Wort und wähle Speichern.” Confirm before deleting all words. Leave progress and preferences intact.

## Audio and archive

“Anhören” reads the visible headline and body, excluding sources and controls. Provide “Pause”, “Fortsetzen” and “Stopp”. Support 0.75×, 1× and 1.25× speeds. Play one stream at a time. If no local German voice exists, show “Auf diesem Gerät ist keine deutsche Stimme verfügbar.” Never send text to a speech service without consent.

Start weeks on Monday. Give today, the selected date and available editions distinct text labels. Days without editions have no empty links. Month navigation skips empty months, including across years. If today has no edition, show “Letzte Ausgabe vom …” with the actual date. On first launch with no content, show “Noch keine Ausgabe verfügbar.” with a retry option.

## Accessibility

Set the document language to de. Provide exactly one main heading, a skip link to the text and visible keyboard focus. Target WCAG 2.2 AA with at least 4.5:1 contrast for normal text and 3:1 for large text and controls. Aim for 44 × 44 CSS pixel targets on standalone controls. Inline words retain the natural line flow. Keep focus inside modal dialogs. Announce state changes briefly. Respect reduced motion preferences. Reading requires no horizontal scrolling at 200 percent zoom and 320 CSS pixels.
