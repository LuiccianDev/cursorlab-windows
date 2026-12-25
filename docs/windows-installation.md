# Windows 10 / 11 Installation Guide

Every CursorLab `.ZIP` archive includes two native installation methods and a one-click restore script. You do not need to install any background app or run third-party cursor managers.

## Files Included in Your `.ZIP`

- `01-Normal-Select.cur` through `12-Link-Select.cur` (or `.ani` for animated states)
- `Install.bat` & `Install.ps1` — Recommended one-click installer (no admin required)
- `Uninstall.bat` & `Uninstall.ps1` — One-click restore to default Windows cursors
- `Install.inf` — Classic manual Windows scheme installer
- `README.txt` — Plain-text quick instructions
- `cursorlab-backup.json` — Editable project backup for re-importing into CursorLab

---

## Method A: One-Click Install (Recommended)

No Administrator privileges are required because files install inside your user profile directory.

1. **Extract the `.ZIP` archive.**
   Right-click the downloaded `.ZIP` in File Explorer and select **Extract All...**. Always run scripts from the extracted folder, not inside the ZIP preview window.
2. **Double-click `Install.bat`.**
   - If Windows SmartScreen displays *"Windows protected your PC"*, click **More info** → **Run anyway**.
   - `Install.bat` launches `Install.ps1` with `-NoProfile -ExecutionPolicy Bypass`.
3. **What the installer does automatically:**
   - Verifies all 12 required cursor files exist in the folder.
   - Copies them to `%LOCALAPPDATA%\CursorLab\Cursors\<PackName>`.
   - Writes each cursor path to `HKCU\Control Panel\Cursors` and registers the 17-slot scheme under `HKCU\Control Panel\Cursors\Schemes\<PackName>`.
   - Calls Win32 `SystemParametersInfo(SPI_SETCURSORS = 0x0057, 0, IntPtr.Zero, 0x03)` to apply the pack live immediately.

---

## Method B: Manual Install (`Install.inf`)

Use this option if you prefer the classic Windows Control Panel installation flow.

1. **Extract all files** from the `.ZIP` into a regular folder.
2. **Right-click `Install.inf` → Install.**
   - On **Windows 11**, click **Show more options** first (or press `Shift + F10`), then click **Install**.
3. **Apply the scheme in Mouse Properties:**
   - Press `Win + R`, type `main.cpl`, and press `Enter`.
   - Open the **Pointers** tab.
   - Select your pack name under **Scheme**, verify the preview icons, and click **Apply** → **OK**.

---

## Uninstalling & Restoring Default Windows Cursors

### One-click restore
Double-click `Uninstall.bat` inside the same extracted pack folder. It:
1. Restores the built-in Windows Aero cursor entries under `HKCU\Control Panel\Cursors`.
2. Removes your pack name from `HKCU\Control Panel\Cursors\Schemes`.
3. Calls `SystemParametersInfo(SPI_SETCURSORS)` so default cursors return immediately.
4. Deletes `%LOCALAPPDATA%\CursorLab\Cursors\<PackName>`.

### Manual restore
Press `Win + R` → `main.cpl` → **Pointers** tab → set **Scheme** to **Windows Default (system scheme)** → click **Apply**.

---

## Troubleshooting FAQ

### Windows SmartScreen warns "Windows protected your PC"
The generated `Install.bat` file is created locally in your browser without a paid code-signing certificate. Click **More info** → **Run anyway**. You can review every line of `Install.bat` and `Install.ps1` in the **Export & Install** preview tabs before running them.

### "ERROR: Install.ps1 was not found in this folder"
This happens if you double-click `Install.bat` directly inside the compressed `.ZIP` folder preview. Extract the entire archive to a normal folder first, then run `Install.bat` there.

### I cannot find "Install" when right-clicking `Install.inf` on Windows 11
Windows 11 moves legacy shell verbs into the secondary menu. Right-click `Install.inf` → **Show more options** (or select it and press `Shift + F10`) → **Install**.

### Cursors look too small or soft on 1080p / 4K monitors
- Re-export your pack at **`64 px`**, **`96 px`**, or **`128 px`**.
- Open Windows pointer size settings by pressing `Win + R` and running `ms-settings:easeofaccess-mousepointer` (or navigate to **Settings → Accessibility → Mouse pointer and touch**).

### Animated `.ani` speed feels too fast or too slow
Open **CursorLab Config → Sprites & Hotspot**, select the animated state, adjust the **Playback speed** slider (`2–24 FPS`), re-export the `.ZIP`, and re-run `Install.bat`.

### Horizontal/vertical or diagonal resize arrows share one icon
Windows defines 17 cursor slots while CursorLab provides 12 core states. During export and installation:
- `10-Horizontal-Resize` maps to both `SizeWE` and `SizeNS`.
- `11-Diagonal-Resize` maps to both `SizeNWSE` and `SizeNESW`.
- `01-Normal-Select` fills `UpArrow`, `Pin`, and `Person` as consistent fallbacks.

### Custom cursors reverted after switching Windows themes
Windows desktop themes can reset the active pointer scheme. Re-open `main.cpl` → **Pointers** and pick your pack name again, or re-run `Install.bat`.
