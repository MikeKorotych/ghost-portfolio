<div align="center">

# 公 — Ghost Portfolio

**A neon city that grows out of my GitHub year.
Seven products, one face made of code, one phosphor colour.**

[**▶ Enter the city**](https://korotych-portfolio-tau.vercel.app/en/)

![The city on a wide screen and on two phones](docs/preview.webp)

</div>

---

A portfolio in the spirit of *Ghost in the Shell (1995)* and *The Matrix*: a dark,
green world you fly through instead of scrolling.

- **The city is real data.** Every tower is one day on GitHub, its height is how
  much got done. Point at a tower to see the day and the lines of code written.
- **Two ways through it.** On a phone you fly down a street through the year. On a
  wide screen the whole year lies below, and every product rises from the day of
  its first commit.
- **Today is still being built.** A crane puts blocks of code together and melts
  them into the tower of today. Click it to come closer.
- **The face is mine**, and it is all signs: a small 3D head is lit and drawn again
  in every frame, and each cell shows the sign that is just as heavy and as bright.
  It comes out of the rain, blinks, follows your pointer, and falls into the city
  when you move on.
- **It is a tube.** Grain, rows, bent glass and an afterglow go over everything, the
  card with the words too.
- **It never locks you out.** Without WebGL or JavaScript the same texts and links
  are a plain page. Reduced motion is respected. Ukrainian and English.

## Make it yours

The code is **open source (MIT)**: take it, remix it, build your own.

```bash
git clone https://github.com/MikeKorotych/ghost-portfolio
cd ghost-portfolio
npm install
npm run dev
```

| What | Where |
| --- | --- |
| GitHub user for the towers | `src/contributions.js` |
| Site address, products, links, contacts | `src/content/site.js` |
| All texts, one file per language | `src/content/uk.js`, `src/content/en.js` |
| The email | `src/template.js` |
| Icons and screenshots | `public/art/` |
| Where everything stands, on phones and on wide screens | `src/plan.js` |
| The head behind the signs, and the points of the face | `public/art/face/head.bin`, `src/data/face-points.js` |

The GitHub year loads live. A saved copy is baked into the pages for the first
paint and for the days when the API is down. Lines of code are always a saved
copy, because GitHub tells them only to the owner of the repositories; merges and
commits of more than 5,000 lines are left out. `npm run snapshot` refreshes both
and needs the [GitHub CLI](https://cli.github.com) signed in. `npm test` checks
the texts, the links and the files behind them.

The license covers the code. The product icons, the screenshots and my face are
not part of it, so please bring your own.

## Credits

Built by [Mykhailo Korotych](https://github.com/MikeKorotych) with
[three.js](https://threejs.org) and [Vite](https://vite.dev). The GitHub year
comes from [github-contributions-api](https://github.com/grubersjoe/github-contributions-api).
The shape of the head is derived from [ICT-FaceKit](https://github.com/ICT-VGL/ICT-FaceKit)
by the USC Institute for Creative Technologies (MIT).
If you make something cool with it, a link back is appreciated but not required.
