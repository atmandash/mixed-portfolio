# Atman and Suyash, web portfolio

    npm install
    npm run dev      # work on it
    npm run build    # writes the finished site to dist/, ready for Vercel, Netlify or any static host

- `index.html`: all the words and links
- `projects/<name>/index.html`: one page per project, each with a back button to the board
- `start/index.html`, `src/start.js`: the enquiry form; set `ENDPOINT` in `start.js` to receive enquiries directly
- `src/graphics.js`: the moving scene for each project, shared by the board and the project pages
- `src/ribbon.js`: the bending strip of projects on the main page
- `src/style.css`: layout; also the complete still page used for reduced motion or no WebGL
- `src/ink.js`: the WebGL layer: rough scrapbook paper, the two inks and the halftone portraits
- `tools/scrapbook.mjs`: draws the scrapbook texture, `public/scrapbook.webp` (needs `cwebp`)
- `src/main.js`: scroll choreography (`plan()` lists where the inks are at each scroll position)
- `public/people`: the two cut-out portraits
