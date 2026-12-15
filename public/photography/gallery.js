// ========================================
// Element References
// ========================================

const gallery = document.querySelector(".gallery");

const lightbox = document.getElementById("lightbox");

let lightboxImage = document.getElementById(
    "lightbox-image"
);

const closeLightbox = document.getElementById(
    "close-lightbox"
);


// ========================================
// Gallery Configuration
// ========================================

// Each inner array represents one photograph row.
// Photographs are arranged from warm to cool.

const rows = [

    // Desert landscapes
    ["DSC0657", "DSC0723"],

    // Golden hour
    ["DSC0553", "DSC01932"],

    // Urban environments
    ["DSC0015", "DSC1425"],

    // Street photography
    ["DSC1470", "DSC1481", "DSC1513"],

    // Tropical valleys
    ["DSC05122", "DSC05155"],

    // Mountain landscapes
    ["DSC05230", "DSC05368"],

    // Mountain panorama
    ["DSC00387"],

    // Astrophotography
    ["print"]

];


// ========================================
// Photograph Descriptions
// ========================================

const descriptions = {

    DSC0657:
        "Figures on a sunlit sand dune ridge",

    DSC0723:
        "Orange sand dunes below distant mountains",

    DSC0553:
        "Golden sunlight over open grassland",

    DSC01932:
        "A sailboat silhouetted against the setting sun",

    DSC0015:
        "Neon signs above a busy city street",

    DSC1425:
        "A passing train at a station platform",

    DSC1470:
        "Long shadows across a cobbled street",

    DSC1481:
        "A sunlit building framed by a narrow alley",

    DSC1513:
        "Pedestrians crossing a tree-lined street",

    DSC05122:
        "A green valley viewed through a helicopter window",

    DSC05155:
        "A waterfall in a forested valley",

    DSC05230:
        "Green mountain ridges",

    DSC05368:
        "Mist rolling over a dense forest",

    DSC00387:
        "Blue mountain ranges beneath a pink sky",

    print:
        "The Milky Way above a mountain peak"

};


// ========================================
// Gallery State
// ========================================

const remaining = new Map(
    slides.map(photo => [photo.id, photo])
);

const photoElements = new Map();

const orderedPhotos = [];

let currentPhoto = 0;

let lightboxRequest = 0;


// ========================================
// Responsive Image Loading
// ========================================

function loadPhoto(image, photo) {

    // Determine the image's actual display width

    const displayWidth = Math.ceil(
        image.clientWidth
    );

    image.sizes = `${displayWidth}px`;


    // Construct responsive image candidates

    const candidates = new Map();

    for (const size of photo.sizes) {

        candidates.set(
            size.w,
            `${size.src} ${size.w}w`
        );

    }

    image.srcset = Array.from(
        candidates.values()
    ).join(", ");


    // Default image URL

    image.src = photo.sizes[0].src;

}


// ========================================
// Lazy Loading Observer
// ========================================

const imageObserver = new IntersectionObserver(

    entries => {

        for (const entry of entries) {

            if (!entry.isIntersecting) {
                continue;
            }

            const image = entry.target;

            const photo = photoElements.get(image);

            if (!photo) {
                continue;
            }

            loadPhoto(image, photo);

            imageObserver.unobserve(image);

        }

    },

    {
        rootMargin: "180px 0px",
        threshold: 0
    }

);


// ========================================
// Scroll Animation Observer
// ========================================

const rowObserver = new IntersectionObserver(

    entries => {

        for (const entry of entries) {

            const row = entry.target;


            // Determine which direction the photograph
            // should enter from when it returns.

            if (!entry.isIntersecting) {

                const aboveViewport =
                    entry.boundingClientRect.top < 0;

                row.style.setProperty(
                    "--rise",
                    aboveViewport ? "-22px" : "22px"
                );

            }


            // Reveal or reset the row

            row.classList.toggle(
                "visible",
                entry.isIntersecting
            );

        }

    },

    {
        threshold: 0
    }

);


// ========================================
// Update Responsive Image Sizes
// ========================================

const resizeObserver = new ResizeObserver(

    entries => {

        for (const entry of entries) {

            const button = entry.target;

            const image = button.querySelector("img");

            if (!image || !image.srcset) {
                continue;
            }

            const width = Math.ceil(
                entry.contentRect.width
            );

            if (width > 0) {
                image.sizes = `${width}px`;
            }

        }

    }

);


// ========================================
// Create Photograph
// ========================================

function createPhoto(photo) {

    const button = document.createElement("button");

    button.type = "button";


    // Calculate original aspect ratio

    const ratio = photo.full.w / photo.full.h;

    button.style.setProperty(
        "--ratio",
        ratio
    );


    // Identify portrait photographs

    if (ratio < 0.9) {
        button.classList.add("portrait");
    }


    // Create image element

    const image = new Image();

    image.alt = descriptions[photo.id] || photo.id;

    image.decoding = "async";

    image.width = photo.full.w;

    image.height = photo.full.h;


    // Accessibility

    button.setAttribute(
        "aria-label",
        `Enlarge photograph: ${image.alt}`
    );


    // Reveal image when loaded

    image.onload = () => {

        image.classList.add("ready");

    };


    // Handle unavailable images

    image.onerror = () => {

        button.textContent = "Image unavailable";

        button.disabled = true;

    };


    // Record display order

    const index = orderedPhotos.length;

    orderedPhotos.push({
        photo: photo,
        image: image
    });


    // Open photograph on click

    button.addEventListener("click", () => {

        openPhoto(index);

    });


    // Register observers

    photoElements.set(image, photo);

    button.append(image);

    imageObserver.observe(image);

    resizeObserver.observe(button);

    return button;

}


// ========================================
// Create Photograph Row
// ========================================

function addRow(ids) {

    const row = document.createElement("div");

    row.className = "photo-row";


    for (const id of ids) {

        const photo = remaining.get(id);


        // Skip photographs that are unavailable

        if (!photo) {
            continue;
        }


        remaining.delete(id);

        const element = createPhoto(photo);

        row.append(element);

    }


    // Avoid inserting empty rows

    if (row.childElementCount === 0) {
        return;
    }


    gallery.append(row);

    rowObserver.observe(row);

}


// ========================================
// Animation Preferences
// ========================================

const reducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
);


// ========================================
// Open Photograph Lightbox
// ========================================

async function openPhoto(index) {

    const count = orderedPhotos.length;


    // Prevent invalid navigation

    if (
        count === 0 ||
        lightbox.classList.contains("closing")
    ) {
        return;
    }


    // Track the most recent photograph request

    const request = ++lightboxRequest;


    // Determine navigation direction

    const direction = Math.sign(
        index - currentPhoto
    );


    // Wrap around at either end of the gallery

    currentPhoto = (
        index + count
    ) % count;


    const entry = orderedPhotos[currentPhoto];

    const photo = entry.photo;

    const image = entry.image;


    const preview =
        image.currentSrc ||
        photo.sizes[0].src;


    const opening = !lightbox.open;


    // ====================================
    // Initial Lightbox Opening
    // ====================================

    if (opening) {

        lightboxImage.alt = image.alt;

        lightboxImage.src = preview;

        lightbox.showModal();

    }


    // ====================================
    // Prepare Next Photograph
    // ====================================

    const nextImage = new Image();

    nextImage.alt = image.alt;

    nextImage.decoding = "async";

    nextImage.src = photo.full.src;


    // Decode the photograph before displaying it

    try {

        await nextImage.decode();

    } catch {

        // Ignore outdated loading requests

        if (request !== lightboxRequest) {
            return;
        }


        // Fall back to an available preview

        nextImage.src = preview;

        try {

            await nextImage.decode();

        } catch {

            console.warn(
                "Unable to load photograph:",
                photo.id
            );

            return;

        }

    }


    // ====================================
    // Validate Request
    // ====================================

    if (
        request !== lightboxRequest ||
        !lightbox.open
    ) {
        return;
    }


    // Remove any leftover outgoing image layers
    // from previous rapid navigation

    lightbox
        .querySelectorAll("img[aria-hidden]")
        .forEach(element => element.remove());


    // ====================================
    // Prepare Transition Layers
    // ====================================

    const previousImage = lightboxImage;

    previousImage.removeAttribute("id");

    previousImage.setAttribute(
        "aria-hidden",
        "true"
    );


    nextImage.id = "lightbox-image";

    lightbox.append(nextImage);

    lightboxImage = nextImage;


    // ====================================
    // Transition Between Photographs
    // ====================================

    if (
        !reducedMotion.matches &&
        !opening
    ) {

        const timing = {

            duration: 300,

            easing: "ease-in-out",

            fill: "forwards"

        };


        // Fade out previous photograph

        const fadeOut = previousImage.animate(

            [
                {
                    opacity: 1
                },
                {
                    opacity: 0
                }
            ],

            timing

        );


        // Fade in next photograph with subtle
        // directional movement

        const fadeIn = nextImage.animate(

            [
                {
                    opacity: 0,

                    transform:
                        `translateX(${direction * 15}px)`
                },

                {
                    opacity: 1,

                    transform: "translateX(0)"
                }
            ],

            timing

        );


        // Wait for both animations to complete

        await Promise.allSettled([

            fadeOut.finished,

            fadeIn.finished

        ]);


        // Release completed animation effects

        fadeOut.cancel();

        fadeIn.cancel();

    }


    // Remove the previous photograph

    previousImage.remove();

}


// ========================================
// Close Photograph Lightbox
// ========================================

async function closePhoto() {

    // Prevent duplicate close requests

    if (
        !lightbox.open ||
        lightbox.classList.contains("closing")
    ) {
        return;
    }


    // Invalidate pending photograph requests

    lightboxRequest++;


    // Start closing animations

    lightbox.classList.add("closing");


    // Wait for CSS animations to finish

    await Promise.allSettled(

        lightbox
            .getAnimations()
            .map(animation => animation.finished)

    );


    // Close the native HTML dialog

    lightbox.close();


    // Reset lightbox state

    lightbox.classList.remove("closing");

    lightboxImage.removeAttribute("src");

}


// ========================================
// Lightbox Event Listeners
// ========================================


// Close when clicking the photograph,
// close button, or surrounding backdrop.

lightbox.addEventListener(
    "click",
    closePhoto
);


// Intercept the default Escape behavior
// so the closing animation can finish.

lightbox.addEventListener("cancel", event => {

    event.preventDefault();

    closePhoto();

});


// ========================================
// Keyboard Navigation
// ========================================

document.addEventListener("keydown", event => {

    if (!lightbox.open) {
        return;
    }

    if (
        event.ctrlKey ||
        event.altKey ||
        event.metaKey
    ) {
        return;
    }


    if (event.key === "ArrowRight") {

        event.preventDefault();

        openPhoto(currentPhoto + 1);

    }


    if (event.key === "ArrowLeft") {

        event.preventDefault();

        openPhoto(currentPhoto - 1);

    }

});


// ========================================
// Initialize Gallery
// ========================================

function initializeGallery() {

    // Empty gallery

    if (slides.length === 0) {

        const empty = document.createElement("div");

        empty.className = "gallery-empty";

        empty.textContent = "No photos yet";

        gallery.append(empty);

        return;

    }


    // Generate manually arranged rows

    rows.forEach(addRow);


    // Automatically include any new photographs
    // that haven't been manually arranged

    const extras = Array.from(
        remaining.keys()
    );

    for (let i = 0; i < extras.length; i += 2) {

        addRow(
            extras.slice(i, i + 2)
        );

    }

}


initializeGallery();