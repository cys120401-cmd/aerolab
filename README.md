# AEROLAB

A client-side aerodynamic laboratory for investigating lift, downforce and drag on a single symmetric wing. AEROLAB uses a steady finite-wing approximation. The forces are predictions. The moving lines illustrate airflow and carry no local velocity or pressure data.

**[Model and sources](docs/MODEL.md)** · **[Benchmarks and test results](docs/TESTS.md)**

## Publish free with GitHub Pages

This project runs entirely in the browser. GitHub Pages can serve it directly from a public repository on GitHub Free. No ChatGPT account, API key, dependency installation or build step is needed.

1. Extract `AEROLAB-GitHub.zip`. Open the folder containing `index.html` and `README.md`.
2. [Create a public GitHub repository](https://github.com/new) called `aerolab`. Leave the options for generating a README, license and gitignore unselected. The project already includes its README and gitignore.
3. Choose **uploading an existing file** in the empty repository. Drag the extracted files and folders into GitHub, keeping their folder structure. Commit the files to `main`. Check that `index.html` and `README.md` appear at the top level, alongside `src/` and `assets/`.
4. Open **Settings → Pages**. Under **Build and deployment**, choose **Deploy from a branch**, then select **main** and **/(root)** and click **Save**.
5. Once deployment finishes, select **Visit site** on the Pages screen. With the repository name above, the default address is `https://YOUR-USERNAME.github.io/aerolab/`.

The site and repository contents are public. For future changes, commit the edited files to the same branch. GitHub Pages will redeploy them. If the page returns a 404, check that the deployment finished and that the lowercase `index.html` is at the repository root. If the page loads without controls or styling, check that `src/`, `assets/` and `styles.css` are present alongside it.

### Optional upload using Git

If you prefer the command line, use these commands in place of step 3. Start in the extracted project folder with Git installed and authenticated to GitHub. Replace `YOUR-USERNAME` with your GitHub username and use an empty remote repository.

```sh
git init -b main
git add .
git commit -m "Add AEROLAB aerodynamic laboratory"
git remote add origin https://github.com/YOUR-USERNAME/aerolab.git
git push -u origin main
```

Then follow steps 4 and 5 above.

## Project files

```text
index.html     Main page and controls
styles.css     Layout and responsive styling
src/           JavaScript modules for the model, drawing and interactions
assets/        Logo, local fonts and font licenses
docs/          Scientific model, references and verification report
tests/         Numerical and browser tests
scripts/       Generator for an optional offline HTML file
package.json   Local development and test commands
README.md      Setup, usage and deployment instructions
.gitignore     Excludes local dependencies, caches and generated files
.nojekyll      Tells GitHub Pages to serve the static files directly
```

## Run locally

Use a current browser with ES modules, Canvas 2D, SVG, ResizeObserver and native dialogs. The site has no runtime dependencies to install. From the repository root, start a local static file server.

```sh
python3 -m http.server 3000 --bind 127.0.0.1
```

Open <http://127.0.0.1:3000/>. The optional `npm start` command serves the same files on all interfaces for a development preview. All computation and CSV creation happen in the browser. There are no accounts, backend routes, API keys, external fonts or analytics.

### Single-file offline copy

The source entry point loads ES modules over HTTP. To create a separate self-contained HTML file for offline use, run the following command with Node.js 20 or newer.

```sh
npm run offline
```

Open `dist/AEROLAB.html` in a browser with import map support and permission to open local files. The generated document embeds the same modules, fonts, licenses and graphics. It needs no server. External scientific references require a connection when followed. If local files are blocked by browser policy, use the static HTTP version.

## Learn in the tunnel

- **Change the wing directly.** Drag the round grip vertically to change signed incidence. Drag the airspeed label horizontally. The sidebar stays synchronized with both handles and remains available in expanded view. Arrow keys and the plus and minus buttons adjust one step at a time. Locked challenge inputs also disable their matching handles.
- **Follow one path.** Switch on **Trace**, then drag the green marker vertically or tap an open part of the flow. The arrow keys move the selected path. Use **Layers** to choose traces, streamlines or particles, and set the density of the drawing. Changing the display never changes the underlying calculations.
- **Ask why.** The explanation below the readouts follows the most recent control. Select **Explore**, a force label, the angle label or a metric heading to open a worked explanation. Make a prediction and compare the before and after values. These examples leave the current design and score untouched.
- **Set a target.** Choose **Hold lift** for an aircraft or **Hold downforce** for a racing wing. Type a nonnegative target magnitude in whole newtons. The default targets are 5,000 N and 400 N, respectively. The model assigns the sign, solves continuously for the required angle and shows the maximum attainable force if the target is beyond ±8°. Switch back to manual control to recover the previous angle.

## First investigation

1. In **Wind Tunnel**, choose Aircraft and **Pin comparison**. Select **Double speed**. At a fixed 4° angle the model predicts four times the lift and drag. Their ratio stays the same.
2. Reset, turn on **Hold lift** at 5,000 N, then select **Double speed** again. Compare the required angle and efficiency. Click **Explore** to check a prediction about induced drag.
3. In **Experiment**, select Aircraft and Airspeed. Choose **Run experiment**. Compare the two curves at 40 and 80 m/s. Fixed lift requires a smaller angle as speed rises. Choose Baseline drag and Induced drag in turn to see why efficiency changes.
4. In **Challenges**, try **Carry the load**. Find an airspeed that meets the drag limit while producing 5,000 N. Check the design to record a passing score in newtons.

## Controls and modes

- **Wind Tunnel** uses sliders and editable numbers. Press Enter or leave a number field to apply it. Native range controls constrain manual entries to the allowed grid. Reset and wing changes restore defaults and clear the pin. A pinned comparison displays the current result minus the snapshot. Expand **Air & coefficients** to vary density, span efficiency and baseline drag. **Show the math** displays signed lift, derived quantities and numerical substitutions.
- **Challenges** lock all unspecified variables, use the reference air and coefficients, and score only feasible designs. The lower drag wins in the aircraft cases. Greater downforce wins for racing. Reset restores the starting inputs. Passing counts and best scores stay in memory until the page reloads. Each challenge includes three independent rounds. Round one uses the original specification. Two extension rounds vary the load, span or drag budget. **Show hint** adapts to the current design. **Check design** explains a failure or reports the performance gap to the best legal setting after a pass. **Restore best** retrieves the best passing design for this round. **Next round** advances to another brief. The challenge limits are invented examples.
- **Experiment** starts with the aircraft angle sweep. Changing sweep or preset clears the displayed run and disables export until the next run. Standard sweeps always use preset inputs. **Compare two wings** sweeps signed angle at a common speed with separate area and aspect ratio settings. After the first comparison, changes update the graph, table and export immediately.
- **Reading graphs**. Hover, tap, or focus the plot and use the arrow keys, Home and End to inspect samples. Escape dismisses the tooltip. Straight lines join valid samples. Dots mark peak sampled efficiency even when plotting a different quantity. No single peak is marked on a flat efficiency series. The results table scrolls in both directions and can receive keyboard focus.
- **Display**. The layer menu toggles airflow, vectors, angle guides and the grid. The airflow animation respects reduced motion. Escape exits expanded view. The model guide is accessible from all modes.

## Static deployment

Copy `index.html`, `styles.css`, `src/` and `assets/` together to the document root or a subdirectory of any static host. Preserve the relative paths, including font license files. Serve JavaScript with a JavaScript MIME type and WOFF2 files as fonts. No build, route rewrites, database or server process specific to AEROLAB is required. The following creates a minimal deployable directory.

```sh
mkdir -p dist/site
cp index.html styles.css dist/site/
cp -R src assets dist/site/
```

Point the static host's publish directory to `dist/site`. Check the default aircraft readouts against [the test report](docs/TESTS.md) and download a CSV from Experiment. A script policy allowing scripts from the same origin suffices for the multi-file version. The single-file variant uses inline code, data URLs and an import map.

## Tests

```sh
npm test
npm run offline
python3 tests/browser.py
```

The numerical tests require Node.js 20+ and no third-party packages. The optional browser suite requires Python 3, Python Playwright and Chromium. Install Playwright in a virtual environment with `python3 -m pip install playwright` and use `python3 -m playwright install chromium` if Chromium is absent. The suite uses `CHROMIUM` if set, then a system `chromium`, then Playwright's browser. It starts its own temporary loopback HTTP server.

## Source map

| Path | Responsibility |
| --- | --- |
| [src/model.js](src/model.js) | Pure SI calculations, inverse load solution, geometry and optima |
| [src/studies.js](src/studies.js) | Presets, parameter grids, challenge scoring, sweeps and CSV |
| [src/tunnel.js](src/tunnel.js) and [src/flow.js](src/flow.js) | Direct manipulation, Canvas drawing, independently scaled vectors, illustrative paths and tracer |
| [src/rounds.js](src/rounds.js) | Nine challenge scenarios, grid search and context-sensitive hints |
| [src/lessons.js](src/lessons.js) | Worked explanations and model-based prediction questions |
| [src/app.js](src/app.js) | Navigation, controls, comparison, calculations and challenge feedback |
| [src/experiment.js](src/experiment.js) and [src/chart.js](src/chart.js) | Sweep interface, accessible table and lightweight SVG plot |
| [src/ui.js](src/ui.js) | Numeric formats and shared icons |
| [scripts/offline.mjs](scripts/offline.mjs) | Optional self-contained distribution generator |

Inter and IBM Plex Mono are bundled from Fontsource under the SIL Open Font License. See [Inter](assets/inter-license.txt) and [Plex](assets/plex-license.txt).
