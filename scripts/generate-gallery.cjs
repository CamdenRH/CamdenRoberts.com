const fs = require("node:fs");
const path = require("node:path");
const { createHash } = require("node:crypto");


// ========================================
// Directory Configuration
// ========================================

const sourceDirectory = path.resolve(
    __dirname,
    "../photography-originals"
);

const galleryDirectory = path.resolve(
    __dirname,
    "../public/photography"
);

const outputDirectory = path.join(
    galleryDirectory,
    "images"
);

const slidesFile = path.join(
    galleryDirectory,
    "slides.js"
);


// ========================================
// Image Processing Configuration
// ========================================

const imageSizes = [
    {
        width: 480,
        height: 1800,
        quality: 84
    },
    {
        width: 800,
        height: 1800,
        quality: 84
    },
    {
        width: 1280,
        height: 1800,
        quality: 84
    },
    {
        width: 2560,
        height: 2560,
        quality: 90
    }
];

const processingVersion = "v1";


// ========================================
// Generate Content Hash
// ========================================

function generateHash(buffer) {

    return createHash("sha256")
        .update(buffer)
        .update(processingVersion)
        .update(JSON.stringify(imageSizes))
        .digest("hex")
        .slice(0, 16);

}


// ========================================
// Process Individual Photograph
// ========================================

async function processPhoto(filename, sharp) {

    const sourcePath = path.join(
        sourceDirectory,
        filename
    );

    const original = fs.readFileSync(sourcePath);

    const hash = generateHash(original);

    const sizes = [];

    console.log(`Processing ${filename}`);


    for (const size of imageSizes) {

        const outputName =
            `${hash}-${size.width}.webp`;

        const outputPath = path.join(
            outputDirectory,
            outputName
        );


        // Skip images that have already been processed

        if (!fs.existsSync(outputPath)) {

            await sharp(original)

                // Apply EXIF orientation
                .rotate()

                // Preserve the original aspect ratio
                .resize({
                    width: size.width,
                    height: size.height,
                    fit: "inside",
                    withoutEnlargement: true,
                    kernel: sharp.kernel.lanczos3
                })

                // Convert to a web-compatible color space
                .toColourspace("srgb")

                // Encode optimized WebP
                .webp({
                    quality: size.quality,
                    effort: 5,
                    smartSubsample: true
                })

                .toFile(outputPath);

        }


        // Read actual output dimensions

        const metadata = await sharp(outputPath)
            .metadata();

        sizes.push({
            src: `images/${outputName}`,
            w: metadata.width,
            h: metadata.height
        });

    }


    // Reserve the largest image for lightbox viewing

    const full = sizes.pop();


    // Generate a stable photograph identifier

    const id = path.parse(filename)
        .name
        .replace(/^_/, "");


    return {
        id: id,
        sizes: sizes,
        full: full
    };

}


// ========================================
// Generate Gallery
// ========================================

async function generateGallery() {

    console.log("Generating photography gallery...");


    // Production deployments do not contain originals.
    // Preserve the previously generated gallery.

    if (!fs.existsSync(sourceDirectory)) {

        console.log(
            "Originals directory unavailable. " +
            "Using existing gallery."
        );

        if (!fs.existsSync(slidesFile)) {
            throw new Error(
                "No originals or generated slides.js found."
            );
        }

        return;

    }


    const sharp = require("sharp");


    // Create output directory if necessary

    fs.mkdirSync(outputDirectory, {
        recursive: true
    });


    // Find supported photographs

    const files = fs.readdirSync(
        sourceDirectory,
        { withFileTypes: true }
    )
        .filter(file =>
            file.isFile() &&
            !file.name.startsWith(".") &&
            /\.(jpg|jpeg|png|webp|avif)$/i.test(file.name)
        )
        .map(file => file.name)
        .sort((a, b) =>
            a.localeCompare(b, "en", {
                numeric: true
            })
        );


    const slides = [];
    const identifiers = new Set();


    // Process photographs sequentially to limit memory usage

    for (const file of files) {

        const photo = await processPhoto(
            file,
            sharp
        );


        if (identifiers.has(photo.id)) {

            throw new Error(
                `Duplicate photograph ID: ${photo.id}`
            );

        }


        identifiers.add(photo.id);

        slides.push(photo);

    }


    // Generate slides.js

    const contents =
        "const slides = " +
        JSON.stringify(slides, null, 4) +
        ";\n";

    fs.writeFileSync(
        slidesFile,
        contents,
        "utf8"
    );


    console.log(
        `Gallery generated successfully.`
    );

    console.log(
        `Photographs: ${slides.length}`
    );

    console.log(
        `Image variants: ${slides.length * imageSizes.length}`
    );

}


// ========================================
// Execute
// ========================================

generateGallery().catch(error => {

    console.error(
        "Gallery generation failed:",
        error
    );

    process.exitCode = 1;

});