# White Board

Run counter, per-well stage count and Days/Nights XO notes for the wireline crew.

Live app: https://borealelinepd.github.io/whiteboard/ (moving to https://whiteboard.borealpd.com, Cloudflare Worker `whiteboard`, built from the `cloudflare` branch; test copy whiteboard-test.borealpd.com)

- Install on a PC: open the link in Microsoft Edge, then ... menu > Apps > Install White Board.
- Works without internet after the first open. Updates load the next time it's opened with a connection.
- Help: https://borealelinepd.github.io/whiteboard/help.html (also under More > Help in the app).
- Crew data is saved on each PC only. Nothing typed into the app is stored in this repo.

To update: upload the new `index.html` here (Add file > Upload files > Commit changes).
- QC tags and review (Cloudflare copy only): `qc-board.js` puts each stage's BHA QC beside it, `qc.html` is where a supervisor reviews a QC and signs it with their PIN (also works on a phone), `qc-form.js` is the QC form's questions and PDF, copied from the `bha-qc` repo. The server side is `src/apps/qcreview.js` in `boreal-api`.
