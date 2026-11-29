import { useState } from "react";

// Shows /diu-logo.png (official logo — add it to /public) and falls back to the bundled mark.
export default function Logo({ height = 40 }) {
  const [src, setSrc] = useState("/superadmin/diu-logo.png");
  return (
    <img src={src} height={height} alt="Daffodil International University" onError={() => src !== "/superadmin/logo.svg" && setSrc("/superadmin/logo.svg")} />
  );
}
