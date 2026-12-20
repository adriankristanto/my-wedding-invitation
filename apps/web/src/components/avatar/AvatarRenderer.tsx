import {
  getPaletteColor,
  getSkinTone,
  isMask,
  type AvatarConfig
} from "./avatarConfig";
import { ACCESSORY_PATHS, BODY_PATHS, HAIR_GEOMETRIES } from "./avatarPaths";
import { FoxMask, QuokkaMask, SolaireMask } from "./AvatarMasks";

type AvatarRendererProps = {
  config: AvatarConfig;
  className?: string;
  label?: string;
};

const AvatarRenderer = ({ config, className, label }: AvatarRendererProps) => {
  const skin = getSkinTone(config.skinTone);
  const hairHex = getPaletteColor(config.hairColor).hex;
  const topHex = getPaletteColor(config.topColor).hex;
  const bottomHex = getPaletteColor(config.bottomColor).hex;
  const shoeHex = getPaletteColor(config.shoeColor).hex;
  const hairGeometry = HAIR_GEOMETRIES[config.hairStyle];

  const hasScarf = config.accessories.includes("scarf");
  const hasGlasses = config.accessories.includes("glasses");
  const hasFlower = config.accessories.includes("flower");
  const mask = config.accessories.find(isMask);
  const hasBeard = config.accessories.includes("beard");
  const hasMustache = config.accessories.includes("mustache");

  return (
    <svg
      viewBox="-8 -18 142 384"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      {/* Back hair layer (behind head & shoulders) */}
      {!mask &&
        hairGeometry.back?.map((layer, layerIndex) => (
          <g key={`back-${layerIndex}`} transform={layer.transform}>
            {layer.paths.map((d, pathIndex) => (
              <path key={pathIndex} d={d} fill={hairHex} />
            ))}
          </g>
        ))}

      {/* Body, arms, legs, outfit, and shoes */}
      <g transform="translate(0, 105.16)">
        <path d={BODY_PATHS.leftArm} fill={skin.hex} />
        <path d={BODY_PATHS.rightArm} fill={skin.hex} />
        <path d={BODY_PATHS.torsoAndLegs} fill={skin.hex} />
        <path d={BODY_PATHS.neckShadow} fill={skin.neckShadowHex} />

        {/* Bottom garment: Skirt or Trousers */}
        {config.bottomType === "skirt" ? (
          <path d={BODY_PATHS.skirt} fill={bottomHex} />
        ) : (
          <g transform="translate(26.22, 121.8) scale(1.5058)">
            <path d={BODY_PATHS.trousers} fill={bottomHex} />
          </g>
        )}

        {/* Top shirt */}
        <path d={BODY_PATHS.top} fill={topHex} />

        {/* Shoes */}
        <path d={BODY_PATHS.leftShoe} fill={shoeHex} />
        <path d={BODY_PATHS.rightShoe} fill={shoeHex} />
      </g>

      {/* The animal masks have eye openings. The helmet covers the entire head. */}
      {mask !== "helmet" && (
        <>
          <g transform="translate(13.62, 18.36)">
            <path d={BODY_PATHS.head} fill={skin.hex} />
            {/* Map the designer's 260 × 696 accessory onto the cropped head. */}
            {hasBeard && !mask && (
              <path
                transform="scale(0.4853 0.4834) translate(-28.0684 0)"
                d={ACCESSORY_PATHS.beard}
                fill={hairHex}
              />
            )}
          </g>

          {/* Facial features (eyes, eyebrows, nose, smile) */}
          <g>
            {/* Eyebrows */}
            <path
              d="M40.2 45.2C43.2 42.4 48.2 42.2 51.8 44.4"
              stroke={hairHex}
              strokeWidth="3.2"
              strokeLinecap="round"
            />
            <path
              d="M74.2 44.4C77.8 42.2 82.8 42.4 85.8 45.2"
              stroke={hairHex}
              strokeWidth="3.2"
              strokeLinecap="round"
            />

            {/* Eyes */}
            <rect
              x="37.2"
              y="51.4"
              width="18.2"
              height="25.8"
              rx="9.1"
              fill="#FFFFFF"
            />
            <ellipse cx="47.4" cy="64.8" rx="5.3" ry="7.4" fill="#1E1D1C" />
            <rect
              x="70.6"
              y="51.4"
              width="18.2"
              height="25.8"
              rx="9.1"
              fill="#FFFFFF"
            />
            <ellipse cx="78.6" cy="64.8" rx="5.3" ry="7.4" fill="#1E1D1C" />

            {/* Nose */}
            <ellipse cx="63" cy="72.6" rx="4.4" ry="3.2" fill={skin.noseHex} />

            {/* The quokka's cheeks reach below the usual smile. */}
            <path
              transform={mask === "quokkaMask" ? "translate(0 8)" : undefined}
              d="M54.2 80.2C57.6 83.8 68.4 83.8 71.8 80.2"
              stroke={skin.smileHex}
              strokeWidth="2.8"
              strokeLinecap="round"
            />
          </g>

          {/* Mustache (curved handle above smile, matching hair color) */}
          {hasMustache && !mask && (
            <path
              d="M63 77.6C59.4 74.6 52.8 74.8 48.6 78.6C46.5 80.5 44.4 81.4 42.2 80.6C43.8 84.4 48.8 85.8 54.4 84.2C58.2 83.1 61.1 81.4 63 80.2C64.9 81.4 67.8 83.1 71.6 84.2C77.2 85.8 82.2 84.4 83.8 80.6C81.6 81.4 79.5 80.5 77.4 78.6C73.2 74.8 66.6 74.6 63 77.6Z"
              fill={hairHex}
            />
          )}

          {/* Front hair layer */}
          {!mask &&
            hairGeometry.front?.map((layer, layerIndex) => (
              <g key={`front-${layerIndex}`} transform={layer.transform}>
                {layer.paths.map((d, pathIndex) => (
                  <path key={pathIndex} d={d} fill={hairHex} />
                ))}
              </g>
            ))}
        </>
      )}

      {/* Accessories */}
      {hasScarf && (
        <g transform="translate(36.7, 119.99)">
          {ACCESSORY_PATHS.scarf.map((d, index) => (
            <path key={index} d={d} fill="#637765" />
          ))}
        </g>
      )}

      {hasGlasses && !mask && (
        <g transform="translate(21.24, 46.54) scale(1.5)">
          {ACCESSORY_PATHS.glasses.map((d, index) => (
            <path key={index} d={d} fill="#7F7877" />
          ))}
        </g>
      )}

      {hasFlower && !mask && (
        <g transform="translate(91.21, 51.66) scale(1.506)">
          <path d={ACCESSORY_PATHS.flowerPetals} fill="#EF8A58" />
          <path d={ACCESSORY_PATHS.flowerCenter} fill="#FDDDCF" />
        </g>
      )}

      {/* Align the eye openings on the designer's different-height artboards. */}
      {mask && (
        <g
          transform={`translate(0 ${mask === "quokkaMask" ? 13.53 : 6}) scale(0.4853 0.4834)`}
        >
          {mask === "helmet" && <SolaireMask />}
          {mask === "foxMask" && <FoxMask />}
          {mask === "quokkaMask" && <QuokkaMask />}
        </g>
      )}
    </svg>
  );
};

export default AvatarRenderer;
