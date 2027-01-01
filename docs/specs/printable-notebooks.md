# Printable Notebooks

Terms follow the project glossary.

## Problem Statement

The Person wants pocket notebooks with their own mix of lined pages, dated weekly spreads and monthly habit trackers. Ready-made notebooks fix the order and the weeks. Making one by hand means working out which page goes where on an A4 sheet, so that it folds into a booklet in the right order.

## Solution

A web page at `https://notebook.elentok.com` that builds a printable pocket notebook. The Person picks a size (A6, A7, Field Notes or Passport), arranges pages, makes a cover from a picture with a cover label, and checks a preview. The page makes two PDF files: the pages, printed two-sided on A4, and the cover, printed on one side of a thick A4 sheet. On-screen steps say how to cut, fold and staple. Several named notebooks are kept in the browser, and each can be saved to a backup file and loaded back.

## User Stories

1. As the Person, I want to create a named notebook with a size and a first day of the week, so that I can start a new booklet.
2. As the Person, I want to rename a notebook, so that I can tell my notebooks apart.
3. As the Person, I want to delete a notebook after a confirmation, so that old ones go away and none goes by accident.
4. As the Person, I want a list of my notebooks, newest first, so that I can open the one I need.
5. As the Person, I want to change the size and the first day of a notebook at any time, so that I do not have to start over.
6. As the Person, I want to add one lined page or a run of them, so that I have room for free writing.
7. As the Person, I want to add a run of weeks from a date, so that I get dated weekly spreads.
8. As the Person, I want to add a page of habit graphs for a month, so that I can track numbers.
9. As the Person, I want to add a page of habit calendars for a month, so that I can track what I did each day.
10. As the Person, I want to edit the habits on a page, so that names, months and scales are printed or left to write by hand.
11. As the Person, I want to change which week a weekly spread shows, so that I can fix a wrong date.
12. As the Person, I want to move pages, so that the notebook is in my order.
13. As the Person, I want to remove a page, so that I can drop what I do not need.
14. As the Person, I want the tool to add filler pages by itself, so that each week spreads over two facing pages and the booklet can be folded.
15. As the Person, I want a page limit with a clear message, so that the booklet stays foldable.
16. As the Person, I want evenly spaced lined pages, so that I can write on them.
17. As the Person, I want a weekly spread with dated days and a Notes block, so that I can plan a week.
18. As the Person, I want habit graphs I can read on a small page, so that I can put one dot per day.
19. As the Person, I want habit calendars, so that I can circle the days.
20. As the Person, I want to preview the spreads, so that I see which page is which week before printing.
21. As the Person, I want a cover picture, so that the notebook looks like mine.
22. As the Person, I want to move and zoom the cover picture, so that the right part shows.
23. As the Person, I want a cover label with a name and a date, so that I know what the notebook is.
24. As the Person, I want to preview the cover, so that I see front and back before printing.
25. As the Person, I want to preview the A4 sheets, so that I see what each sheet side will print.
26. As the Person, I want a pages PDF that folds into the booklet in the right order, so that I only print, cut and fold.
27. As the Person, I want a cover PDF, so that I can print it on thick paper.
28. As the Person, I want print settings and cut, fold and staple steps on screen, so that the booklet comes out at the right size.
29. As the Person, I want every change saved by itself, so that I do not lose work.
30. As the Person, I want a warning when a change could not be saved, so that I do not trust a lost change.
31. As the Person, I want a clear message when the browser does not let the page open its data, so that I can fix it and do not think my notebooks are gone.
32. As the Person, I want a notebook that cannot be opened to stay listed, so that nothing is thrown away by itself.
33. As the Person, I want two tabs not to overwrite each other, so that newer work is safe.
34. As the Person, I want a note while Chrome may delete my data, so that I can protect it.
35. As the Person, I want to save a notebook to a backup file, so that I have a copy outside the browser.
36. As the Person, I want to load a backup file as a new notebook, so that I get my work back without replacing anything.
37. As the Person, I want a bad backup file refused with a reason, so that it adds nothing broken.
38. As the Person, I want to deploy the page to my address with one command, so that I can use it every day.
39. As the Person, I want a local copy and project checks, so that the tool can be built and tested.
40. As a new user, I want a ready-made notebook in the list, so that it is clear what the tool makes.

## Implementation Decisions

The approved mocks hold the words of every message and label. The builder screen mock is `14-builder-screen.html`. The Print dialog mock is `17-print-from-preview.html`. Where this spec differs from a mock, this spec wins. Names, dates and pictures in the mocks are samples.

### Stack and commands

- TypeScript, React, Chakra UI and Vite, with pnpm, in one new package at the repo root. No server code and no router.
- Biome for format and lint, Vitest for unit tests, Playwright for browser tests.
- The `gx check` setup gets four checks: format, lint, typecheck and test. The test check runs Vitest. Playwright tests run with `pnpm run e2e`.
- `pnpm run start` builds the page and serves it at `http://127.0.0.1:4178`. If the port is taken, it fails and says so. It never picks another port.
- `pnpm run deploy` builds the page and runs `wrangler pages deploy dist --project-name=notebook`. Only the Person runs it, with their Cloudflare login, and adds the address in Cloudflare. No Agent deploys.

### One layout step

- One pure layout step turns a notebook into shapes, pictures and words placed in millimetres: each page, each sheet side and the cover. The preview and both PDFs are drawn from it.
- The font is Saira, regular and bold (static TTF files), with Arimo as a backup for letters Saira lacks. Both are shipped with the page. The preview uses the same fonts and draws with no kerning.
- The app's own buttons, menus, headings, fields and dialogs use Saira, with Arimo as a backup.
- Words that do not fit their space get smaller, using the real font widths. This holds for habit names, cover label words and graph scale numbers.
- Printed words are English. Right-to-left text is not supported. A character that neither font has, such as an emoji, prints as an empty box.
- Print is black and grey.

### Sizes and page rules

- Portrait page sizes: A6 105 × 148 mm, A7 74 × 105 mm, Field Notes 89 × 140 mm, Passport 89 × 124 mm.
- Every page has a 5 mm margin on every side. Nothing is printed in it, except the marks on a sheet.
- A page list entry is a lined page, a week (its start date), a graph page (3 habits: name, month, lowest or empty, highest or empty) or a calendar page (6 habits: name, month).
- Filler pages are lined pages that are worked out from the list and never stored. One goes before a week that would start on a right page (page 1 is a right page, so a week starts on an even page number). More go at the end until the page count is a multiple of 4.
- The page count includes filler pages. The sheet count is the number of strips (page count ÷ 4) divided by the strips per sheet, rounded up.
- One rule writes the counts in the editor header and on the list card. Header: "12 pages · 2 sheets + cover", "1 sheet" in the singular, and "0 pages" with no sheet part. Card: "A6 · 12 pages".
- A notebook holds at most 128 pages added by the Person. A week counts as 2 and filler pages do not count. An add that would pass the limit adds nothing and shows, in the dialog, "Nothing was added. A notebook holds at most 128 pages, and this would make N." The message goes away when a field changes.
- A notebook name has 1 to 60 characters, a habit name 0 to 20, a cover box 0 to 40. A graph's lowest value is empty or a whole number from 0 to 999, and its highest value empty or a whole number from 1 to 999. With both filled, the lowest is lower than the highest. A name of only spaces counts as empty.
- A first day change moves each week to the one that shares six days: one day earlier from Monday to Sunday, one day later from Sunday to Monday.
- A size change keeps the page list, the typed values and the cover picture position and zoom.

### Page looks

The looks are those of the mocks `02-page-looks.html` (A6, A7, Field Notes) and `09-passport-page-looks.html` (Passport). Mock 02 draws 4 mm margins. The margin is 5 mm, and the drawing inside a block (text sizes, baselines, line weights) stays as drawn. Every row is 5 mm high, except habit calendar rows on A7, which are 4 mm.

| Size | Lined page lines | Weekly rows per block (last block on the page last) | Graph rows | Weekday names |
| --- | --- | --- | --- | --- |
| A6 | 27 | 6, 6, 6, 8 | 7 | two letters |
| A7 | 19 | 4, 4, 4, 5 | 4 | one letter |
| Field Notes | 26 | 6, 6, 6, 6 | 6 | two letters |
| Passport | 22 | 5, 5, 5, 6 | 5 | two letters |

- **Lined page.** Full-width lines, 5 mm apart, the first 10 mm from the top edge. No header and no margin line.
- **Weekly spread.** Four day blocks on the left page. Three day blocks and a "Notes" block on the right page. The week name is at the top of the left page. Blocks start 11 mm from the top and follow each other with no gap. Spare rows go to the last block of each page. Days read "Mon 28". No week number.
- **Week name.** "4 – 10 Jan 2027" inside a month, "26 Jan – 1 Feb 2027" across months, "28 Dec – 3 Jan 2027" across years. Only the end year is written.
- **Habit graph.** Three upright blocks on a page, spread evenly from the top margin to the bottom margin. A block is 5.5 mm for the name, then the rows, then 3 mm for the day numbers. The name is at the top left and the month ("January 2027") at the top right. The plot runs from 10 mm from the left edge to the right margin, with one column per real day of the month over the full width. Every day is numbered on A6. Days 1, 5, 10 and so on are numbered on the other sizes.
- **Graph scale.** The bottom line shows the lowest value, or 0 when it is empty, and the numbers go up in even steps. The step is 1, 2, 3 or 5 times a power of ten: the smallest one where lowest + step × rows reaches the highest value. So the top number can be higher than the typed one. With only the lowest value typed, only that number is printed, at the bottom line. With both empty, no numbers are printed.
- **Habit calendar.** Six on a page, two columns with a 5 mm gap, three rows of blocks spread evenly between the top and bottom margins. A block is 10 mm (name, month, weekday names and the first week row) plus five more week rows. The name is at the top left and the month ("Jan 2027") at the top right, then the weekday names, then six week rows of plain day numbers with no borders. Only days of that month are shown.
- An empty habit name prints a line to write on.
- The first day of the week sets the day order in weekly spreads and calendars.

### Cover look

As in `08-cover-look.html`.

- The cover has the page size, front and back side by side. One picture wraps around both, and runs 3 mm past the trim on all four sides. At the default position its middle lands on the fold.
- The picture fills that area and the extra is cut off. Zoom is 1x (just fills) to 2.5x. Moving left, right, up and down never leaves a blank area. A new picture starts centred at 1x.
- With no picture the cover is white.
- The cover label is a white box with a 1 mm dark border and rounded corners, 76% of the page width and 22% of its height, centred across the front, its top 18% down. It is shown unless "Show name and date box" is unchecked; then the picture shows there, in the preview and the cover PDF.
- The name is bold and the date regular, smaller. An empty box prints a grey line to write on.
- Two 5 mm staple marks sit on the outside of the fold, centred at one quarter and three quarters of the height.

### Sheets and marks

- Pages print on A4 portrait, two-sided, flip on the long edge, for every size. A sheet is cut into strips. A strip folds once and gives 4 pages.

| Size | Strip unfolded | Strips per sheet |
| --- | --- | --- |
| A6 | 210 × 148 mm | 2, one above the other |
| Field Notes | 178 × 140 mm | 2, one above the other |
| Passport | 178 × 124 mm | 2, one above the other |
| A7 | 148 × 105 mm | 4, turned 90 degrees, two columns by two rows |

- The strips are centred on the sheet.
- With N pages there are N/4 strips. Strip i counts from 0, the outermost. Front: left page N − 2i, right page 2i + 1. Back: left page 2i + 2, right page N − 2i − 1.
- Strips fill sheet 1 first, top to bottom (A7: top left, top right, bottom left, bottom right), then sheet 2. Each back sits behind its own front.
- A7 strips turn clockwise on the front and counter-clockwise on the back.
- Unused places stay blank.
- Marks are short grey lines, 5 mm long, printed on the front of each sheet only. No ink is within 5 mm of an A4 edge.
- **Cut marks.** At both ends of each cut line, on the line, from 5 mm inside the A4 edge inward. A cut line within 5 mm of the edge gets no mark. Every sheet has the full set of cut marks of its size, also with unused places.
- **Corner marks.** At each corner of each strip place, also unused ones, on the cut lines, from the corner inward along the strip's edge. They stay after an earlier cut removes the cut marks. A side within 5 mm of the A4 edge is not cut and gets none, and the part of a mark that is within 5 mm of the edge is left out. Strips that touch share marks.
- **Fold marks.** At both ends of the fold of each used strip, on the fold, from the strip's end inward, never closer than 5 mm to the A4 edge. They lie in page margins.
- **Strip number.** A tiny number beside one fold mark (the top one, and the left one on a turned A7 strip), about 2 mm from the fold. Number 1 is the outermost strip.
- **Cover sheet.** A4 landscape, one side, the cover centred, back on the left and front on the right. Cut marks (both ends of the four trim lines) and fold marks start outside the 3 mm picture overrun and run 5 mm outward. Corner marks lie on the trim lines, on top of the picture, and run 5 mm inward from each corner of the trimmed cover.

### PDF files

- Two files made with `@cantoo/pdf-lib` and `fontkit` on the main thread, with no Web Worker: pages and cover.
- The pages PDF presets two-sided with long-edge flip and no scaling. The cover PDF presets one side and no scaling.
- Fonts are embedded as subsets. The font is set on a page only when it changes.

### Storage

- IndexedDB through the `idb` library. One record per notebook: schema version 1, id, revision, creation time, name, size, first day, page list and cover settings. Pictures are in their own store. A third store holds the ids of deleted notebooks. A delete removes the record and the picture and adds the id in one transaction.
- **A missing record.** A notebook counts as deleted only when its id is in that store. A save that finds neither the record nor the id (Chrome removed the data) writes the whole notebook back from memory, picture included, with no message. A notebook with unsaved changes stays on the list.
- Every change is saved at once. There is no Save button. One save runs at a time. A save counts only when its transaction is done.
- **Save error.** The change stays on screen and in memory, with the yellow warning "**Not saved.** The browser storage is full. Delete a notebook or free space on the Mac. You can still print." The same words serve every save error. The page closes the connection, opens a new one on the next change and then writes everything still unsaved, pictures included. The warning goes away when all is saved. It shows on the list and in the editor. Unsaved changes stay when the Person moves between screens. While anything is unsaved, closing or reloading the tab brings up the browser's own leave-page question.
- **Printing and saving to file** use the notebook in memory, so both work with a save error.
- **Blocked.** Any failure to open storage at start turns editing off and never shows an empty list. The screen has the top bar with "Load from file…" and "New notebook" off, one red message, no notebook list and no bookmark note. A full disk (`QuotaExceededError`) shows "**The disk is full, so the page cannot open your notebooks.** Free space on the Mac, then reload." Any other failure shows "**This browser does not let the page save, so editing is off.** Allow site data for notebook.elentok.com in Chrome, then reload.", with the host and port the page is open at.
- **Unreadable or newer notebook.** It stays listed with "Cannot be opened. It is damaged, or a newer version saved it." and only "Delete". It is never changed or removed by itself. It shows its stored name, or "New notebook" when no name can be read. It is sorted by its creation time, or last when that cannot be read.

### Two tabs

- Each save checks the notebook's revision. A tab with an old copy cannot overwrite a newer one. When a save is refused, the tab reloads the notebook and shows "This notebook was changed in another tab. It was reloaded, and your last change was not saved."
- The other tab reloads a notebook after a change, and the list follows too. A reload that loses nothing shows no message. A reload closes an open editor dialog, and then the same message shows, because typed values were not saved.
- A notebook deleted in another tab (its id is in the deleted store) sends the Person back to the list with "“Trip 2026” was deleted in another tab." (with its name). A record that is only missing is not a delete.

### Bookmark note

- The page calls `navigator.storage.persist()` at every start. While the answer is no, a yellow note shows under the top bar on the list (also with no notebooks) and in the editor: "**Chrome may delete your notebooks when the disk is nearly full.** Bookmark this page, then reload it." It cannot be closed.

### Messages

- Order under the top bar: bookmark note, then the "Not saved" warning, then a blue or red message.
- A blue or red message stays until the Person leaves the screen or another message replaces it.

### Notebook list

- The first screen, also after every reload. Cards are newest first, by creation time, for new and loaded notebooks. Each card has "Open", "Save to file", "Rename" and "Delete". The top bar has the heading "Notebooks", "Load from file…" and "New notebook". The list scrolls.
- Under the top bar and any notes or messages, a grey line always says what the app does: "Make your own pocket notebook: pick the pages, print them on A4, then cut, fold and staple." It also shows with no notebooks and while they load. The editor does not have it.
- With no notebooks: the top bar has only the heading, and "No notebooks yet", "New notebook" and "Load from file…" are in the middle.
- **New notebook** dialog: name (default "New notebook"), size (default A6), week start (default Sunday). "Create" opens the editor of the new notebook. It has no pages, no picture and empty cover boxes.
- **Rename** dialog: the name, "Save". It opens from a card and from the editor header.
- **Delete** dialog: "Delete “Summer 2027”?", "Its pages and cover picture are removed. This cannot be undone."

### Demo notebook

- A start that finds no stored notebook and no deleted id adds "Demo notebook" to the list, and does not open it. So it does not come back after a delete, and someone who has or had notebooks never gets it. The check and the write are one transaction, with a fixed id, so two tabs add one.
- It is a normal notebook: A6, weeks starting on Sunday. Its 16 pages are a lined page, four weeks (from the first week that starts in the current month), a graph page ("Sleep (hours)", "Water (glasses)", "Mood"), a calendar page ("Read", "Stretch", "Walk", "No sugar", "Floss", "Journal") and five lined pages. The habits have the current month.
- Its cover picture is art made for this project, shipped as a JPEG file outside the main bundle. The cover label reads "Demo notebook" and the month, such as "January 2027".
- When the picture cannot be loaded, or the demo cannot be written, the page starts without it, with no message, and the next start tries again.

### Editor

- Header: "← Notebooks", the name (cut with an ellipsis when long), "Rename", "Save to file", size, week start, the counts and "Print". The same ellipsis rule holds on list cards and page rows.
- Left side, 440 px: the line "Add after the selected page:" ("Add:" when nothing is selected), the four add buttons, and the page list. The add buttons stay in place and the list scrolls.
- Right side: the tabs "Pages", "Cover" and "A4 sheets", and the preview. The editor opens on "Pages" with nothing selected. The tabs show also before there are pages.
- The layout is made for the Mac's browser. There is no phone layout. In a window too small for it, the window scrolls.

### Page list

- A row shows a drag handle, "p. N" or a range, the title and its buttons. Titles: "Lined page", "Week 3 – 9 Jan 2027", "Habit graphs · Jan 2027", "Habit calendars · Jan 2027". A habit page with several months names each once, in habit order: "Habit graphs · Jan 2027, Feb 2027".
- Week and habit rows have "Edit". Every added row has up, down and remove. Filler rows are dashed, read "Filler page" and "added by itself", and cannot be selected, moved or removed.
- New pages go after the selected row, or at the end with none selected. The new entry becomes selected (the last one of a run).
- Rows move by dragging or with the arrow buttons. A move skips filler pages. Up is off on the first added row and down on the last.
- Remove acts at once, with no confirm and no undo. When the selected row is removed, the selection moves to the next added row, or the previous one.
- With no pages the list is empty.

### Add and edit dialogs

- A dialog applies on its main button. Cancel and Escape discard.
- "Add lined pages": "How many", default 1.
- "Add weeks": "First week: pick any day in it" (default today), "Number of weeks" (default 4), and under them the date range of the whole run.
- "Add habit graphs": "Month" (default the current month) and "One page with 3 graphs."
- "Add habit calendars": "Month" and "One page with 6 calendars."
- A new habit page has the chosen month in every place and empty names and scales.
- "Habit graphs, page 6": three rows of name, month, "Lowest" and "Highest", with "Leave a name, or both Lowest and Highest, empty to write it by hand." While a lowest value is not lower than its highest, "Done" is off and "Lowest must be lower than Highest" shows. "Habit calendars, page 7": six rows of name and month, with "Leave a name empty to write it by hand." Button "Done".
- "Week, pages 2 and 3": "Any day in the week", the week name under it, "Done". Any picked date means the week that holds it.
- Date and month fields are Chrome's own, for years 1900 to 2999. Another value counts as empty.
- Fields cannot take an invalid value: length caps, digits only in counts and scales. The main button is off while a notebook name is empty, a count is empty or 0, or a date or month field is empty.

### Preview

- **Scale.** One scale for all sizes, so a smaller size looks smaller: a page is drawn at the mock's A6 width (330 px for 105 mm), the cover at 600 px for an A6 cover, a sheet at 330 px wide. A preview shrinks, keeping its shape, when the space is smaller.
- **Pages tab.** Shows one spread with the pager "Pages 2 – 3 of 12". Page 1 and the last page show alone, on their own side, with an empty dashed outline on the other side and "Page 1 of 12". Selecting a row shows its spread. With nothing selected it starts at page 1. The pager does not change the selection.
- **Cover tab.** The trimmed cover with the fold line and staple marks, then "Choose picture…", "Remove picture", the checkbox "Show name and date box" (checked at first, saved with the notebook; unchecked, the two boxes below are off and keep their text), the boxes "Name on the cover" and "Date on the cover", and the sliders "Left and right", "Up and down" and "Zoom". The preview follows each change. Next to "Remove picture", "AI prompt…" opens a dialog with a read-only prompt for an image AI and "Copy prompt": the picture's size at 300 dpi for the notebook's size, back on the left and front on the right, the 3 mm that is cut off, the safe distances, the cover label's area when shown, and an empty theme line at the end.
- **A4 sheets tab.** One side of one page sheet at a time, as it will print (page content and marks), with a "p. 12" label on a light blue tag in the middle of each page, on screen only. A7 pages show turned. Pager "Sheet 1 of 2, front". The cover sheet is not in this view.
- With no pages, "Pages" and "A4 sheets" show "No pages yet" and "Add lined pages, weeks or a habit page on the left."
- A pager arrow is off at its end. When pages are removed, the pager moves to the nearest one that exists.

### Cover picture

- JPEG, PNG or WebP, up to 30 MB (30,000,000 bytes). A file of another type, over the size, or one that cannot be decoded shows "This file was not added. Choose a JPEG, PNG or WebP picture of up to 30 MB." on the Cover tab, and changes nothing. The message goes away on the next pick or tab change.
- The stored copy is a JPEG with at most 3000 pixels on the long side, never enlarged, the right way up, with transparent parts white. The Person's file is not touched.
- "Remove picture" asks "Remove the cover picture?". A good new file over an old picture asks "Replace the cover picture?" after it is picked.
- With no picture, "Remove picture" and the three sliders are off.

### Print dialog

- "Print" opens “Print “Summer 2027””: the two files with the print settings on the left, the steps on the right, and "Close". It is off with no pages.
- Both PDFs are made when the dialog opens. "Open pages PDF" and "Open cover PDF" are real links that open a new tab, off until their file is ready. No `window.open`. A file URL is revoked only when a new one replaces it.
- If a PDF cannot be made, "The PDF could not be made. Try again." shows and its link stays off. Closing and opening Print tries again.
- The words and the eight steps are those of the `print` mock state of `17-print-from-preview.html`.
- Both files are printed from Mac Preview at 100% scale: the Person downloads each file in Chrome and opens it in Preview. Chrome's own print dialog shows no two-sided setting on the Person's Mac, so no step relies on it or on the files' presets.

### Backup file

- One file holds one notebook: its record, its cover picture and a format version. The inner format is the implementer's choice.
- "Save to file" downloads it as the notebook name plus `.notebook`, with `/ \ : * ? " < > |` turned into `-`. No message shows.
- "Load from file…" always adds a new notebook at the top of the list and never changes one. The list shows "“Summer 2027” was loaded as a new notebook." The same file can be loaded again.
- A refused file adds nothing and shows "This file was not loaded." and then one of: "It is not a notebook file, or it is damaged." / "A newer version of this tool saved it." / "It holds more than a notebook can, such as more than 128 pages." (any editor limit) / "It is larger than 30 MB." / "The browser storage is full. Delete a notebook or free space on the Mac."

### Keyboard and focus

- Only Escape in a dialog has a special meaning. It discards, like Cancel. In a list or editor with no dialog, Escape does nothing. There are no shortcuts.
- Tab order follows the screen: top bar left to right, messages, then the add buttons and page rows, then the tabs and preview, then the pager.
- Size, week start and the preview tabs are one Tab stop each and change with the arrow keys.
- A row title is a button that selects the row. Arrow and remove buttons have names for screen readers: "Move up", "Move down", "Remove". Moving without a mouse uses the arrow buttons.
- A dialog traps focus and starts on its first control (Chakra's default), so a confirm starts on "Cancel". Enter in a field presses the main button when it is on.
- When a dialog closes, focus returns to the control that opened it. When that control is gone or off: after deleting a notebook, to "New notebook"; after "Remove" picture, to "Choose picture…". A screen change wins over this rule.
- After a move, focus stays on the same arrow of the moved row, or on the other arrow when that one turns off. After a remove, it goes to the remove button of the newly neighbouring added row, or to "+ Lined pages" when none is left.
- When the screen changes, focus goes to the heading of the new screen: the notebook name in the editor, "Notebooks" on the list. This holds after "Open", "Create", "← Notebooks" and a delete in another tab.
- Changing tab leaves focus on the tab.
- **Why a control is off.** No words are added for this. Each reason is on the screen, and a screen reader gets it through the control's description:
  - "Print": the header count "0 pages", which shows on every tab.
  - "Remove picture" and the sliders: there is no picture. Their description is the "Choose picture…" button.
  - "Name on the cover" and "Date on the cover": "Show name and date box" is unchecked. Their description is its label.
  - A dialog's main button: the empty field, which is marked as required.
  - A PDF link while its file is made: the wait is short and the link turns on by itself. After a failure its description is "The PDF could not be made. Try again."
  - A pager or move arrow at its end needs no description.

## Testing Decisions

A good test checks what the Person can see or print: shapes at millimetre positions, words on the screen, stored data after a reload. It does not check component internals.

Two seams:

1. **Layout step and PDF writer, in Vitest.** Given a notebook, check pages, filler pages, shape positions, imposition and marks. Read the made PDFs back and check A4 size, presets, text, and that each back lines up with its front. This is the highest seam that needs no browser, and it proves print without paper.
2. **The built page at `http://127.0.0.1:4178`, in Playwright (Chromium).** Storage, dialogs, focus, file pick and download, two tabs. Failures are forced from the test: a DevTools quota override for a full storage, an injected failing `indexedDB.open` for blocked and disk-full starts, and an injected `persist()` answer for the bookmark note.

Prior art: none, the repo has no code.

## New e2e flows

New e2e flows: 10

1. **Notebooks.** Create, rename, delete with confirm, reload, list order. Needs real IndexedDB and dialog focus.
2. **Page list.** Add each page type, edit, move by drag and by button, remove, the limit message, the spread preview. Needs real drag, focus and drawn output.
3. **Cover.** Choose, refuse, move, zoom, replace and remove a picture. Needs the browser's image decoding and file picker.
4. **Print dialog.** Links become ready, the fetched files are PDFs with the right page counts, the sheets view. Needs blob links in a built bundle.
5. **Backup.** Save, load back, and each refused file. Needs real download and file pick.
6. **Blocked start.** Blocked and disk-full messages. Needs the real start path of the page.
7. **Save error.** Warning, recovery, leave-page question, print and save to file meanwhile. Needs a real failing transaction.
8. **Two tabs.** Refused save, reload, delete elsewhere. Needs two real pages on one origin.
9. **Bookmark note.** Shown and hidden by the `persist()` answer. Needs the real start path.
10. **Demo notebook.** Added on a first visit, printable, gone after delete and reload, not added when a notebook is stored. Needs the built picture file and the real start path.

## Verification

The repo has no flow catalog, so no entry cites a catalog flow. Browser checks run against `pnpm run start` at `http://127.0.0.1:4178`.

Notebooks (stories 1 to 5)

- Catalog flows: none.
- Commands: `pnpm run e2e` exits 0.
- New flow "Notebooks": create a notebook from the list, see the editor; rename it from the header and from a card; change size and week start and see the preview and week names follow; create a second and see it first; delete one, checking that Cancel and Escape keep it, and that focus goes to "New notebook"; see focus on the screen's heading after "Create", "Open" and "← Notebooks"; with no notebooks see the two buttons only in the middle; reload and see the list and the kept values.

Page list and filler pages (stories 6 to 15)

- Catalog flows: none.
- Commands: `pnpm run e2e` exits 0, and the test check of `gx check --full` passes.
- New flow "Page list": add lined pages, weeks, a graph page and a calendar page; edit a habit page to two months and see both in the row title; edit a week; move rows by drag and by arrow; remove a row and see the selection and focus move; see filler rows appear and go; try to pass 128 pages and see the message with nothing added.
- Vitest: filler placement, page and sheet counts, the 128 limit and the first day change in both directions.

Page looks (stories 16 to 19)

- Catalog flows: none.
- Commands: the test check of `gx check --full` passes.
- New tests in Vitest, for all four sizes: line, row and graph counts of the page looks table; the 5 mm margin; block positions; week names inside a month, across months and across years; a 28-day and a 31-day graph; scale steps for 10 on A6 and A7; a six-week calendar month on A7 and Passport; empty name and scale.
- The look is checked by the Mock states lines `a6-typed-monday`, `a7-typed-monday`, `field-notes-typed-monday`, `a6-empty-sunday`, `a7-empty-sunday`, `field-notes-empty-sunday`, `passport-typed-monday` and `passport-empty-sunday`.

Previews (stories 20, 24, 25)

- Catalog flows: none.
- Commands: `pnpm run e2e` exits 0.
- New flow "Page list": the Pages tab shows page 1 alone on the right and the last page alone on the left with "Page N of N", and spreads between.
- New flow "Cover": the Cover tab shows the cover with fold line and staple marks, also with no pages.
- New flow "Print dialog": the A4 sheets tab pages through each sheet front and back, with content, marks and "p. N" labels.

Cover (stories 21 to 23)

- Catalog flows: none.
- Commands: `pnpm run e2e` and the test check of `gx check --full` pass.
- New flow "Cover": choose a picture, refuse a wrong type, move and zoom, replace (Cancel keeps the old one) and remove with confirm; type cover words, a long one shrinking; reload and see all kept; with no picture see "Remove picture" and the sliders off, described by "Choose picture…".
- Vitest: label geometry, empty lines, staple marks and no blank area at the slider ends, for all four sizes.
- The look is checked by the Mock states lines `a6-typed`, `field-notes-typed`, `passport-typed`, `a7-typed`, `a6-light-picture`, `a6-long-words`, `a6-empty-words`, `a7-no-picture`, `a7-no-picture-empty` and `adjust-picture`.

Printing (stories 26 to 28)

- Catalog flows: none.
- Commands: `pnpm run e2e` and the test check of `gx check --full` pass.
- New flow "Print dialog": open Print, see both links off and then on, fetch both files, check page counts, see the steps, close and see focus on "Print"; with no pages see "Print" off and described by "0 pages".
- Vitest: read the PDFs back for all four sizes: A4 portrait pages and landscape cover, the presets, the strip page order for 4, 12 and 172 pages, A7 turning, backs behind fronts, marks, and no ink within 5 mm of an A4 edge.

Saving and storage (stories 29 to 32)

- Catalog flows: none.
- Commands: `pnpm run e2e` exits 0.
- New flow "Save error": with a quota override, a change shows "Not saved", printing still works, leaving asks; lift the override, change again and see the warning go and everything kept after a reload. Then remove the notebook's record and picture from the test, as Chrome would, make a change, reload and see the whole notebook back with its picture.
- New flow "Blocked start": blocked storage and a full disk each show their message, both top buttons off, no list and no bookmark note.
- New flow "Notebooks": a change survives a reload; a seeded unreadable record is listed with only "Delete" and is still stored unchanged.

Two tabs (story 33)

- Catalog flows: none.
- Commands: `pnpm run e2e` exits 0.
- New flow "Two tabs": one tab's change shows in the other; a save from an old copy is refused with the message; deleting in one tab sends the other to the list with the message and focus on "Notebooks".

Bookmark note and backup (stories 34 to 37)

- Catalog flows: none.
- Commands: `pnpm run e2e` exits 0.
- New flow "Bookmark note": the note shows on the list and editor when `persist()` answers no, and not when it answers yes.
- New flow "Backup": save a notebook with a picture, load it back as a new one at the top, with the same pages and cover; load a text file, a newer version, an over-limit file and a file over 30 MB, and see each message with nothing added.

Deploy and local copy (stories 38, 39)

- Catalog flows: none.
- Commands: `gx check --full` exits 0 and runs format, lint, typecheck and test. `pnpm run start` serves the page at `http://127.0.0.1:4178`, and a second run while it is up fails. The package's `deploy` script builds and runs `wrangler pages deploy dist --project-name=notebook`. No Agent runs it.

Demo notebook (story 40)

- Catalog flows: none.
- Commands: `pnpm run e2e` and `pnpm run test` exit 0.
- New flow "Demo notebook": as listed above.
- Vitest: the demo's dates, page count and backup limits; one demo from two starts; none after a delete, with a stored notebook, or when loading or writing it fails.

**Mock states**

Every scenario is seeded as for someone who has deleted the demo notebook.

Mocks `06-builder-screen.html` and `13-backup-and-note-look.html` are replaced by mock 14 and have no lines. Scenarios are Playwright seeds, all new: `empty` (no notebooks), `basic` (notebooks "Summer 2027" A6 with a week, a second week, a graph page, a calendar page and lined pages, 12 pages in all, "Reading log" Passport, and one unreadable record), `basic-cover` (`basic` with a cover picture), `empty-cover` (one notebook "Summer 2027" with no pages, a cover picture and the words "Summer 2027" and "Jan – Mar"), `looks` (one notebook per size with the typed and empty habits and Monday or Sunday start of the look mocks) and `covers` (one notebook per cover state). The look mocks are drawn at 1000 or 390 px wide. The app is checked at 1280, comparing the named part.

The stored mock 14 does not show these, and the spec text wins: single first and last pages, sheet content, short months, two months in a row title, the habit dialog words, native date fields and newest-first order. Its limit message says 150, and with scenario `basic` the page says 149. The `pdf-failed` state of mock 17 draws both PDF links on, and a link whose file failed is off.

- `editor`, $(gx tickets root)/printable-notebooks/mocks/14-builder-screen.html, 1280, `basic`, header save-button size week-start print-button add-buttons page-list views spread,
  open "Summer 2027" and select the first week.
- `list`, $(gx tickets root)/printable-notebooks/mocks/14-builder-screen.html, 1280, `basic`, load-button new-button notebook-list save-button,
  open the page with `persist()` answering yes.
- `list-empty`, $(gx tickets root)/printable-notebooks/mocks/14-builder-screen.html, 1280, `empty`, note new-button load-button,
  open the page with `persist()` answering no.
- `new`, $(gx tickets root)/printable-notebooks/mocks/14-builder-screen.html, 1280, `basic`, notebook-list load-button new-button dialog,
  press "New notebook".
- `rename`, $(gx tickets root)/printable-notebooks/mocks/14-builder-screen.html, 1280, `basic`, notebook-list dialog,
  press "Rename" on "Summer 2027".
- `delete`, $(gx tickets root)/printable-notebooks/mocks/14-builder-screen.html, 1280, `basic`, notebook-list dialog,
  press "Delete" on "Summer 2027".
- `editor-empty`, $(gx tickets root)/printable-notebooks/mocks/14-builder-screen.html, 1280, `empty`, header add-buttons views message print-button,
  create a notebook.
- `editor-empty-cover`, $(gx tickets root)/printable-notebooks/mocks/14-builder-screen.html, 1280, `empty-cover`, header add-buttons views cover cover-controls,
  open "Summer 2027" and the "Cover" tab.
- `remove-picture`, $(gx tickets root)/printable-notebooks/mocks/14-builder-screen.html, 1280, `basic-cover`, views cover cover-controls dialog,
  open "Summer 2027", "Cover", press "Remove picture".
- `replace-picture`, $(gx tickets root)/printable-notebooks/mocks/14-builder-screen.html, 1280, `basic-cover`, views cover cover-controls dialog,
  open "Summer 2027", "Cover", pick another good picture.
- `add-lined`, $(gx tickets root)/printable-notebooks/mocks/14-builder-screen.html, 1280, `basic`, add-buttons page-list dialog,
  press "+ Lined pages".
- `add-weeks`, $(gx tickets root)/printable-notebooks/mocks/14-builder-screen.html, 1280, `basic`, add-buttons page-list dialog,
  press "+ Weeks".
- `add-habits`, $(gx tickets root)/printable-notebooks/mocks/14-builder-screen.html, 1280, `basic`, add-buttons page-list dialog,
  press "+ Habit graphs".
- `edit-habits`, $(gx tickets root)/printable-notebooks/mocks/14-builder-screen.html, 1280, `basic`, page-list dialog,
  press "Edit" on the graph row.
- `edit-week`, $(gx tickets root)/printable-notebooks/mocks/14-builder-screen.html, 1280, `basic`, page-list dialog,
  press "Edit" on the first week.
- `limit`, $(gx tickets root)/printable-notebooks/mocks/14-builder-screen.html, 1280, `basic`, dialog message,
  press "+ Weeks", type 70 weeks, press "Add". The message ends "would make 149."
- `cover`, $(gx tickets root)/printable-notebooks/mocks/14-builder-screen.html, 1280, `basic-cover`, header add-buttons page-list views cover cover-controls,
  open "Summer 2027" and the "Cover" tab.
- `cover-refused`, $(gx tickets root)/printable-notebooks/mocks/14-builder-screen.html, 1280, `basic-cover`, views message cover cover-controls,
  on the "Cover" tab pick a text file.
- `sheets`, $(gx tickets root)/printable-notebooks/mocks/14-builder-screen.html, 1280, `basic`, header page-list views sheet,
  open "Summer 2027" and the "A4 sheets" tab.
- `print`, $(gx tickets root)/printable-notebooks/mocks/17-print-from-preview.html, 1280, `basic`, dialog print-files steps,
  press "Print" and wait for the links.
- `pdf-failed`, $(gx tickets root)/printable-notebooks/mocks/17-print-from-preview.html, 1280, `basic`, dialog message print-files steps,
  make the PDF step fail, then press "Print".
- `storage-full`, $(gx tickets root)/printable-notebooks/mocks/14-builder-screen.html, 1280, `basic`, note message header page-list,
  answer `persist()` no, open "Summer 2027", override the quota, make a change.
- `storage-blocked`, $(gx tickets root)/printable-notebooks/mocks/14-builder-screen.html, 1280, `empty`, load-button new-button message,
  make `indexedDB.open` fail with `UnknownError`, then load.
- `storage-disk-full`, $(gx tickets root)/printable-notebooks/mocks/14-builder-screen.html, 1280, `empty`, load-button new-button message,
  make `indexedDB.open` fail with `QuotaExceededError`, then load.
- `changed-elsewhere`, $(gx tickets root)/printable-notebooks/mocks/14-builder-screen.html, 1280, `basic`, message header page-list,
  open "Summer 2027" in two tabs, hold the second tab's update notice, change the first, then change the second.
- `deleted-elsewhere`, $(gx tickets root)/printable-notebooks/mocks/14-builder-screen.html, 1280, `basic`, message notebook-list,
  open a notebook in one tab and delete it in another.
- `list-note`, $(gx tickets root)/printable-notebooks/mocks/14-builder-screen.html, 1280, `basic`, note notebook-list,
  open the page with `persist()` answering no.
- `editor-note`, $(gx tickets root)/printable-notebooks/mocks/14-builder-screen.html, 1280, `basic`, note header page-list views spread,
  answer `persist()` no and open "Summer 2027".
- `loaded`, $(gx tickets root)/printable-notebooks/mocks/14-builder-screen.html, 1280, `basic`, message notebook-list,
  load a backup of "Summer 2027". The new copy is first in the list.
- `load-not-notebook`, $(gx tickets root)/printable-notebooks/mocks/14-builder-screen.html, 1280, `basic`, message notebook-list,
  load a text file.
- `load-newer`, $(gx tickets root)/printable-notebooks/mocks/14-builder-screen.html, 1280, `basic`, message notebook-list,
  load a file with a higher format version.
- `load-over-limit`, $(gx tickets root)/printable-notebooks/mocks/14-builder-screen.html, 1280, `basic`, message notebook-list,
  load a file with more than 128 pages.
- `load-too-big`, $(gx tickets root)/printable-notebooks/mocks/14-builder-screen.html, 1280, `basic`, message notebook-list,
  load a file over 30 MB.
- `load-storage-full`, $(gx tickets root)/printable-notebooks/mocks/14-builder-screen.html, 1280, `basic`, message notebook-list,
  override the quota, then load a good backup.
- `a7-typed-monday`, $(gx tickets root)/printable-notebooks/mocks/02-page-looks.html, 1280, `looks`, lined-page weekly-spread habit-graph habit-calendar,
  open the A7 typed notebook and page through the Pages tab.
- `field-notes-typed-monday`, $(gx tickets root)/printable-notebooks/mocks/02-page-looks.html, 1280, `looks`, lined-page weekly-spread habit-graph habit-calendar,
  open the Field Notes typed notebook and page through the Pages tab.
- `a6-typed-monday`, $(gx tickets root)/printable-notebooks/mocks/02-page-looks.html, 1280, `looks`, lined-page weekly-spread habit-graph habit-calendar,
  open the A6 typed notebook and page through the Pages tab.
- `a7-empty-sunday`, $(gx tickets root)/printable-notebooks/mocks/02-page-looks.html, 1280, `looks`, lined-page weekly-spread habit-graph habit-calendar,
  open the A7 empty notebook and page through the Pages tab.
- `field-notes-empty-sunday`, $(gx tickets root)/printable-notebooks/mocks/02-page-looks.html, 1280, `looks`, lined-page weekly-spread habit-graph habit-calendar,
  open the Field Notes empty notebook and page through the Pages tab.
- `a6-empty-sunday`, $(gx tickets root)/printable-notebooks/mocks/02-page-looks.html, 1280, `looks`, lined-page weekly-spread habit-graph habit-calendar,
  open the A6 empty notebook and page through the Pages tab.
- `passport-typed-monday`, $(gx tickets root)/printable-notebooks/mocks/09-passport-page-looks.html, 1280, `looks`, lined-page weekly-spread habit-graph habit-calendar,
  open the Passport typed notebook and page through the Pages tab.
- `passport-empty-sunday`, $(gx tickets root)/printable-notebooks/mocks/09-passport-page-looks.html, 1280, `looks`, lined-page weekly-spread habit-graph habit-calendar,
  open the Passport empty notebook and page through the Pages tab.
- `a6-typed`, $(gx tickets root)/printable-notebooks/mocks/08-cover-look.html, 1280, `covers`, cover picture label name-text date-text staple-marks,
  open the A6 typed cover on the "Cover" tab.
- `field-notes-typed`, $(gx tickets root)/printable-notebooks/mocks/08-cover-look.html, 1280, `covers`, cover picture label name-text date-text staple-marks,
  open the Field Notes typed cover on the "Cover" tab.
- `passport-typed`, $(gx tickets root)/printable-notebooks/mocks/08-cover-look.html, 1280, `covers`, cover picture label name-text date-text staple-marks,
  open the Passport typed cover on the "Cover" tab.
- `a7-typed`, $(gx tickets root)/printable-notebooks/mocks/08-cover-look.html, 1280, `covers`, cover picture label name-text date-text staple-marks,
  open the A7 typed cover on the "Cover" tab.
- `a6-light-picture`, $(gx tickets root)/printable-notebooks/mocks/08-cover-look.html, 1280, `covers`, cover picture label name-text date-text staple-marks,
  open the cover with a light, tall picture.
- `a6-long-words`, $(gx tickets root)/printable-notebooks/mocks/08-cover-look.html, 1280, `covers`, cover picture label name-text date-text,
  open the cover with long words.
- `a6-empty-words`, $(gx tickets root)/printable-notebooks/mocks/08-cover-look.html, 1280, `covers`, cover picture label name-line date-line,
  open the cover with a picture and empty boxes.
- `a7-no-picture`, $(gx tickets root)/printable-notebooks/mocks/08-cover-look.html, 1280, `covers`, cover label name-text date-text staple-marks,
  open the A7 cover with words and no picture.
- `a7-no-picture-empty`, $(gx tickets root)/printable-notebooks/mocks/08-cover-look.html, 1280, `covers`, cover label name-line date-line staple-marks,
  open the A7 cover with no picture and empty boxes.
- `adjust-picture`, $(gx tickets root)/printable-notebooks/mocks/08-cover-look.html, 1280, `covers`, cover move-x-slider move-y-slider zoom-slider,
  on the "Cover" tab move the three sliders.

## Self-decided design questions

Choices marked "normally asked" set a look or words, or add something the Person sees.

| Question | Choice | Reason |
| --- | --- | --- |
| Is the cover sheet in the A4 sheets view? (normally asked) | No, page sheets only | The mock counts "Sheet 1 of 2" for two page sheets, and the Cover tab shows the cover |
| What does the Cover tab draw? (normally asked) | The trimmed cover with fold line and staple marks | It shows what the finished notebook looks like |
| Where do sheet marks sit and how long are they? (normally asked) | 5 mm long, from 5 mm inside the A4 edge; none for a cut within 5 mm of it | The printer cannot print the outer 5 mm |
| Marks on a sheet with unused places? (normally asked) | All cut marks of the size; fold marks and numbers on used strips only | One rule, and the cuts stay the same |
| Where is the strip number? (normally asked) | About 2 mm from the fold beside one fold mark | As the `sheets` mock state shows, hidden once nested |
| Where are cover marks? (normally asked) | Outside the 3 mm overrun, 5 mm long, outward; also corner marks on the trim, 5 mm inward | The corner marks stay as cut guides after an earlier cut; short ones may show on the cover |
| How are cut guides kept after the first cut? (normally asked) | Short marks at each strip corner, also on the cover | The first cut removes the marks near the A4 edge |
| Page looks at 5 mm margins for A6, A7 and Field Notes? (normally asked) | The row counts and block rules above, from the passport mock | Mock 02 was not redrawn, and the rows fit all sizes |
| Graph numbers wider than their column? (normally asked) | They get smaller | The 5 mm margin stays clear |
| Preview scale? (normally asked) | One scale for all sizes, from the mock's A6, shrinking to fit | Sizes look as they are |
| Empty half beside a single page? (normally asked) | A dashed outline | The picked variant of the round 2 comparison page shows it |
| Long lists and small windows? (normally asked) | Page list and notebook list scroll, add buttons stay; the window scrolls | Nothing is cut off |
| Long notebook name? (normally asked) | Ellipsis | Same as page rows |
| One sheet? (normally asked) | "1 sheet" | Plain English |
| Label with nothing selected? (normally asked) | "Add:" | The mock uses it for an empty list |
| Name of an unreadable record with no name? (normally asked) | "New notebook" | It is the default name |
| Words for save errors other than full storage? (normally asked) | The same "Not saved" words | The error name is not reliable |
| Does "Not saved" show on the list? (normally asked) | Yes, and unsaved changes stay across screens | No silent loss |
| Closing the tab with unsaved changes? (normally asked, adds the browser's own question) | The browser asks first | Prevents data loss |
| Which address does the blocked message name? (normally asked) | Host and port the page is open at | It is what Chrome's setting needs |
| Order and life of messages? (normally asked) | Note, "Not saved", other message; stays until replaced or the screen changes | Simple and never hides a warning |
| Silent reload that closes a dialog? (normally asked) | Show the "changed in another tab" message | Typed values were lost |
| "30 MB"? | 30,000,000 bytes | How the Mac counts |
| Characters in a file name | `/ \ : * ? " < > \|` become `-` | A valid file on the Mac |
| Order of months in a row title | Habit order on the page | No sorting code |
| Years in date fields | 1900 to 2999 | No broken week names |
| Name of only spaces | Counts as empty | It would print as nothing |
| "Create" goes where? | To the new notebook's editor | The next step is adding pages |
| Selection after adding a run | The last new entry | The next add follows the run |
| Picture pick that is refused over an old picture | Message only, no question | Nothing would change |
| Focus, keys and disabled buttons | As in "Keyboard and focus" | Chakra's defaults, focus never lands on nothing, and no new words |
| A record missing at save | Written back unless its id is in the deleted store | A delete and a removal by Chrome stay apart, also when a tab's notice is late |
| Undecodable picture | The refused picture message | It says what to choose |
| Are Playwright tests in the project checks? | No, `pnpm run e2e` | The checks are format, lint, typecheck and test |
| Test seams and new flows | Two seams, nine flows, as above | Highest seams that prove print and storage |
| Mock states width for look mocks | 1280, comparing the named part | The app has no narrow layout |

## Out of Scope

- Letter paper.
- Turning the paper by hand for two-sided printing.
- One folded sheet with 8 pages.
- A habit grid with habits as rows and days as columns.
- A command line tool.
- Printing on the inside of the cover.
- A printed instruction page.
- A phone layout.

### Left out

- Extra: one backup file for all notebooks, and a reminder to save a backup.
- Extra: accounts and sync between devices.
- Extra: page types beyond the request, such as dot grid or plain pages.
- Extra: copying a notebook.
- Extra: right-to-left text, such as Hebrew, in typed names and cover text.
- Extra: offline use and installing the website as an app.
- Extra: readable names for the two downloaded PDF files.
- Extra: a "try saving again" button after a save error. The next change tries again.
- Rare case: a warning for characters the fonts lack, such as emoji. They print as an empty box.
- Rare case: a warning when a zoomed picture will print less sharp.
- Rare case: handling storage that gets blocked while the page is already open.
- Rare case: inner margin correction for thick notebooks. Trimming the open edge is optional.
- Rare case: after a save error, another tab saves a newer copy. The reload drops all unsaved changes.
- Rare case: a PDF tab left open after Print is opened again. A download from it may fail.

## Slices

- `printable-notebooks-impl-1`: Build and print a notebook. User stories 1 to 29, 38 and 39. The Person can build a notebook with pages and a cover, preview it and print it.
- `printable-notebooks-impl-2`: Keep notebooks safe. User stories 30 to 37. The Person is warned before work can be lost, and can save and load backup files.

## Further Notes

- Nothing was printed from the tool, folded or stapled yet. The test sheet proved size and margins from a test PDF.
- Downloading a file in Chrome and printing it from Preview was not run as one route.
- It is not known whether Chrome keeps the data on the deployed address or in the Person's own profile. The bookmark note stays if it does not.
- Whether a home stapler goes through 43 folded strips (the largest notebook) and a cover is not measured. No decision rests on it.
