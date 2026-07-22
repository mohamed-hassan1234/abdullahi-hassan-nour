# Tailwind CSS Complete Beginner Guide

Interactive Tailwind CSS lesson presentation for beginner students.

**Subtitle:** Learn Tailwind CSS Utility Classes Through Interactive Examples

## Technologies

- HTML5
- Tailwind CSS v3 (CDN)
- Vanilla JavaScript
- JSON (`data/slides.json`)
- Custom CSS (`assets/css/animations.css`) for slide transitions only

No Node.js, npm, or build tools required.

## Project Structure

```
tailwind-css-slides/
├── index.html
├── README.md
├── assets/
│   ├── css/
│   │   └── animations.css
│   └── js/
│       └── app.js
└── data/
    └── slides.json
```

## How to Run (VS Code Live Server)

`fetch()` requires a local server. **Do not** open `index.html` directly with `file://`.

1. Open the `tailwind-css-slides` folder in **VS Code**.
2. Install the **Live Server** extension (Ritwick Dey).
3. Right-click `index.html`.
4. Select **Open with Live Server**.

The presentation opens in your browser (usually `http://127.0.0.1:5500`).

## Features

- Previous / Next slide navigation
- Slide counter and animated progress bar
- Keyboard: `→` / `Space` (next), `←` (prev), `Home`, `End`, `Escape`
- Fullscreen mode
- Table of Contents sidebar
- Light / dark mode toggle
- Restart presentation
- Copy Code buttons with toast notification
- Live previews beside code examples
- Student challenges with Show Answer
- 12-question interactive quiz with scoring
- Searchable final cheat sheet
- Print-friendly lesson summary
- Accessible controls (`aria-label`, focus styles)
- `prefers-reduced-motion` support

## Slides Overview (53 slides)

1. Cover · 2. Overview · 3. Objectives · 4–8. Introduction topics  
9–40. All utility topics (Colors → Container)  
41. Common mistakes · 42–48. Real components · 49. Mini-project  
50. Practice · 51. Quiz · 52. Cheat sheet · 53. Closing

## Tailwind Safelist

Dynamic previews use **literal** class names. A hidden safelist in `index.html` ensures the Tailwind CDN compiles every class used in JSON and JavaScript.

**Never** build classes like `` `bg-${color}-500` `` with the CDN.

## Troubleshooting

| Problem | Solution |
|--------|----------|
| Blank slides / JSON error | Use Live Server, not `file://` |
| Classes not styling | Check safelist in `index.html` |
| Copy button fails | Use HTTPS or localhost (clipboard API) |

## License

Educational use — free for classrooms and bootcamps.
