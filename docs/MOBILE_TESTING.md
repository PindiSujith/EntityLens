# EntityLens - Mobile access and testing

EntityLens is a responsive company search demo using the 600 fictional records supplied by FileSure. No account, installation, or API key is required to use the deployed page.

## 1. Recommended: open the public website

On an Android or iOS phone, open the following link in a browser:

**https://pindisujith.github.io/EntityLens/**

The site is hosted on GitHub Pages over HTTPS. Your laptop does not need to be running. You can use Wi-Fi or mobile data. No sign-in is required. The project was also opened on a physical phone during local development; public-host mobile access can be checked independently using this URL.

## 2. Optional: test local changes on a physical phone

Use this only when testing code that has not yet been deployed. On the laptop, Node.js 24+ and Python 3 are required for this particular local-preview method. The deployed website itself requires neither.

1. Connect the laptop and phone to the same trusted Wi-Fi network.
2. Open PowerShell in the project directory (replace the path if you cloned elsewhere):

   ```powershell
   Set-Location D:\EntityLens
   npm.cmd run build
   python -m http.server 4174 --bind 0.0.0.0 --directory dist
   ```

   Keep that terminal running. If Windows uses the Python launcher instead, `py -3 -m http.server 4174 --bind 0.0.0.0 --directory dist` is an alternative. This serves only the generated `dist` directory, not source documentation or AI chats.
3. Open a second terminal and run `ipconfig`. Find the laptop's **Wi-Fi IPv4 address**. For example, if the address is `192.168.1.12`, open `http://192.168.1.12:4174/` on the phone. Substitute your actual address; do not use `localhost` on the phone.
4. Test the site. If it does not open, check that the server is running, the devices use the same non-isolated network, and the address and port are correct. Do not disable your firewall or expose the test server to the internet. If network policy blocks local access, use the public HTTPS page instead. Some secure browser APIs (such as clipboard access) may behave differently on plain HTTP; use the HTTPS page to verify them.
5. Stop the server with `Ctrl+C` in the terminal when finished. Rebuild before previewing further source changes.

The normal `npm.cmd start` development server binds to `127.0.0.1` and is intended for the laptop only. The optional LAN preview is deliberately separate.

## 3. Suggested mobile checks

- Open the page in portrait and landscape; ensure the search field and result controls are reachable.
- Try `manthna logistics`; choose Telangana, then 1997. Verify one record remains and the CIN ends in `100685`.
- Search `Udayan Healthcare Limited` and distinguish former-name results from current-name results.
- Expand Filters; verify the active filter count and reset/remove actions.
- Scroll the A-Z strip horizontally; the rest of the page should not overflow.
- Open a profile; close it or use Back and confirm that the query and filters remain.
- Compare two similar records; confirm that the CIN and distinguishing fields remain readable.
- Try an unrelated search and a long query; read the recovery guidance.
- Verify search with the on-screen keyboard, touch targets, and rotation. Cards are the default unless Table was previously chosen.

Automated Chromium/Edge touch and viewport checks complement these manual checks. They do not prove compatibility with every device or full accessibility conformance. All data is fictional; no official MCA verification is performed.
