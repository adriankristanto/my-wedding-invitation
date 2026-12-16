import type { HairStyleId } from "./avatarConfig";
import { BODY_PATHS, HAIR_GEOMETRIES } from "./avatarPaths";

type HairStylePreviewProps = {
  hairStyle: HairStyleId;
  className?: string;
};

const HairStylePreview = ({ hairStyle, className }: HairStylePreviewProps) => {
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

export default HairStylePreview;
