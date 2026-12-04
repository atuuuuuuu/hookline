<p align="center"><img src="assets/logo.svg" width="96" alt="Hookline logo"></p>

<h1 align="center">Hookline</h1>

<p align="center"><b>See the song. Loop the hook. Cut the rest.</b><br>
A <a href="https://spicetify.app">Spicetify</a> extension that draws the parts of every song on Spotify's progress bar, so you can loop any part, jump to the chorus, and decide where each song starts and ends.</p>

<p align="center"><img src="docs/demo.gif" alt="Hookline demo: hovering the song parts, looping the hook from the right-click menu, dragging the loop edge, and turning the loop off"></p>

## Install

### From the Marketplace

1. Open the **Marketplace** in Spotify (it comes with Spicetify).
2. Search for **Hookline** and click **Install**.

### By hand

1. Download `hookline.js` from the [latest release](https://github.com/atuuuuuuu/hookline/releases/latest).
2. Put it in the `Extensions` folder inside your Spicetify folder. `spicetify path userdata` prints where that folder is, and `spicetify config-dir` opens it.
3. Run:
   ```sh
   spicetify config extensions hookline.js
   spicetify apply
   ```

To remove it: `spicetify config extensions hookline.js-` and then `spicetify apply`.

## Features

**Song parts on the progress bar.** A thin strip above the bar shows the song's sections. Parts that sound alike, like every chorus, share a shade. The part playing now stands taller. Hover a part to see its letter and times. Click it to jump there.

**The hook, highlighted.** Hookline picks the loudest part that comes back more than once and colors it in your theme's accent color. Press <kbd>⌥H</kbd> (<kbd>Alt+H</kbd> on Windows and Linux) to jump straight to it.

**Loop any part.** Right-click the bar and choose **Loop part C**, or press the Hookline button next to the lyrics button, or press <kbd>⌥L</kbd> (<kbd>Alt+L</kbd>). The loop edges snap to the beat so the music repeats in time. Drag either edge to make the loop longer or shorter.

**Start and end points.** Right-click the bar and choose **Start this song at 0:12** or **End this song at 3:40**. Hookline remembers them, and the song starts and stops there every time it plays: no more long intros, silent endings or hidden tracks. The cut-off parts of the bar are hatched.

**Fits your theme.** Every color comes from your theme's `--spice-*` colors, and the menus and settings reuse Spotify's own look.

<p align="center"><img src="docs/preview.png" width="720" alt="Hookline: song parts above the progress bar, a loop around one part, and the right-click menu"></p>

| Right-click menu | Settings |
|---|---|
| <img src="docs/shots/03-menu-only.png" width="260" alt="Right-click menu with loop, hook and start/end actions"> | <img src="docs/shots/07-settings-only.png" width="420" alt="Hookline settings window"> |

## Settings

Open them from your profile menu (**Hookline**) or from the bottom of the right-click menu.

| Setting | What it does | Default |
|---|---|---|
| Show song parts | Draws the parts above the progress bar | On |
| Highlight the hook | Colors the hook in your theme's accent color | On |
| Click a part to jump to it | Clicking a part seeks to its start | On |
| Snap loop edges to | Beat, Bar, or Off (the exact spot you clicked) | Beat |
| Use start and end points | Songs start and stop at the points you set | On |
| Saved songs | Shows how many songs have points, with **Clear all** | |
| Shortcuts | <kbd>⌥L</kbd> loop the part that's playing, <kbd>⌥H</kbd> jump to the hook | On |

## FAQ

**How does Hookline know the parts of a song?**
Spotify analyses every track and splits it into sections. Spicetify passes that data to extensions (`Spicetify.getAudioData`). Hookline compares the sound of each section to group the ones that repeat and to guess the hook. The sections come from Spotify; the grouping and the hook are Hookline's best guess, so now and then it will pick the wrong part.

**Why don't I see parts on some songs?**
Podcasts, audiobooks, ads and local files have no analysis, and Spotify may lack it for some tracks. Hookline then hides the strip; the rest of Spotify works as usual.

**Does it work with Spotify Free?**
Yes. It was built and tested on a Free account.

**Where are my start and end points stored?**
In Spicetify's local storage on this computer. They are not synced to your other devices, and nothing is sent anywhere.

**How is this different from Loopy Loop, the loop extension that ships with Spicetify?**
Loopy Loop sets loop and skip points by hand. Hookline shows the song's structure, so you can loop a whole chorus with one click, snap loops to the beat, jump to the hook, and see your start and end points on the bar.

**The Hookline button is missing from the playbar.**
Hookline places its button next to Spotify's lyrics button. If a Spotify update moves that button, Hookline falls back to Spicetify's own button slot. Everything is still in the right-click menu and the shortcuts.

**Something broke after a Spotify update.**
Run `spicetify backup apply` after every Spotify update. If Hookline still misbehaves, [open an issue](https://github.com/atuuuuuuu/hookline/issues/new/choose) with your Spotify and Spicetify versions. Hookline turns off any feature whose Spicetify API is missing instead of breaking the client.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE)

## More by atu

- [Convrt](https://github.com/atuuuuuuu/Convrt): hold Shift while dragging a file to convert it (HEIC to JPG, MOV to MP4, images to PDF). macOS.
- [Wheelie](https://github.com/atuuuuuuu/Wheelie): reverse your mouse wheel and keep your trackpad natural. macOS.
- [Ejectr](https://github.com/atuuuuuuu/Ejectr): tells you which app is stopping a drive from ejecting. macOS.
- [Crispwall](https://github.com/atuuuuuuu/crispwall): make any picture a sharp wallpaper for your exact screen.
- [Unpacked](https://github.com/atuuuuuuu/unpacked): explore your Spotify, Instagram and YouTube data exports in the browser.
- [Humanizer](https://github.com/atuuuuuuu/humanizer): find the sentences that read machine-made and rewrite only those.
