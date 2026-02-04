/**
 * Icon Generation Script
 *
 * Generates all required icons for Windows, macOS, and Linux
 * from a source PNG image.
 *
 * Usage: node scripts/generate-icons.js
 *
 * @author Simone Montanari
 */

const sharp = require('sharp');
const fs = require('fs');
const path = require('path');

const SOURCE_IMAGE = path.join(__dirname, '..', 'assets', 'rest-forwarder.png');
const ASSETS_DIR = path.join(__dirname, '..', 'assets');
const BUILD_DIR = path.join(__dirname, '..', 'build');
const ICONS_DIR = path.join(BUILD_DIR, 'icons');

// Icon sizes needed for different platforms
const ICON_SIZES = [16, 24, 32, 48, 64, 128, 256, 512, 1024];
const TRAY_SIZES = [16, 24, 32]; // Tray icons are smaller

async function ensureDirectories() {
    const dirs = [ASSETS_DIR, BUILD_DIR, ICONS_DIR];
    for (const dir of dirs) {
        if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
        }
    }
}

async function generatePNGIcons() {
    console.log('📦 Generating PNG icons...');

    for (const size of ICON_SIZES) {
        // Assets folder icons
        const assetPath = path.join(ASSETS_DIR, `icon-${size}.png`);
        await sharp(SOURCE_IMAGE)
            .resize(size, size, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
            .png()
            .toFile(assetPath);
        console.log(`   ✓ assets/icon-${size}.png`);

        // Build/icons folder for Linux (electron-builder format)
        const buildPath = path.join(ICONS_DIR, `${size}x${size}.png`);
        await sharp(SOURCE_IMAGE)
            .resize(size, size, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
            .png()
            .toFile(buildPath);
        console.log(`   ✓ build/icons/${size}x${size}.png`);
    }

    // Main icon.png (512x512 for general use)
    await sharp(SOURCE_IMAGE)
        .resize(512, 512, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
        .png()
        .toFile(path.join(ASSETS_DIR, 'icon.png'));
    console.log('   ✓ assets/icon.png (512x512)');

    // Copy to build folder as well
    await sharp(SOURCE_IMAGE)
        .resize(512, 512, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
        .png()
        .toFile(path.join(BUILD_DIR, 'icon.png'));
    console.log('   ✓ build/icon.png (512x512)');
}

async function generateTrayIcons() {
    console.log('\n🔔 Generating tray icons...');

    // Standard tray icon (32x32)
    await sharp(SOURCE_IMAGE)
        .resize(32, 32, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
        .png()
        .toFile(path.join(ASSETS_DIR, 'tray-icon.png'));
    console.log('   ✓ assets/tray-icon.png (32x32)');

    // macOS retina tray icon (44x44 for @2x)
    await sharp(SOURCE_IMAGE)
        .resize(44, 44, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
        .png()
        .toFile(path.join(ASSETS_DIR, 'tray-icon@2x.png'));
    console.log('   ✓ assets/tray-icon@2x.png (44x44)');

    // Small tray icon for Windows (16x16)
    await sharp(SOURCE_IMAGE)
        .resize(16, 16, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
        .png()
        .toFile(path.join(ASSETS_DIR, 'tray-icon-16.png'));
    console.log('   ✓ assets/tray-icon-16.png (16x16)');
}

async function generateICO() {
    console.log('\n🪟 Generating Windows ICO files...');

    // For ICO files, we need to use png-to-ico or similar
    // Sharp doesn't directly support ICO, so we'll create the PNGs
    // and use a separate tool or the electron-builder will handle it

    // Create multiple sizes that electron-builder can use
    const icoSizes = [16, 24, 32, 48, 64, 128, 256];

    for (const size of icoSizes) {
        await sharp(SOURCE_IMAGE)
            .resize(size, size, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
            .png()
            .toFile(path.join(BUILD_DIR, `icon-${size}.png`));
    }

    console.log('   ✓ Created PNG files for ICO generation');
    console.log('   ℹ Note: electron-builder will convert to ICO automatically');
    console.log('   ℹ Or use: npx png-to-ico build/icon-256.png > build/icon.ico');
}

async function generateICNS() {
    console.log('\n🍎 Generating macOS ICNS preparation...');

    // For ICNS, we need specific sizes with @2x variants
    const icnsSizes = [
        { name: 'icon_16x16', size: 16 },
        { name: 'icon_16x16@2x', size: 32 },
        { name: 'icon_32x32', size: 32 },
        { name: 'icon_32x32@2x', size: 64 },
        { name: 'icon_128x128', size: 128 },
        { name: 'icon_128x128@2x', size: 256 },
        { name: 'icon_256x256', size: 256 },
        { name: 'icon_256x256@2x', size: 512 },
        { name: 'icon_512x512', size: 512 },
        { name: 'icon_512x512@2x', size: 1024 }
    ];

    const iconsetDir = path.join(BUILD_DIR, 'icon.iconset');
    if (!fs.existsSync(iconsetDir)) {
        fs.mkdirSync(iconsetDir, { recursive: true });
    }

    for (const { name, size } of icnsSizes) {
        await sharp(SOURCE_IMAGE)
            .resize(size, size, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
            .png()
            .toFile(path.join(iconsetDir, `${name}.png`));
        console.log(`   ✓ build/icon.iconset/${name}.png (${size}x${size})`);
    }

    console.log('\n   ℹ Note: To create ICNS on macOS, run:');
    console.log('   iconutil -c icns build/icon.iconset');
    console.log('   ℹ Or electron-builder will handle it automatically');
}

async function createICOFiles() {
    console.log('\n🔧 Creating ICO files...');

    try {
        const toIco = require('to-ico');

        // Main app icon with multiple sizes for best quality at different scales
        const sizes = [16, 32, 48, 256];
        const buffers = await Promise.all(sizes.map(size =>
            sharp(SOURCE_IMAGE)
                .resize(size, size, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
                .png()
                .toBuffer()
        ));

        const icoBuffer = await toIco(buffers);
        fs.writeFileSync(path.join(BUILD_DIR, 'icon.ico'), icoBuffer);
        fs.writeFileSync(path.join(ASSETS_DIR, 'icon.ico'), icoBuffer);
        console.log('   ✓ build/icon.ico created');
        console.log('   ✓ assets/icon.ico created');

        // Tray icon (smaller, single size)
        const trayBuffer = await sharp(SOURCE_IMAGE)
            .resize(32, 32, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
            .png()
            .toBuffer();
        const trayIcoBuffer = await toIco([trayBuffer]);
        fs.writeFileSync(path.join(ASSETS_DIR, 'tray-icon.ico'), trayIcoBuffer);
        console.log('   ✓ assets/tray-icon.ico created');

    } catch (e) {
        console.log('   ⚠ to-ico not available, skipping ICO generation');
        console.log('   ℹ Install with: npm install to-ico --save-dev');
        console.log('   ℹ Or electron-builder will handle ICO generation from PNG');
    }
}

async function main() {
    console.log('🎨 REST Forwarder Icon Generator\n');
    console.log(`📂 Source: ${SOURCE_IMAGE}\n`);

    if (!fs.existsSync(SOURCE_IMAGE)) {
        console.error('❌ Error: Source image not found!');
        console.error(`   Expected: ${SOURCE_IMAGE}`);
        process.exit(1);
    }

    try {
        await ensureDirectories();
        await generatePNGIcons();
        await generateTrayIcons();
        await generateICO();
        await generateICNS();
        await createICOFiles();

        console.log('\n✅ Icon generation complete!\n');
        console.log('📋 Summary:');
        console.log('   • PNG icons: assets/icon-*.png, build/icons/*.png');
        console.log('   • Tray icons: assets/tray-icon*.png');
        console.log('   • Windows: build/icon.ico (or PNGs for electron-builder)');
        console.log('   • macOS: build/icon.iconset/ (ready for iconutil)');
        console.log('   • Linux: build/icons/*.png');
    } catch (error) {
        console.error('❌ Error generating icons:', error.message);
        process.exit(1);
    }
}

main();
