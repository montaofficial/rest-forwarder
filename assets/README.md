# Assets

This folder contains application icons and images.

## Required Files for Building

Before building for distribution, you need to create the following icon files:

### Windows
- `icon.ico` - Windows application icon (256x256)
- `tray-icon.ico` - System tray icon (16x16, 32x32)

### macOS
- `icon.icns` - macOS application icon
- `tray-icon.png` - System tray icon (22x22 for retina: 44x44)

### Linux
- `icon.png` - Application icon (512x512)
- Create `icons/` folder with multiple sizes:
  - `icons/16x16.png`
  - `icons/32x32.png`
  - `icons/48x48.png`
  - `icons/64x64.png`
  - `icons/128x128.png`
  - `icons/256x256.png`
  - `icons/512x512.png`

## Creating Icons from SVG

You can use the provided `icon.svg` to generate all required formats:

### Using ImageMagick (recommended)

```bash
# Install ImageMagick
# Windows: choco install imagemagick
# macOS: brew install imagemagick
# Linux: apt install imagemagick

# Generate PNG from SVG
convert -background none icon.svg -resize 512x512 icon.png
convert -background none icon.svg -resize 256x256 icon-256.png

# Generate ICO for Windows (multiple sizes)
convert icon.png -define icon:auto-resize=256,128,64,48,32,16 icon.ico

# Generate tray icons
convert -background none icon.svg -resize 32x32 tray-icon.png
convert tray-icon.png -define icon:auto-resize=32,16 tray-icon.ico
```

### Using Online Tools

1. Visit [CloudConvert](https://cloudconvert.com/svg-to-ico) or similar
2. Upload `icon.svg`
3. Convert to ICO (for Windows) or ICNS (for macOS)

### For macOS ICNS

Use the `iconutil` command on macOS:

```bash
mkdir icon.iconset
sips -z 16 16     icon.png --out icon.iconset/icon_16x16.png
sips -z 32 32     icon.png --out icon.iconset/icon_16x16@2x.png
sips -z 32 32     icon.png --out icon.iconset/icon_32x32.png
sips -z 64 64     icon.png --out icon.iconset/icon_32x32@2x.png
sips -z 128 128   icon.png --out icon.iconset/icon_128x128.png
sips -z 256 256   icon.png --out icon.iconset/icon_128x128@2x.png
sips -z 256 256   icon.png --out icon.iconset/icon_256x256.png
sips -z 512 512   icon.png --out icon.iconset/icon_256x256@2x.png
sips -z 512 512   icon.png --out icon.iconset/icon_512x512.png
sips -z 1024 1024 icon.png --out icon.iconset/icon_512x512@2x.png
iconutil -c icns icon.iconset
```

## Temporary Development Icons

For development, the application will generate a simple colored icon if the icon files are missing. However, for production builds, proper icon files are required.
