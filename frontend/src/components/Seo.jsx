import { Helmet } from "react-helmet-async";

const SITE = import.meta.env.VITE_SITE_URL || "";

export default function Seo({ title, description, path = "", noindex = false }) {
  const full = title ? `${title} | DIU CertChain` : "DIU CertChain — Blockchain Certificate Verification";
  return (
    <Helmet>
      <title>{full}</title>
      {description && <meta name="description" content={description} />}
      {description && <meta property="og:description" content={description} />}
      <meta property="og:title" content={full} />
      {SITE && <link rel="canonical" href={SITE + path} />}
      {SITE && <meta property="og:url" content={SITE + path} />}
      {noindex && <meta name="robots" content="noindex, nofollow" />}
    </Helmet>
  );
}
