# prune

tampermonkey userscript to filter and batch-delete tiktok posts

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

1. install tampermonkey and add the script.
2. open your tiktok profile page.
3. run the grid scan to map your posts.
4. set any protected ids or dates you want to keep.
5. open the first post and run simulation mode to check the results.
6. switch to real deletion mode and run it again.

## notes

- runs entirely in your browser with no external servers.
- grid cache is stored locally per profile so you do not have to rescan on reload.
