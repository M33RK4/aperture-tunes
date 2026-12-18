# Aperture Tunes

Have you ever downloaded a song online and when you opened a music manager app on your phone you realized that the tags were off? Well thats what this little program that I made for myself is for. It cleans up your music files. Its styled like the screens you see on the monitors in Portal because I really love Portal and music. It started out as just a tag program, but now it's a full music player too. Also keep in mind that this is still not bug free so I will be working on that.

I made it with the assistance of Opus 5.5

It does two jobs:

- **It plays your music.** Your library sorted by album, artist and genre, a queue, playlists, an equalizer, lyrics, listening stats, and a few Now Playing screens that fit the Portal look. In amber or blue.
- **It fixes your tags.** The tagger looks your songs up online, fills in the right title, artist, album, cover, track number, year and genre, and cleans up messy file names while it's at it.

This is a personal fan project, not a real product. It isn't for sale and isn't affiliated with Valve in any way.

---

## Screenshots

Amber is the default look, and blue is one click away in the options.

| | |
|:---:|:---:|
| ![The boot screen](screenshots/boot.png) | ![Now Playing with the record slid out](screenshots/now-playing.png) |
| **The boot screen** | **Now Playing**, with the record slid out |
| ![The library](screenshots/library.png) | ![The tagger after a scan](screenshots/tagger.png) |
| **The library** | **The tagger** after a scan |
| ![The tape deck in blue](screenshots/cassette.png) | ![The equalizer in blue](screenshots/equalizer.png) |
| **The tape deck**, in blue | **The equalizer**, in blue |

---

## Installing

Grab the newest version from the [Releases](https://github.com/M33RK4/aperture-tunes/releases) page.

You need a 64-bit PC with Windows or Linux, or a Mac with macOS 13 (Ventura) or newer. The player works fine offline. The tagger and the lyric downloads need internet, since they look things up online.

| You have | Get this |
|---|---|
| Windows | **`Aperture Tunes Setup.exe`** |
| Windows, without installing | **`Aperture Tunes Portable.exe`** |
| Ubuntu, Linux Mint, Debian | **`Aperture Tunes Setup.deb`** |
| Any other Linux | **`Aperture Tunes Portable.tar.gz`** |
| A Mac with an M1 or newer | **`Aperture Tunes Mac (Apple Silicon).zip`** |
| An older Mac | **`Aperture Tunes Mac (Intel).zip`** |

(GitHub puts dots where the spaces are in those names, that's fine.)

The first time you open it, it asks for a username. That's only for the screen and it stays on your computer.

**Updating** from an older version is the same thing: install the new version over the old one (or use the new portable file instead of the old one). Your library, playlists, settings and listening stats are kept in their own folder, so nothing gets lost. Once you're on 2.1, the app lets you know by itself when there's a newer version.

Every time it starts there's a short boot screen: the old terminal powers up, the logo rolls in across the name like in the Portal intro and it runs through your music before saying welcome back. Press any key or click to skip it, or turn it off in the options under **LOOK**.

### On Windows

Run the Setup. It asks where you want it and whether you'd like a desktop shortcut, and that's it. The portable one doesn't install anything: just double-click it, it only takes a little longer to start each time.

#### ⚠ Security warning (for the antivirus protections)

Windows will probably show a **"Windows protected your PC"** screen the first time. That's because the app isn't "signed", and signing costs money that doesn't make sense for a hobby project. To open it anyway:

> Click **More info** → **Run anyway**

Some antivirus programs might be suspicious of it for the same reason. Only do this if you got the file straight from me.

### On Linux

**Ubuntu, Linux Mint, Debian and their relatives:** double-click the `.deb`, or install it in a terminal from the folder it's in:

```
sudo apt install ./Aperture*Setup.deb
```

It shows up in your app menu. To remove it again: `sudo apt remove aperture-tunes`.

**Anything else (Fedora, Arch...):** unpack the `.tar.gz` wherever you like and start `aperture-tunes` in there. `./add-to-menu.sh` puts it in your app menu.

**Keeping it playing in the tray** needs a desktop that has one. If the icon doesn't show up, just start the app again and the window comes back.

### On a Mac

The Mac version is put together without a Mac, so it's the least tested of the three. If something's off, tell me.

1. Double-click the zip and drag **Aperture Tunes** into your **Applications** folder.
2. The app isn't signed by Apple (that costs money every year), so macOS will say it's damaged or can't be checked. If you got it from the Releases page, it isn't damaged (if you didn't, delete it). Open **Terminal**, paste this and press Enter:

   ```
   xattr -cr "/Applications/Aperture Tunes.app"
   ```

3. Open it like any other app. You only have to do this once (and again after an update).

If it still doesn't open, run this too:

```
codesign --force --deep --sign - "/Applications/Aperture Tunes.app"
```

Wherever this README says **Ctrl**, it's **Cmd** on a Mac.

---

## The music player

When you open it you land in your **library**, which is everything in your Music folder. If your music lives somewhere else, go to **⚙ OPTIONS** at the bottom of the side menu and hit **[ ADD FOLDER ]**. You can add as many folders as you like, and it checks them for new songs every time you open the app.

### Finding and picking songs

Sort by **ALBUMS**, **ARTISTS**, **GENRES** or **ALL SONGS** at the top, and show albums as a **[ LIST ]** or a **[ GRID ]** of covers. **SEARCH** finds songs, artists and albums as you type, and **Ctrl+F** jumps straight to it from anywhere.

Clicking a song selects just that one (click it again to let go of it). Ctrl-click or the tick box adds songs without losing the ones you already picked, and shift-click grabs a whole range. Double-click a song to play it. If something's already playing, it goes to the end of the queue instead of cutting in.

**[ ADD TO QUEUE ]** and **[ PLAY NOW ]** work on whatever you've ticked, or on the whole list if you haven't ticked anything. With one song selected, the bar at the bottom tells you how many times you've played it, when you last did, and how long you've listened to it in total.

In the **[ GRID ]** of albums you can pick several at once: shift-click or ctrl-click albums (again to let one go), or drag a box around them (hold shift or ctrl to add to the ones you have). A bar at the bottom shows how many songs that is and how long they last, with **[ PLAY ]**, **[ SHUFFLE ]**, **[ PLAY NEXT ]** and **[ ADD TO QUEUE ]**, and right-clicking one of them gives you the menu for all of them. **Ctrl+A** picks every album on the screen, and **Esc** or a click on an empty spot lets go of them. A plain click still opens an album.

Right-click a song or an album cover for everything else: play now, play next, add to the queue or a playlist, go to the album, statistics, and viewing or editing its tags.

### Looking at tags

Tick **SHOW TAGS** next to the search and a **TAGS** panel shows up on the side. Select a song and you'll see its cover, title, artist, album artist, album, track and disc number, year, genre, length and file name. Anything that should be there but isn't shows up as **MISSING** in red, so the songs that need fixing are easy to spot.

**VIEW TAGS** (in the right-click menu, or **[ ALL TAGS ]** in the panel) shows everything that's actually written in the file right now, plus how big the cover is and the file's format, quality and folder. Nothing gets looked up online for this.

### Editing tags yourself

**EDIT TAGS** puts the song's title, artist, album artist, album, track and disc numbers, year and genre into boxes you can change. It's in the tags panel, in VIEW TAGS, in a song's statistics and in the right-click menu. Change what you want and press **[ SAVE ]** (or Enter).

It writes straight into the song's file and only touches the boxes you changed. The cover, lyrics, comments and the file name all stay as they were, and your library updates right away. Clear a box to take that tag out. Boxes you've changed light up and say **EDITED**, and **Esc** or **[ CANCEL ]** gets you out without saving.

You can edit a whole album or a bunch of ticked songs in one go. Boxes that are the same in every song show that value. Boxes that differ say **KEEP**: leave them empty and each song keeps its own, or type something to give it to all of them. Titles and track numbers aren't there, since every song has its own.

If you'd rather have it done for you, **[ AUTO-TAG ]** under the cover sends the songs to the tagger. Editing works on `.mp3`, `.flac` and `.m4a` files, same as the tagger.

### Queue and playlists

**QUEUE** shows what's coming up. Drag a song (or its **≡**) up or down to move it: the songs around it slide out of the way to make room, and the list scrolls by itself near the top or bottom. **✕** takes a song out, and double-click jumps to it. **[ SAVE AS PLAYLIST ]** turns the queue into a playlist, and your playlists show up in the side menu. Playing a playlist replaces the queue and starts straight away. You can rename, delete and reorder them.

If you turn on **AUTO PLAYLISTS** in the options, three more show up that sort themselves out: **MOST PLAYED** (your top 50), **RECENTLY ADDED** (new songs from the last 30 days) and **NOT PLAYED LATELY** (songs you used to play but haven't in 6 weeks). They update on their own, and **[ SAVE AS PLAYLIST ]** keeps a copy of one as a normal playlist.

### Now playing

Now Playing is made of panels you arrange yourself: **ALBUM ART**, **OSCILLOSCOPE**, **APERTURE**, **CASSETTE**, **SONG INFO**, **LYRICS** and **UP NEXT**. Put them next to each other or on top of each other, as many as you like (each one once) and at any size, like the cover, the oscilloscope and the lyrics side by side. Everything grows with its panel, so a big screen gets a big cover.

Drag the line between two panels to give one more room and the other less, any time (double-click a line to share the room evenly). Click **[ LAYOUT ]** in the title bar to move them around: pick a panel up and drop it on any side of another one, or along an edge of the whole screen, and a box shows where it will go before you let go. Dropping it in the middle of another panel swaps the two. The panels that aren't on the screen wait in the title bar to be dragged in (or clicked: they go along the right edge), each panel's name is a menu for showing something else there, and **✕** takes one away. **[ READY-MADE ]** has the four classic displays (album art, oscilloscope, aperture and cassette, laid out like they always were: click one for UP NEXT under the song, or pick the lyrics from its little menu) and a couple of mixed layouts (**✕** throws one away, **BRING BACK THE READY-MADE ONES** puts them back). **SAVE THIS LAYOUT...** keeps the one on the screen under a name of your own, in the same menu, and **✕** deletes it again. Right-clicking a panel does all of that too, without going into LAYOUT.

- **ALBUM ART:** the cover. Click it and a record slides out and spins while the song plays. Grab the record and turn it to wind through the song. Click the cover again to put the record away.
- **OSCILLOSCOPE:** the sound wave, like an old lab monitor.
- **APERTURE:** the logo's 8 blades push out with the music like a speaker: all of them together on the kick, and each one with its own part of the sound, while the whole aperture slowly turns. It moves just as much on loud songs as on quiet ones.
- **CASSETTE:** a tape deck. The song's cover and name go on the cassette's label, and the reels turn and the tape winds across as the song plays. Skip a song, jump somewhere in it or click **REW** / **F.FWD**, and the reels spin and the tape winds over there with the **REW** or **F.FWD** lamp lit. Grab a reel and turn it to wind the tape yourself. On the sides there's a VU meter for each channel (with a red **PEAK** light for the loudest hits), a tape counter, and the transport lamps, which are buttons too: **PLAY**, **PAUSE**, and **REW** / **F.FWD** for 10 seconds back or forward. In a narrow panel only the cassette itself shows.

Pausing freezes the record, the reels and everything else right where they are. When the song changes, the old title backspaces away and the new one types itself in, like on a terminal.

In the **LYRICS** panel, if the lyrics have timings, the line being sung lights up and they scroll along with the song, and you can click a line to jump there. Lyrics saved in the song's file always come first. If there aren't any, they get downloaded from LRCLIB and kept, so they still show up next time you're offline. If you'd rather it never went online for lyrics, set **LYRICS** to **[ ONLY FROM THE FILE ]**. Downloaded lyrics have a **[ SAVE TO FILE ]** button too, which writes them into the song itself so your phone's music app shows them as well.

### Controls

The player bar at the bottom has shuffle, previous, play/pause, next and repeat (click repeat again for **repeat one**, it shows a little 1), plus the seek bar and volume. **Space** plays and pauses, **Ctrl + ← / →** skips, and your keyboard's media keys work too. **▼ HIDE** on the right puts the whole bar away when you want more room (the music keeps playing), and the **▲ PLAYER** tab in the corner brings it back.

If you turn on the **SLEEP TIMER** in the options, a little moon shows up next to EQ. Pick 15 minutes up to 2 hours, or the end of the song that's playing, and the music fades out and stops on its own.

**Esc** closes whatever popup or menu is open. If nothing is, it takes you back to the screen you were on before (or to Now Playing if there's nowhere to go back to).

### Equalizer

On page **1 // BANDS**, turn it **[ ON ]** and pick 3, 5, 10, 15 or 31 bands. Drag a slider up or down, and double-click it to reset it. Switching the number of bands keeps the shape of your curve.

Page **2 // EFFECTS** has dials for **bass boost**, **surround** (makes the stereo wider) and **channel balance**, plus **stereo / mono**, volume, and a **preamp** (off, headroom to make room for EQ boosts, or a boost). Grab a dial and turn it like a real knob, and double-click to reset it.

### Statistics

**STATISTICS** in the side menu shows how long you've listened in total, how many songs you've played, today, your longest listening session, a chart of minutes per day, and your top artists, albums and genres. Switch between **7 DAYS**, **30 DAYS** and **ALL TIME** at the top.

Right-click a song or album and pick **VIEW STATISTICS** for its own numbers: plays, time listened, first and last played, where it ranks, how often you skipped it, and plays per week.

**MONTHLY REPORTS** writes up a month of your listening like an Aperture test review: your hours (and how that compares to the month before), songs played, songs you played for the first time, your biggest day, your top songs and favourites, when in the day you listen, and a few dry remarks about all of it. When a new month starts, the app tells you last month's report is ready.

**WRAPPED** plays a month or a year of your listening back to you as a short animated show: how many minutes you listened, your number one song and your top five, the artist you couldn't leave alone, your top album and genre, when in the day you listen, your longest streak and biggest day, and what kind of test subject all that makes you. The slides move on by themselves. Click (or **→**) for the next one, click the left side (or **←**) to go back, hold the mouse down to pause, and **Esc** closes it. The last slide sums it all up and can play your top songs. Every month and year you've listened in gets its own card, and the app tells you when last month's Wrapped is ready (and in December, this year's).

Listening time is counted from version 2.0.0 on. Play counts from before that carried over.

### Options

Everything's under **⚙ OPTIONS** at the bottom of the side menu, sorted into six sections. If you can't find something, type it into the search box at the top ("clock", "tray", "colour"...).

- **MUSIC:** your **music folders** and **[ RESCAN LIBRARY ]**, **lyrics** (download the missing ones, or only use what's in the file), and the **auto playlists**.
  - **Spotify tab:** switch it on and **SPOTIFY** shows up in the side menu in place of the music player here: Now Playing, Library, Queue, Equalizer, Statistics, Playlists and the play bar are put away (and your own music stops) until you hide Spotify again. Log in with your Spotify account once and listen right inside the app. It gets the whole window (Spotify has its own player bar), and **[ ☰ MENU ]** at the top brings the side menu back. The first time, the app fetches Widevine (the copy protection Spotify's music uses) from Google, which takes a few seconds. **[ LOG OUT OF SPOTIFY ]** removes everything Spotify saved on your PC.
- **SOUND:**
  - **Crossfade** fades one song into the next, anywhere from 0 to 12 seconds. Some songs are made to run straight into each other though, so you can tick **NO FADE BETWEEN SONGS OF AN ALBUM THAT PLAY IN ORDER**, or use **[ + ADD EXCEPTION ]** for any two songs that should always go straight from one to the other (like Parabol → Parabola). Those play back to back with no fade and no gap. With crossfade off, every song goes straight into the next one with no gap at all.
  - **Same loudness** plays quiet and loud songs at about the same volume, so you're not reaching for the volume between songs from different places. Every song gets measured the first time it plays (the next one in the queue gets measured while the current one plays), and a song is never turned up so far that it would crackle.
  - **Sleep timer:** show or hide its button, explained above.
- **LOOK:** four screen colours: amber like the old lab terminals, blue like the other portal (it's the actual blue portal colour from the game), hot pink or purple, the logo at the top glowing white like neon (or in the screen colour like before), covers in their real colours or tinted to match the screen (hovering over a tinted cover shows its real colours), **[ ARRANGE NOW PLAYING ]** to go straight to arranging its panels, and the boot screen.
- **OPTIMIZATION:** explained below.
- **WINDOW:**
  - **When closing the window:** quit, keep playing in the **tray** by the clock, or switch to a **mini player** you can drag anywhere. It stays on top of other windows unless you unpin it.
  - **Window buttons** on the left or the right. The clock and logo swap sides with them.
  - **Hide the mouse:** the pointer disappears after 3, 5 or 10 seconds of not moving over the app (or never), and comes back as soon as you move it.
  - **New versions:** when the app opens it checks GitHub, and if there's a newer version a little note shows up above OPTIONS. Clicking it opens the download page in your browser. The app never downloads anything by itself, and you can switch the check off.
  - **What's new:** after every update a window shows what changed, once. **[ SHOW WHAT'S NEW ]** brings it back.
- **ACCESSIBILITY:** **24-hour or 12-hour time** (14:05 or 2:05 PM) for the clock, the boot screen, the monthly reports and Wrapped.

#### Optimization

Anything that moves makes your computer draw the whole screen again, and that's nearly all the work this app does (it shows up as GPU in Task Manager). **SCREEN EFFECTS** is either **FULL**, where everything moves, or **LIGHT**, which looks the same but cuts the movement, so the processor and the graphics card have far less to do.

You choose what LIGHT cuts. Under **WHAT STAYS ON** there's a list of everything that moves (the oscilloscope, the rolling glow, the display of dots, the record, cassette and aperture, the turning logo, blinking, sliding, typed titles, the start-up animation and Wrapped). Tick what you want to keep, everything without a tick stands still. The small bar next to each one shows how much work it is for your PC (up to three blocks), and the big bar above the list, **STRESS TAKEN OFF YOUR PC**, adds up the blocks of everything you've cut. **[ CUT EVERYTHING ]** and **[ KEEP EVERYTHING ]** do it in one go.

While the app is in the tray or minimised it doesn't draw anything, in any mode.

---

## The tagger

You'll find it in the side menu under **TOOLS**. If some songs in your library are missing their tags, **NEEDS TAGGING** shows up in red above it, and **[ SEND TO TAGGER ]** loads them straight in.

Here's what it fixes:

- **Tags:** the right title, artist, album, track number, year and genre.
- **Album cover:** adds the proper cover art.
- **File name:** renames the file to just the song title, so `01. Artist - Song (Official Video) [320kbps].mp3` becomes `Song.mp3`.
- **Artist:** only tags the **main artist**, so songs with features don't end up scattered all over your music app. "Calvin Harris, Dua Lipa" gets tagged as just Calvin Harris.

And what it leaves alone: lyrics, composer and anything else it doesn't fix stay in the file (old comments and website links that download sites stamp in do get removed). If a match has no year or genre (MusicBrainz has no genres), the song keeps the one it already had, and if a cover fails to download, the old cover stays.

How to use it:

1. **Add some songs.** Drop `.mp3`, `.flac` or `.m4a` files anywhere on the window, or click **CLICK TO BROWSE** to open the built-in **File Access Terminal**:
   - Click folders to open them. **[ UP ]** goes back a level, and you can type a path into the bar too.
   - Tick the songs you want. Shift-click selects a range, and **[ SELECT ALL ]** grabs the whole folder.
   - **[ ADD WHOLE FOLDER ]** loads every song in the folder. Tick **INCLUDE SUBFOLDERS** to dig into the folders inside it as well.
   - Drag the line between the side list and the files to make the side list wider or narrower.
   - Then hit **[ LOAD ]**. It remembers the last folder you were in.
2. **Click [ SCAN ].** It looks up each song at about 20 songs a minute (the music databases limit how fast it can ask). The album already in a song's tags, and a track number at the start of its file name, help it pick the right version of an album.
3. **Check the results.** Every song shows what it matched and how sure it is (`|||||||||. 94%`).
   - **[ EDIT ]** on a song lets you pick a different match, change any field, or search again with your own text, like `Artist - Song`.
   - Untick a song to leave it out.
   - **VERIFY** means it wasn't completely sure, so give that one a look.
4. **Click [ APPLY ], then [ SAVE ]** and pick one:
   - **Overwrite originals** puts the tagged songs back where they came from, renamed to the clean title. A copy of every original is kept first, so **[ UNDO LAST SAVE ]** can put them all back. It only keeps the last overwrite: the next one replaces it. Only songs you picked in the file browser can be overwritten, not ones you dragged in. Your playlists and queue follow the renamed files (and follow them back on undo).
   - **New folder:** pick a spot in the same file browser and click **[ SAVE HERE ]**. It makes a folder for each album right there, named after the album. If that album already has a folder, the songs go into it and nothing gets replaced. Your originals stay untouched.

Two options at the bottom of the song list:

- **FEAT. IN TITLE** keeps "(feat. Someone)" in the song title.
- **TRACK # IN FILENAME** names files `05 - Song.mp3` instead of `Song.mp3`.

---

## Good to know

- **Formats:** the player plays `.mp3`, `.flac`, `.m4a`/`.aac`, `.ogg`, `.opus` and `.wav`. The tagger fixes `.mp3`, `.flac` and `.m4a`, and anything else shows up as UNSUPPORTED there. `.wma` and Apple Lossless `.m4a` files can't be played (their tags can still be fixed).
- **Singles:** if a song only came out as a single, the tagger sets its album to the single (like _One Kiss - Single_), so it never ends up under "Unknown Album". If a song is on both an album and a single, it goes with the album.
- **No match:** if the tagger can't find a song, it leaves it alone when saving instead of saving it half-tagged (and won't overwrite it either). Try **[ EDIT ]** and search with the artist and title.
- **The numbers in the small box next to the logo** are your average match confidence in the tagger, songs tagged all-time, and minutes in this session.
- **Change your username** by clicking `User:` at the bottom of the side menu.

---

## Security concerns

Short version: nobody on the internet can get into your PC through Aperture Tunes, and nothing it reads from your songs or downloads can run on your PC. Here's what keeps it that way, and what's good to know.

**What it does to keep you safe**

- **The built-in server only answers the app.** The player and the tagger talk to a small server inside the app that only listens on your own PC. Every time the app starts it makes up a new secret key, and the server ignores anything that doesn't have it. So other programs, other Windows accounts on the same PC and websites can't use it to look through your folders or touch your files.
- **Song tags, file names and lyrics only ever show up as text.** A song with weird stuff hidden in its tags can't run anything. The worst a broken file can do is not load.
- **[ OPEN FOLDER ] only opens folders**, so it can never be used to start a program. Links only open web pages, in your normal browser.
- **The app can't be used as a disguise.** It won't start as a plain Node.js program or with debugging switches, which is a trick some malware uses to hide inside apps you already trust.

**Good to know**

- **What goes online:** when the tagger looks up a song, its title and artist go to iTunes or MusicBrainz, and covers come from the Cover Art Archive. With lyric downloads on, the title, artist, album and length of the songs you play go to LRCLIB. With **New versions** on, it asks GitHub once each time it opens. With the **Spotify tab** on, Spotify's page comes from Spotify, and the first time Widevine comes from Google. Your username, library, playlists and listening stats never leave your PC.
- **Spotify is kept apart from the app.** Its page gets its own storage and can't see your files, your library or the app itself. Only Spotify and its login pages open inside it, every other link opens in your normal browser, and it can't use your microphone, camera or location.
- **Only download it from the [Releases](https://github.com/M33RK4/aperture-tunes/releases) page.** The app isn't signed (see the ⚠ Security warning above), so your computer can't tell a real copy from one somebody changed.
- **Keep it updated.** The app comes with its own copy of Chrome's engine (it's what plays your music and draws the screens), and newer versions of the app bring a newer one with its security fixes.

---

## Credits

- **Portal, Portal 2, Aperture Science and the Aperture logo** belong to **Valve Corporation**. I'm just a fan. The logo and the terminal look are used here out of love for the game, in a free personal project.
- **Song info** comes from the **iTunes Search API**, with **MusicBrainz** and the **Cover Art Archive** as backup.
- **Lyrics** come from the song's own file, or from [LRCLIB](https://lrclib.net).
- **Font:** [Archivo](https://fonts.google.com/specimen/Archivo) by Omnibus-Type, used under the SIL Open Font License.
- Built with Electron and Node.js.

The cake is a lie, but the tags are accurate. :D

---

<details>
<summary>For the nerdy: building it yourself</summary>

You need Node.js 18+. In this folder:

```
npm install
npm start           # run the app
npm run dist        # build the .exe files into dist/
npm run dist:linux  # the .deb and .tar.gz
npm run dist:mac    # the two Mac zips
```

Tagged copies are written to `%TEMP%\aperture-tunes` while the app runs. Your username, settings, playlists and queue are kept in `%APPDATA%\Aperture Tunes\profile.json` (on Linux `~/.config/Aperture Tunes`, on a Mac `~/Library/Application Support/Aperture Tunes`), your listening history in `stats.json`, and the library index, cover cache, downloaded lyrics and song loudness measurements next to them.

</details>
