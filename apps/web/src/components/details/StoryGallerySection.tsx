import { useTranslation } from "react-i18next";
import story1Url from "../../assets/details/story-1.webp";
import story2Url from "../../assets/details/story-2.webp";
import story3Url from "../../assets/details/story-3.webp";
import story4Url from "../../assets/details/story-4.webp";

const StoryGallerySection = () => {
  const { t } = useTranslation();

  const storyPhotos = [
    {
      src: story1Url,
      alt: "Adrian and Josephine standing hand in hand beneath a waterfall",
      line1: t("details.story.caption1Line1"),
      line2: t("details.story.caption1Line2")
    },
    {
      src: story2Url,
      alt: "Adrian and Josephine smiling forehead to forehead",
      line1: t("details.story.caption2Line1"),
      line2: t("details.story.caption2Line2")
    },
    {
      src: story3Url,
      alt: "Adrian and Josephine's hands intertwined with a red thread",
      line1: t("details.story.caption3Line1"),
      line2: t("details.story.caption3Line2")
    },
    {
      src: story4Url,
      alt: "Adrian and Josephine embracing in a sunlit rice terrace",
      line1: t("details.story.caption4Line1"),
      line2: t("details.story.caption4Line2")
    }
  ];

  return (
    <section
      id="gallery"
      tabIndex={-1}
      aria-label="Engagement photo gallery"
      className="scroll-mt-14 focus:outline-none"
    >
      <div className="flex flex-col">
        {storyPhotos.map((photo) => (
          <figure
            key={photo.line1}
            className="relative aspect-1080/1000 w-full overflow-hidden bg-night"
          >
            <img
              src={photo.src}
              alt={photo.alt}
              loading="lazy"
              className="size-full object-cover"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-linear-to-b from-black/55 to-transparent"
            />
            <figcaption className="absolute inset-x-4 top-8 text-center text-xs leading-relaxed font-bold tracking-[0.28em] text-surface uppercase drop-shadow-xs">
              <span className="block">{photo.line1}</span>
              <span className="block">{photo.line2}</span>
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
};

export default StoryGallerySection;
