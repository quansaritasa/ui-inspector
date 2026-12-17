# Changelog

## 1 — split 8 files over 200 lines
Cut at function boundaries into editvar2, editvar3, editreset, editstates,
editstep, overlaydraw, panelrows, formatchanges, editalign. No logic change.

## 2 — review fix
Moved the stranded "States:" comment from editvars.js to the top of
editstates.js, next to the code it describes.
