# Croxies Basketball

The website of the Croxies court in Đông Hà, Quảng Trị, Vietnam. It shows the court in 3D, tells the story of the two teams that play there, and raises money for a new pair of FIBA-standard hoops.

**Live site: [eastriverbasket.com](https://eastriverbasket.com)** (in Vietnamese)

[![The 3D court seen from the drone view, with a simulated 3v3 game being played and the donation bar below](docs/court.webp)](https://eastriverbasket.com)

## The pages

### Sân bóng: the court and the fundraiser

- A 3D model of the real court, measured from drone video, with drone, top and under-the-hoop views.
- A simulated 3v3 or 5v5 game between Croxies and East River, just for fun.
- A donation bar, a bank transfer QR code and a button that copies the account number.

### Croxies: the team since 2015

A timeline that draws itself as you scroll, with photos from the Facebook pages of Croxies and K League.

![Croxies timeline starting on 24/7/2015, with the club logo and an early team photo](docs/timeline.webp)

### Thành viên: the members

Every generation from F0 to F4, plus Croxies Prime, the women's team and East River. Members without a photo get their initial, and a form on the page lets them send one.

![Members of generation F1, each cut out in front of a gold arch](docs/members.webp)

### Câu chuyện về East River: how East River began

The first practice in 2022, told through the photos from that day.

![East River page with a photo of players resting beside the court at their first practice](docs/east-river.webp)

### On a phone

<img src="docs/phone.webp" width="560" alt="The court page and the members page on a phone">

## Run it on your computer

There is nothing to build or install apart from [Node.js](https://nodejs.org).

```bash
npx serve
```

Then open the address it prints. Opening the HTML files directly won't work, because the page links and the 3D court need a server.

To test the game simulation:

```bash
node game.test.mjs
```

## Common changes

| To change | Edit |
| --- | --- |
| The amount raised | `value` in the `<progress>` tag in `index.html`, then the "cập nhật ngày" date further down |
| The fundraising goal | `max` in the same tag, plus the places in the page text that say 40 triệu |
| A member | Their `<li>` in `thanh-vien.html` |
| A member's photo | The file in `img/cau-thu/`, then raise the `?v=` number after its name so browsers fetch the new one |

## Publish

The site is hosted on Vercel. Pushing to GitHub does **not** update it. To publish from this folder:

```bash
npx vercel deploy --prod
```

## What is in here

| File | What it does |
| --- | --- |
| `index.html`, `croxies.html`, `thanh-vien.html`, `east-river.html` | The four pages |
| `style.css` | All the styling |
| `court.js` | Builds the 3D court |
| `game.js` | Decides what happens in the simulated game |
| `players.js` | Draws and animates the players |
| `app.js` | Donation bar and copy button |
| `tabs.js` | Transitions and sounds between pages |
| `vercel.json` | Domain redirects and browser caching |
| `docs/` | Pictures for this README, not part of the site |

## Credits

- 3D: [three.js](https://threejs.org), MIT licence, in `vendor/`.
- Fonts: Phudu and Signika, SIL Open Font License, in `fonts/`.
- Photos belong to Croxies, East River, K League and the people in them. Please ask before reusing them.
