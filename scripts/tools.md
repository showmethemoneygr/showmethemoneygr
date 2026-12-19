# Tools access

The public catalogue at `tools.html` links to four tools. A single code opens all four. Only distribute the code through private fulfilment for paid orders. Keep it out of the public site, URLs, commit messages, checkout redirects, analytics and CI logs. Test checkouts do not give access.

GitHub Pages serves the public catalogue and an encrypted archive at `assets/tools.pack`. The archive contains the HTML and interactive modules. The financial snapshots, exchange sources and calculation helpers remain public so nightly imports and the editor can continue independently. The archive uses Web Crypto PBKDF2-SHA256 and AES-GCM. The browser remembers a non-exportable decryption key in IndexedDB after a successful unlock. The code never goes to an HTTP endpoint. Forgetting access removes that key, preserving notes and research. A fresh profile, cleared site storage or a changed code will require the code again.

A shared code cannot identify individual buyers, prevent redistribution, or revoke one person. Changing it invalidates remembered access to the new archive for everyone. Previously downloaded copies and historical public versions cannot be recalled. If individual revocation becomes important, use a membership service with server-side entitlements.

## Publishing changes

Keep the current code in a private single-line file outside the web root. Back it up securely, as it is needed to edit and rotate access. Use Node 24. The commands accept file paths only.

For a new checkout, unpack once to the ignored `.tools-src/` folder.

```sh
node scripts/tools-package.mjs unpack "$HOME/private/tools-code.txt"
```

Edit `views.html`, `checklist.js` (includes the fee interface), `dividends.js` or `screener.js`. The browser loads these as ES modules with the `@tools/` import map pointing to the public assets folder. Repack with the existing code to preserve saved access.

```sh
node scripts/tools-package.mjs pack "$HOME/private/tools-code.txt"
node --test scripts/*.test.mjs metrics/*.test.mjs
```

To replace a leaked code, run the following command on the current published archive. The new private file must not exist yet.

```sh
node scripts/tools-package.mjs rotate "$HOME/private/tools-code.txt" "$HOME/private/next-code.txt"
```

Test the public catalogue, a direct tool link, unlock and browser restart over HTTPS or localhost. Publish the updated archive with the site. Replace the code in paid-order delivery and send the new code to entitled members. Never publish the unpacked directory or the code files.
