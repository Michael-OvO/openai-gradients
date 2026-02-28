# Gradient Studio

Interactive gradient generation and animation tool inspired by [OpenAI](https://openai.com)'s visual identity. Built with vanilla JavaScript, HTML5 Canvas, and SVG — zero dependencies.

**[Try it live →](https://michael-ovo.github.io/openai-gradients)**

## Features

- **Two gradient methods** — Layered Radial (SVG) and Heightmap (Canvas + Simplex noise)
- **Real-time animation** — Smooth layer drift, rotation, and hue cycling at 60fps
- **Color locking** — Pin individual swatches or the full palette across generations
- **Post-processing filters** — Film grain, vignette, and halation overlays
- **6 aspect ratios** — 1:1, 4:3, 3:2, 16:9, 9:16, 3:4
- **Export anything** — PNG (1×/2×/4×), JPEG, WebP, SVG, and CSS (static or animated)

## Keyboard Shortcuts

| Key | Action |
| --- | --- |
| `Space` | Generate new gradient |
| `A` | Toggle animation |
| `L` | Lock / unlock all colors |
| `Escape` | Close export menu |

## Running Locally

No build step required. Serve the files with any static server:

```bash
# Python
python3 -m http.server 8000

# Node
npx serve .
```

Then open [http://localhost:8000](http://localhost:8000).

## Project Structure

```
├── index.html          Entry point
├── css/
│   └── style.css       Styling and responsive layout
└── js/
    ├── app.js          Main controller, state, UI, export logic
    ├── radial.js       SVG radial gradient layers + animation data
    ├── heightmap.js    Canvas heightmap with color interpolation
    ├── animate.js      Unified animation loop (requestAnimationFrame)
    ├── filters.js      Grain, vignette, and halation post-processing
    └── noise.js        Simplex noise and fractional Brownian motion
```

## Credits

Gradient techniques via [Justin Jay Wang](https://justinjay.wang/methods-for-random-gradients). Visual style inspired by [OpenAI](https://openai.com).

## License

MIT
