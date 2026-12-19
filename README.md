# Portfolio 5

## Admin

Open /admin on the canonical Netlify site. The first owner selects the private setup file and chooses a username and a password of at least 16 characters. Keep the file private. It contains a signed activation ticket scoped to one hostname, expires on 2 January 2027 and cannot overwrite an existing owner. Only the verification key is committed. The site stores a salted scrypt verifier in Netlify Blobs. Production and preview have distinct storage and tickets. Local sign-in uses a temporary password generated on launch.

The manager includes inbox actions, page counts, drafts, review, publishing and previous-version restore. Daily page counts include repeat visits except Do Not Track. Inbox messages are visible for 90 days and pruned on activity. Use the reply address to open your own mail client.

## Import and privacy

Import a trusted English text PDF up to five pages and 2 MB. A local TF-IDF nearest-neighbour classifier and line parser recognise headings and extract content. Use standard section headings, one record per block and vertical bars between role and company or project and stack. Verify all extracted information before publishing. Unrecognised groups retain existing content. Scans require OCR first. New records can be added, reordered or removed manually. The editor preserves the headline, personal bio and existing screenshot associations.

Save draft stores a private snapshot including a selected PDF. Publishing makes all published fields and the entire uploaded PDF public. Check it for personal details first. With no uploaded PDF, /resume provides a printable copy of the public profile. The previous published version can be restored from the manager. Serve trusted PDFs only. File checks do not replace malware scanning.

## Local use

Use Node.js 24. In the packaged Windows edition extract all files and open Start-Portfolio.cmd. From the source tree run npm ci, npm test, npm run build and npm start. Open http://127.0.0.1:8080/admin with username owner and the temporary password in the terminal. Local content persists in .local-data and stays separate from the hosted site. Never commit that directory or private PDFs.

Netlify builds dist and deploys the portfolio function. A function-only OWNER_NAME and OWNER_HASH override takes precedence for owner recovery. Use server/hash.mjs with a password manager pipe to generate the salted verifier privately. Never place the result in client code.
