# Changelog — restructure phase 3 (test/ mirrors src/)

## Counts
| | files | tests | suites | fail |
|---|---|---|---|---|
| before (`node --test test/*.test.js`) | 4 test files + harness | tests=40 | 13 | 0 |
| after (`node test/run.js`) | 16 | tests=40 | 20 | 0 |

Suites rose from 13 to 20 because two `describe` blocks (CSSOM traversal, parsing/colors/SVG) were split across files by owning function and their names repeat.

## File map
| file | folder |
|---|---|
| packaging.test.js | test/build |
| lifecycle.test.js | test/app |
| undo.test.js, standing-edits.test.js, probe.test.js, editdecl.test.js, colorfield.test.js | test/edit |
| selcache, selobs, cssvars, matchstyle, ruleindex, format, sources | test/inspect |
| tree.test.js | test/panel |
| skin.test.js | test/skin |

`test/run.js` replaces the glob and walks `test/` recursively; `test/inspector.test.js` is gone.
