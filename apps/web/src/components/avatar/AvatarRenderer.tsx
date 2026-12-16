import {
  getPaletteColor,
  getSkinTone,
  type AvatarConfig,
  type HairStyleId
} from "./avatarConfig";
import { ACCESSORY_PATHS, BODY_PATHS, HAIR_GEOMETRIES } from "./avatarPaths";

type AvatarRendererProps = {
  config: AvatarConfig;
  className?: string;
  label?: string;
};

export const AvatarRenderer = ({
  config,
  className,
  label
}: AvatarRendererProps) => {
  const skin = getSkinTone(config.skinTone);
  const hairHex = getPaletteColor(config.hairColor).hex;
  const topHex = getPaletteColor(config.topColor).hex;
  const bottomHex = getPaletteColor(config.bottomColor).hex;
  const shoeHex = getPaletteColor(config.shoeColor).hex;
  const hairGeometry = HAIR_GEOMETRIES[config.hairStyle];

  const hasScarf = config.accessories.includes("scarf");
  const hasGlasses = config.accessories.includes("glasses");
  const hasFlower = config.accessories.includes("flower");
  const hasHelmet = config.accessories.includes("helmet");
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
      {!hasHelmet &&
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
        <path d={BODY_PATHS.neckShadow} fill={skin.shadowHex} />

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

      {/* Head & Ears */}
      <g transform="translate(13.62, 18.36)">
        <path d={BODY_PATHS.head} fill={skin.hex} />
      </g>

      {/* Beard (hugs jawline below mouth, matching hair color) */}
      {hasBeard && (
        <path
          d="M24.2 82.5C25.4 103.8 42.2 117.6 63 117.6C83.8 117.6 100.6 103.8 101.8 82.5C96.8 86.2 91.5 91.5 85.4 94.2C78.8 97.1 71.1 98.2 63 98.2C54.9 98.2 47.2 97.1 40.6 94.2C34.5 91.5 29.2 86.2 24.2 82.5Z"
          fill={hairHex}
        />
      )}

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
        <ellipse cx="63" cy="72.6" rx="4.4" ry="3.2" fill={skin.shadowHex} />

        {/* Smile */}
        <path
          d="M54.2 80.2C57.6 83.8 68.4 83.8 71.8 80.2"
          stroke="#C86D52"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
      </g>

      {/* Mustache (curved handle above smile, matching hair color) */}
      {hasMustache && (
        <path
          d="M63 77.6C59.4 74.6 52.8 74.8 48.6 78.6C46.5 80.5 44.4 81.4 42.2 80.6C43.8 84.4 48.8 85.8 54.4 84.2C58.2 83.1 61.1 81.4 63 80.2C64.9 81.4 67.8 83.1 71.6 84.2C77.2 85.8 82.2 84.4 83.8 80.6C81.6 81.4 79.5 80.5 77.4 78.6C73.2 74.8 66.6 74.6 63 77.6Z"
          fill={hairHex}
        />
      )}

      {/* Front hair layer */}
      {!hasHelmet &&
        hairGeometry.front?.map((layer, layerIndex) => (
          <g key={`front-${layerIndex}`} transform={layer.transform}>
            {layer.paths.map((d, pathIndex) => (
              <path key={pathIndex} d={d} fill={hairHex} />
            ))}
          </g>
        ))}

      {/* Accessories */}
      {hasScarf && (
        <g transform="translate(36.7, 119.99)">
          {ACCESSORY_PATHS.scarf.map((d, index) => (
            <path key={index} d={d} fill="#637765" />
          ))}
        </g>
      )}

      {hasGlasses && !hasHelmet && (
        <g transform="translate(21.24, 46.54) scale(1.5)">
          {ACCESSORY_PATHS.glasses.map((d, index) => (
            <path key={index} d={d} fill="#7F7877" />
          ))}
        </g>
      )}

      {hasFlower && !hasHelmet && (
        <g transform="translate(91.21, 51.66) scale(1.506)">
          <path d={ACCESSORY_PATHS.flowerPetals} fill="#EF8A58" />
          <path d={ACCESSORY_PATHS.flowerCenter} fill="#FDDDCF" />
        </g>
      )}

      {hasHelmet && (
        <g>
          <g transform="translate(9.36, -14) scale(1.5)">
            {ACCESSORY_PATHS.helmetLeft.map((item, index) => (
              <path key={index} d={item.d} fill={item.fill} />
            ))}
          </g>
          <g transform="translate(63, -14) scale(1.5)">
            {ACCESSORY_PATHS.helmetRight.map((item, index) => (
              <path key={index} d={item.d} fill={item.fill} />
            ))}
          </g>
        </g>
      )}
    </svg>
  );
};

type HairStylePreviewProps = {
  hairStyle: HairStyleId;
  className?: string;
};

export const HairStylePreview = ({
  hairStyle,
  className
}: HairStylePreviewProps) => {
  const hairGeometry = HAIR_GEOMETRIES[hairStyle];

  return (
    <svg
      viewBox="-2 -14 130 156"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {hairGeometry.back?.map((layer, layerIndex) => (
        <g key={`back-${layerIndex}`} transform={layer.transform}>
          {layer.paths.map((d, pathIndex) => (
            <path key={pathIndex} d={d} fill="#1E1D1C" />
          ))}
        </g>
      ))}
      <g transform="translate(13.62, 18.36)">
        <path d={BODY_PATHS.head} fill="#818089" />
      </g>
      {hairGeometry.front?.map((layer, layerIndex) => (
        <g key={`front-${layerIndex}`} transform={layer.transform}>
          {layer.paths.map((d, pathIndex) => (
            <path key={pathIndex} d={d} fill="#1E1D1C" />
          ))}
        </g>
      ))}
    </svg>
  );
};
