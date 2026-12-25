"use client";

import { useEffect, useState } from "react";
import { getImageProps } from "next/image";
import Link from "next/link";
import { useReducedMotion } from "motion/react";
import Autoplay from "embla-carousel-autoplay";
import {
    Carousel,
    CarouselContent,
    CarouselItem,
    CarouselNext,
    CarouselPrevious,
} from "@/components/ui/carousel";

interface HeroSlide {
    href?: string;
    imageDesktop: string;
    imageTablet: string;
    imageMobile: string;
}

interface HeroData {
    title?: string;
    subtitle?: string;
    image?: string;
    imageDesktop?: string;
    imageMobile?: string;
    imageTablet?: string;
    slides?: HeroSlide[];
}

// Left as the raw masters deliberately. Pre-sizing these through ImageKit
// (?tr=w-1200,f-webp) shrank the source from 385KB to 119KB but measured WORSE
// end to end — LCP 3.3s -> 3.8s, perf 91 -> 86 — because the transform adds a
// generation round-trip to Next's server-side fetch and the webp->avif double
// encode gives back the savings. Don't re-apply without re-measuring.
// TODO: replace these with real campaign banner URLs as needed.
const HERO_SLIDES = [
    {
        href: "/products?category=Gaming+Laptops",
        imageDesktop: "https://ik.imagekit.io/ayiw6a4pw/lapshark/gallery/v2-desktop.png?updatedAt=1785603666143",
        imageTablet: "https://ik.imagekit.io/ayiw6a4pw/lapshark/gallery/v2-mob.png?updatedAt=1785603666357",
        imageMobile: "https://ik.imagekit.io/ayiw6a4pw/lapshark/gallery/v2-mob.png?updatedAt=1785603666357",
    },
    {
        href: "/products",
        imageDesktop: "https://ik.imagekit.io/ayiw6a4pw/lapshark/gallery/v1-desktop.png?updatedAt=1785603666164",
        imageTablet: "https://ik.imagekit.io/ayiw6a4pw/lapshark/gallery/v1-mob.png?updatedAt=1785603666359",
        imageMobile: "https://ik.imagekit.io/ayiw6a4pw/lapshark/gallery/v1-mob.png?updatedAt=1785603666359",
    },
];

// Each device downloads only its own banner. This used to be three <Image>s
// per slide toggled with CSS, and `priority` preloaded all three on every
// device: phones also fetched the tablet and desktop banners before paint.
// The media queries match the md/lg breakpoints used for the aspect ratio.
const MOBILE = "(max-width: 767px)";
const TABLET = "(min-width: 768px) and (max-width: 1023px)";
const DESKTOP = "(min-width: 1024px)";
// 3x phone screens get a 2x image (828px instead of 1200px): no visible
// difference at that density, about 40% fewer bytes.
const MOBILE_SIZES = "(min-resolution: 2.5dppx) 67vw, 100vw";

const imageProps = (src: string, sizes: string) => getImageProps({ src, alt: "", fill: true, sizes }).props;

function HeroPicture({ slide, index, eager }: { slide: HeroSlide; index: number; eager: boolean }) {
    const first = index === 0;
    const sources = [
        { media: MOBILE, ...imageProps(slide.imageMobile, MOBILE_SIZES) },
        { media: TABLET, ...imageProps(slide.imageTablet, "100vw") },
    ];
    const desktop = imageProps(slide.imageDesktop, "100vw");
    return (
        <>
            {/* React moves these into <head>; `media` keeps it to one per device. */}
            {first && [...sources, { media: DESKTOP, ...desktop }].map(({ media, srcSet, sizes }) => (
                <link key={media} rel="preload" as="image" media={media} imageSrcSet={srcSet} imageSizes={sizes} fetchPriority="high" />
            ))}
            <picture>
                {sources.map(({ media, srcSet, sizes }) => (
                    <source key={media} media={media} srcSet={srcSet} sizes={sizes} />
                ))}
                <img
                    {...desktop}
                    alt={`Lapshark laptop sale banner ${index + 1}`}
                    loading={eager ? "eager" : "lazy"}
                    fetchPriority={first ? "high" : "low"}
                    className="object-cover"
                />
            </picture>
        </>
    );
}

export default function HeroSection({ hero }: { hero?: HeroData }) {
    const shouldReduceMotion = useReducedMotion();

    // Later slides wait until the page has finished loading, then download in
    // the background so they're ready before the carousel turns to them.
    const [pageLoaded, setPageLoaded] = useState(false);
    useEffect(() => {
        const done = () => setPageLoaded(true);
        if (document.readyState === "complete") return done();
        window.addEventListener("load", done, { once: true });
        return () => window.removeEventListener("load", done);
    }, []);

    // Site Editor > Hero Section lets admins set banners from the dashboard;
    // use those when configured, and only fall back to the hardcoded campaign
    // slides above when the admin hasn't picked anything yet.
    const configuredDesktop = hero?.imageDesktop || hero?.image;
    const configuredTablet = hero?.imageTablet || hero?.imageMobile || hero?.image;
    const configuredMobile = hero?.imageMobile || hero?.imageTablet || hero?.image;
    const legacySlide = configuredDesktop
        ? [{
            href: "/products",
            imageDesktop: configuredDesktop,
            imageTablet: configuredTablet || configuredDesktop,
            imageMobile: configuredMobile || configuredDesktop,
        }]
        : [];
    // Backfill any device image an admin left blank on a given slide, so a
    // slide never renders an Image with an empty src.
    const configuredSlides = hero?.slides?.length
        ? hero.slides.map((slide) => ({
            href: slide.href,
            imageDesktop: slide.imageDesktop || slide.imageTablet || slide.imageMobile,
            imageTablet: slide.imageTablet || slide.imageMobile || slide.imageDesktop,
            imageMobile: slide.imageMobile || slide.imageTablet || slide.imageDesktop,
        }))
        : [];
    const slides = configuredSlides.length ? configuredSlides : legacySlide.length ? legacySlide : HERO_SLIDES;

    return (
        <section className="relative w-full">
            {/* Visually hidden but crawlable â€” keeps a real H1 on the page for SEO */}
            <h1 className="sr-only">
                {hero?.title || "Premium Refurbished Laptops â€” Lapshark"}
            </h1>
            {hero?.subtitle && <p className="sr-only">{hero.subtitle}</p>}

            <Carousel
                opts={{ loop: true }}
                plugins={shouldReduceMotion ? [] : [Autoplay({ delay: 4500, stopOnInteraction: false, stopOnMouseEnter: false })]}
                className="group w-full"
            >
                <CarouselContent className="ml-0">
                    {slides.map((slide, i) => (
                        <CarouselItem key={i} className="pl-0">
                            <Link href={slide.href || "/products"} className="block w-full cursor-pointer">
                                <div className="relative aspect-square w-full lg:aspect-3/1">
                                    <HeroPicture slide={slide} index={i} eager={i === 0 || pageLoaded} />
                                </div>
                            </Link>
                        </CarouselItem>
                    ))}
                </CarouselContent>
                {slides.length > 1 && (
                    <>
                        <CarouselPrevious className="left-4 opacity-0 group-hover:opacity-100 transition-opacity" />
                        <CarouselNext className="right-4 opacity-0 group-hover:opacity-100 transition-opacity" />
                    </>
                )}
            </Carousel>
        </section>
    );
}
