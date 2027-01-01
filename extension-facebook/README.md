# So7baFit – Facebook posting (Chrome extension)

Puts posts approved on the Social page (`/dashboard/social`) on the owner's own Facebook profile, in the owner's own browser.
For Facebook Pages use the official link on the same page; this is only for personal profiles.

- `site.js` runs on so7bafit.com and localhost:3000 and carries messages between the page and the extension.
- `background.js` keeps the times, keeps one line of due posts in storage, hands them one by one to any open Social page (or opens one behind the others), and drives one Facebook tab. It opens behind whatever is in front, never takes the focus, and closes after the post unless another is due within a minute.
- `quiet.js` runs only in that tab: it tells Facebook that the tab is in front, because Facebook draws nothing otherwise.
- `facebook.js` fills Facebook's own post box and presses Post. When Facebook changes its page, this is the file to fix.
- `accounts.js` saves the sign-in of each of the owner's own accounts (never a password) in this browser and switches between them.
- `read.js` reads one post by its link (words, photos, video) for the New post form, or the posts of a page or a search for the Many posts screen. It changes nothing on Facebook. Up to 200 posts a time, for at most four minutes.
- `story.js` knows how Facebook writes a post in its data, and `listen.js` hears the posts it sends while a list is scrolled.
- It stops before posting when Facebook is signed out, open under another name, or already holds an unfinished post.

No build step. Load this folder with `chrome://extensions` → Developer mode → Load unpacked.
After a change raise `version` in `manifest.json` and pack the download again (from this folder):

```powershell
Compress-Archive -Path *.js,*.json,*.png -DestinationPath ../public/extensions/so7bafit-facebook.zip -Force
```
