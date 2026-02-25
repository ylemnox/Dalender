import React, { useEffect } from "react";
import { ADFIT_UNIT_ID, ADFIT_WIDTH, ADFIT_HEIGHT } from "./adfitConfig.js";

const AdFitBanner = ({ className = "" }) => {
  useEffect(() => {
    if (!ADFIT_UNIT_ID) return;
    if (document.querySelector("script[data-adfit]")) return;
    const script = document.createElement("script");
    script.src = "//t1.daumcdn.net/kas/static/ba.min.js";
    script.async = true;
    script.setAttribute("data-adfit", "true");
    document.body.appendChild(script);
  }, []);

  if (!ADFIT_UNIT_ID) return null;

  return (
    <ins
      className={`kakao_ad_area ${className}`}
      style={{ display: "block" }}
      data-ad-unit={ADFIT_UNIT_ID}
      data-ad-width={ADFIT_WIDTH}
      data-ad-height={ADFIT_HEIGHT}
    />
  );
};

export default AdFitBanner;
