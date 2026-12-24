# prune

tampermonkey userscript to filter and batch-delete private tiktok posts with zero engagement.

## install

1. install [tampermonkey](https://www.tampermonkey.net/) or [violentmonkey](https://violentmonkey.github.io/).
2. [click here to install prune](https://raw.githubusercontent.com/kyl8/prune/main/prune.user.js).

## what it does

- scans your profile grid automatically and caches post data locally.
- loops through both video and photo posts in the web player.
- runs in simulation mode by default so nothing is deleted until you confirm.
- separates deletable posts, protected posts, and logs in a draggable ui.
- exports a clean text report with dates, links, and skip reasons.

## what stays protected

posts are skipped if they match any of these rules:

- public posts
- any views or likes above 0
- ids or links added to the protected list
- dates matching your filter (`yyyy`, `yyyy-mm`, or `yyyy-mm-dd`)

post dates are decoded directly from tiktok snowflake ids.

## how to use

1. open your tiktok profile page.
2. run the grid scan to map your posts.
3. set any protected ids or dates you want to keep.
4. open the first post and run simulation mode to check the results.
5. switch to real deletion mode and run it again.

## notes

- runs entirely in your browser with no external servers.
- grid cache is stored locally per profile so you do not have to rescan on reload.
